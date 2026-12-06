import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AccountStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { RequestOtpDto, VerifyOtpDto, ResetPasswordDto } from './dto/otp.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto) {
    const normalizedEmail = registerDto.email.trim().toLowerCase();
    const existingUser = await this.usersService.findByEmail(normalizedEmail);
    if (existingUser) {
      throw new ConflictException('User already exists');
    }

    const passwordHash = await bcrypt.hash(registerDto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        fullName: registerDto.fullName.trim(),
        phoneNumber: registerDto.phoneNumber?.trim() || null,
        passwordHash,
      },
    });

    return this.login({ email: user.email, password: registerDto.password });
  }

  async login(loginDto: LoginDto) {
    const normalizedEmail = loginDto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(normalizedEmail);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Account is ${user.status.toLowerCase()}. Please contact support.`);
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Create session
    const sessionId = crypto.randomUUID();
    const sessionExpiresAt = new Date();
    sessionExpiresAt.setDate(sessionExpiresAt.getDate() + 7);

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        expiresAt: sessionExpiresAt,
      },
    });

    const tokens = await this.generateTokens(user.id, user.email, sessionId);
    const safeUser = await this._buildSafeUserPayload(user.id).catch(() => null);

    return {
      ...tokens,
      ...(safeUser ? { user: safeUser } : {}),
    };
  }

  async refresh(refreshToken: string) {
    const tokenHash = this._hashToken(refreshToken);

    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get('JWT_REFRESH_SECRET'),
      });

      // Transaction to handle concurrent refresh and ensure atomicity
      return await this.prisma.$transaction(async (tx) => {
        // 1. Find the token record
        const tokenRecord = await tx.refreshToken.findUnique({
          where: { tokenHash },
          include: { session: true },
        });

        // 2. Reuse Detection
        if (!tokenRecord || tokenRecord.isUsed || tokenRecord.isRevoked || !tokenRecord.session.isActive) {
          this.logger.warn(`Potential refresh token reuse or invalid token detected for session: ${payload.sid}`);

          if (tokenRecord) {
            // Revoke the entire session family
            await tx.session.update({
              where: { id: tokenRecord.sessionId },
              data: { isActive: false, revokedAt: new Date() },
            });

            await tx.refreshToken.updateMany({
              where: { sessionId: tokenRecord.sessionId },
              data: { isRevoked: true },
            });

            await tx.auditLog.create({
              data: {
                userId: payload.sub,
                action: 'security:refresh_token_reuse_detected',
                resource: 'session',
                resourceId: tokenRecord.sessionId,
                status: 'failure',
                payload: { reason: 'Token already used or revoked' },
              },
            });
          }

          throw new UnauthorizedException({
            message: 'Authentication session compromised. Please login again.',
            code: 'SESSION_COMPROMISED',
          });
        }

        // 3. Session Expiry check
        if (tokenRecord.session.expiresAt < new Date()) {
           throw new UnauthorizedException('Session expired');
        }

        // 4. Mark current token as used atomically to prevent race conditions
        try {
          await tx.refreshToken.update({
            where: {
              id: tokenRecord.id,
              isUsed: false,
              isRevoked: false,
            },
            data: { isUsed: true },
          });
        } catch (e) {
          // If update fails, it means another request already used/revoked it
          this.logger.warn(`Race condition or reuse detected during refresh for session: ${payload.sid}`);
          throw new UnauthorizedException({
            message: 'Authentication session compromised.',
            code: 'SESSION_COMPROMISED',
          });
        }

        // 5. Issue new tokens
        return this.generateTokens(payload.sub, payload.email, payload.sid, tx);
      });
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      this.logger.error('Token refresh failed', e.stack);
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async generateTokens(userId: string, email: string, sessionId: string, tx?: any) {
    const prisma = tx || this.prisma;
    let dbUser: any = null;
    try {
      if (prisma.user?.findUnique) {
        dbUser = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            isPlatformAdmin: true,
            platformRole: true,
            memberships: {
              include: {
                roles: {
                  include: { permissions: true },
                },
              },
            },
          },
        });
      }
    } catch {
      dbUser = null;
    }

    const roles = new Set<string>();
    const permissions = new Set<string>();
    let isPlatformAdmin = Boolean(dbUser?.isPlatformAdmin);

    if (isPlatformAdmin) {
      roles.add('PLATFORM_ADMIN');
      permissions.add('*');
    }
    if (dbUser?.platformRole) {
      roles.add(dbUser.platformRole);
      if (['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(dbUser.platformRole)) {
        isPlatformAdmin = true;
        permissions.add('*');
      }
    }

    for (const membership of dbUser?.memberships || []) {
      for (const role of membership.roles || []) {
        roles.add(role.name);
        if (['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(role.name)) {
          isPlatformAdmin = true;
          permissions.add('*');
        }
        for (const p of role.permissions || []) {
          permissions.add(`${p.action}:${p.resource}`);
        }
      }
    }

    const payload = {
      sub: userId,
      email,
      sid: sessionId,
      roles: Array.from(roles),
      permissions: Array.from(permissions),
      isPlatformAdmin,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get('JWT_ACCESS_SECRET'),
      expiresIn: this.configService.get('JWT_ACCESS_EXPIRES_IN'),
    });

    const refreshToken = await this.jwtService.signAsync(
      { sub: userId, email, sid: sessionId },
      {
        secret: this.configService.get('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN'),
      },
    );

    const tokenHash = this._hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.refreshToken.create({
      data: {
        tokenHash,
        sessionId,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  async logout(sessionId: string) {
    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: sessionId },
        data: { isActive: false, revokedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId },
        data: { isRevoked: true },
      }),
    ]);
    return { success: true };
  }

  async getProfile(userId: string) {
    const user = await this._buildSafeUserPayload(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.usersService.updateProfile(userId, dto);
    return this.getProfile(userId);
  }

  async changePassword(userId: string, currentSessionId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('User credentials unavailable');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      }),
      this.prisma.session.updateMany({
        where: { userId, id: { not: currentSessionId }, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { session: { userId, id: { not: currentSessionId } }, isRevoked: false },
        data: { isRevoked: true },
      }),
    ]);

    return { success: true, message: 'Password updated cleanly' };
  }

  async getSessions(userId: string, currentSessionId?: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, isActive: true, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        isActive: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return sessions.map((s) => ({
      ...s,
      isCurrent: currentSessionId ? s.id === currentSessionId : false,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    const existing = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
    });
    if (!existing) {
      throw new BadRequestException('Session not found for current user');
    }

    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: sessionId },
        data: { isActive: false, revokedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId },
        data: { isRevoked: true },
      }),
    ]);

    return { success: true, revokedSessionId: sessionId };
  }

  async requestOtp(dto: RequestOtpDto) {
    const identifier = (dto.email || dto.phoneNumber || '').trim().toLowerCase();
    if (!identifier) {
      throw new BadRequestException('Email or phoneNumber is required');
    }

    const channel = dto.phoneNumber && !dto.email ? 'SMS' : 'EMAIL';
    const purpose = dto.purpose || (channel === 'SMS' ? 'PHONE_VERIFICATION' : 'EMAIL_VERIFICATION');

    const user = dto.email
      ? await this.prisma.user.findUnique({ where: { email: identifier }, select: { id: true } })
      : await this.prisma.user.findFirst({ where: { phoneNumber: dto.phoneNumber?.trim() }, select: { id: true } });

    const otpCode = String(crypto.randomInt(100000, 999999));
    const codeHash = this._hashToken(otpCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.prisma.verificationToken.create({
      data: {
        userId: user?.id || null,
        identifier,
        channel,
        purpose,
        codeHash,
        expiresAt,
      },
    });

    if (process.env.NODE_ENV !== 'production') {
      this.logger.debug(`Generated ${purpose} OTP for ${identifier}: ${otpCode}`);
    } else {
      this.logger.log(`Issued ${purpose} OTP token for ${identifier} via ${channel}`);
    }

    return {
      sent: true,
      channel,
      purpose,
      expiresInSeconds: 600,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const identifier = dto.identifier.trim().toLowerCase();
    const purpose = dto.purpose;

    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        identifier,
        ...(purpose ? { purpose } : {}),
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!tokenRecord) {
      throw new BadRequestException('OTP expired or not found');
    }

    if (tokenRecord.attempts >= tokenRecord.maxAttempts) {
      throw new ForbiddenException('Maximum OTP verification attempts exceeded');
    }

    const submittedHash = this._hashToken(dto.code.trim());
    if (submittedHash !== tokenRecord.codeHash) {
      await this.prisma.verificationToken.update({
        where: { id: tokenRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid verification code');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.update({
        where: { id: tokenRecord.id },
        data: { consumedAt: new Date() },
      });

      if (tokenRecord.userId) {
        if (tokenRecord.channel === 'EMAIL') {
          await tx.user.update({
            where: { id: tokenRecord.userId },
            data: { isEmailVerified: true },
          });
        } else if (tokenRecord.channel === 'SMS') {
          await tx.user.update({
            where: { id: tokenRecord.userId },
            data: { isPhoneVerified: true },
          });
        }
      }
    });

    return { verified: true, identifier, purpose: tokenRecord.purpose };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const verifyResult = await this.verifyOtp({
      identifier: normalizedEmail,
      code: dto.code,
      purpose: 'PASSWORD_RESET',
    });

    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      throw new BadRequestException('Account not found for password reset');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      this.prisma.session.updateMany({
        where: { userId: user.id, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      }),
    ]);

    return { ...verifyResult, passwordReset: true };
  }

  private async _buildSafeUserPayload(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        avatarUrl: true,
        status: true,
        isPlatformAdmin: true,
        platformRole: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        memberships: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                kycStatus: true,
              },
            },
            roles: {
              include: {
                permissions: true,
              },
            },
          },
        },
      },
    });
  }

  private _hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
