import { Injectable, Optional, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountStatus } from '@prisma/client';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @Optional() private readonly prisma?: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: any) {
    const roles = new Set<string>(Array.isArray(payload.roles) ? payload.roles : []);
    const permissions = new Set<string>(Array.isArray(payload.permissions) ? payload.permissions : []);
    let isPlatformAdmin =
      Boolean(payload.isPlatformAdmin) ||
      roles.has('PLATFORM_ADMIN') ||
      roles.has('PLAYHUB_SUPER_ADMIN') ||
      roles.has('PLAYHUB_ADMIN');

    if (this.prisma?.user) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          status: true,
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

      if (!dbUser) {
        throw new UnauthorizedException('User account no longer exists');
      }

      if (dbUser.status !== AccountStatus.ACTIVE) {
        throw new ForbiddenException(`Account is ${dbUser.status.toLowerCase()}`);
      }

      if (payload.sid && this.prisma.session) {
        const session = await this.prisma.session.findUnique({
          where: { id: payload.sid },
          select: { isActive: true, expiresAt: true },
        });
        if (!session || !session.isActive || session.expiresAt < new Date()) {
          throw new UnauthorizedException('Session has been revoked or expired');
        }
      }

      if (dbUser.isPlatformAdmin) {
        isPlatformAdmin = true;
        roles.add('PLATFORM_ADMIN');
        permissions.add('*');
      }

      if (dbUser.platformRole) {
        roles.add(dbUser.platformRole);
        if (
          ['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(
            dbUser.platformRole,
          )
        ) {
          isPlatformAdmin = true;
          permissions.add('*');
        }
      }

      for (const membership of dbUser.memberships || []) {
        for (const role of membership.roles || []) {
          roles.add(role.name);
          if (
            ['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(
              role.name,
            )
          ) {
            isPlatformAdmin = true;
            permissions.add('*');
          }
          for (const perm of role.permissions || []) {
            permissions.add(`${perm.action}:${perm.resource}`);
          }
        }
      }
    }

    return {
      userId: payload.sub,
      email: payload.email,
      sid: payload.sid,
      roles: Array.from(roles),
      permissions: Array.from(permissions),
      isPlatformAdmin,
    };
  }
}
