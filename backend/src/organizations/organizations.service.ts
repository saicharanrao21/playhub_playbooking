import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { OnboardPartnerDto } from './dto/onboard-partner.dto';
import { InviteMemberDto, UpdateMemberRoleDto } from './dto/manage-member.dto';
import { BookingStatus, BusinessStatus, OrganizationStatus, KYCStatus } from '@prisma/client';
import { Events } from '../common/constants/events';
import { SAFE_USER_SELECT } from '../common/constants/safe-selects';
import { RolePermissionsMap, Roles, RoleType } from '../common/constants/roles';

@Injectable()
export class OrganizationsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  async findAll(filters: { skip?: number; take?: number }) {
    const [items, total] = await Promise.all([
      this.prisma.organization.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          createdAt: true,
        },
        skip: filters.skip,
        take: filters.take,
      }),
      this.prisma.organization.count(),
    ]);

    return { items, total };
  }

  async findOne(id: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        businesses: {
          include: {
            venues: {
              include: {
                facilities: true,
              },
            },
          },
        },
      },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    return organization;
  }

  async getUserOrganizations(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      include: {
        roles: {
          include: {
            permissions: true,
          },
        },
        organization: {
          include: {
            businesses: {
              include: {
                venues: {
                  include: {
                    facilities: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return memberships.map((m) => ({
      membershipId: m.id,
      roles: m.roles.map((r) => r.name),
      organization: m.organization,
    }));
  }

  async onboardPartner(userId: string, dto: OnboardPartnerDto) {
    const slugBase = dto.organizationName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Create Organization
      const org = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
          status: OrganizationStatus.ACTIVE,
          kycStatus: KYCStatus.SUBMITTED,
          panNumber: dto.panNumber,
          gstNumber: dto.gstNumber,
          accountHolderName: dto.accountHolderName,
          accountNumber: dto.accountNumber,
          ifscCode: dto.ifscCode,
          bankName: dto.bankName,
        },
      });

      // 2. Resolve Role with full permissions
      let ownerRole = await this._ensureRoleWithPermissions('BUSINESS_OWNER', tx);

      // 3. Create Membership
      const membership = await tx.membership.create({
        data: {
          userId,
          organizationId: org.id,
          roles: {
            connect: [{ id: ownerRole.id }],
          },
        },
      });

      // 4. Create Business Entity
      const business = await tx.business.create({
        data: {
          organizationId: org.id,
          legalName: dto.legalName,
          displayName: dto.displayName,
          status: BusinessStatus.ACTIVE,
        },
      });

      return {
        organization: org,
        membership,
        business,
      };
    });

    // 5. Emit Domain Event
    this.eventEmitter.emit(Events.VENDOR_ONBOARDING_SUBMITTED, {
      userId,
      organizationId: result.organization.id,
      businessId: result.business.id,
      displayName: dto.displayName,
    });

    return result;
  }

  async update(id: string, dto: UpdateOrganizationDto) {
    await this.findOne(id);
    return this.prisma.organization.update({
      where: { id },
      data: dto,
    });
  }

  async getDashboardStats(organizationId: string) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [venuesCount, facilitiesCount, todayBookings, upcomingBookings] = await Promise.all([
      this.prisma.venue.count({ where: { business: { organizationId }, status: 'ACTIVE' } }),
      this.prisma.facility.count({ where: { venue: { business: { organizationId } }, status: 'ACTIVE' } }),
      this.prisma.booking.count({
        where: {
          organizationId,
          startTime: { gte: startOfToday, lte: endOfToday },
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING] },
        },
      }),
      this.prisma.booking.count({
        where: {
          organizationId,
          startTime: { gt: now },
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING] },
        },
      }),
    ]);

    return {
      venuesCount,
      facilitiesCount,
      todayBookings,
      upcomingBookings,
    };
  }

  async getMembers(organizationId: string) {
    return this.prisma.membership.findMany({
      where: { organizationId },
      include: {
        user: { select: SAFE_USER_SELECT },
        roles: { include: { permissions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async inviteMember(organizationId: string, dto: InviteMemberDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      throw new NotFoundException(`No PlayHub user found with email ${normalizedEmail}. Ask them to register first.`);
    }

    const role = await this._ensureRoleWithPermissions(dto.roleName);
    const existing = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId } },
    });

    if (existing) {
      return this.prisma.membership.update({
        where: { id: existing.id },
        data: {
          roles: { set: [{ id: role.id }] },
        },
        include: { user: { select: SAFE_USER_SELECT }, roles: true },
      });
    }

    return this.prisma.membership.create({
      data: {
        userId: user.id,
        organizationId,
        roles: { connect: { id: role.id } },
      },
      include: { user: { select: SAFE_USER_SELECT }, roles: true },
    });
  }

  async updateMemberRole(organizationId: string, membershipId: string, dto: UpdateMemberRoleDto) {
    const existing = await this.prisma.membership.findFirst({
      where: { id: membershipId, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Organization member not found');
    }

    let roleConnect: { id: string } | undefined;
    if (dto.roleName) {
      roleConnect = await this._ensureRoleWithPermissions(dto.roleName);
    }

    return this.prisma.membership.update({
      where: { id: membershipId },
      data: {
        ...(roleConnect ? { roles: { set: [{ id: roleConnect.id }] } } : {}),
      },
      include: { user: { select: SAFE_USER_SELECT }, roles: true },
    });
  }

  async removeMember(organizationId: string, membershipId: string) {
    const existing = await this.prisma.membership.findFirst({
      where: { id: membershipId, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Organization member not found');
    }

    return this.prisma.membership.delete({
      where: { id: membershipId },
    });
  }

  async getSettings(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        accountHolderName: true,
        bankName: true,
        ifscCode: true,
        kycStatus: true,
        status: true,
      },
    });
    if (!org) throw new NotFoundException('Organization not found');
    const saved = await this.prisma.platformSetting.findUnique({
      where: { key: `org:${organizationId}:settings` },
    });
    return {
      organizationId,
      settings: (saved?.value as Record<string, any>) || {
        autoAcceptBookings: true,
        cancellationWindowHours: 24,
        notifyOnBooking: true,
      },
    };
  }

  async updateSettings(organizationId: string, userId: string, settings: Record<string, any>) {
    const key = `org:${organizationId}:settings`;
    const record = await this.prisma.platformSetting.upsert({
      where: { key },
      update: { value: settings as any, updatedById: userId },
      create: {
        key,
        value: settings as any,
        category: 'ORGANIZATION',
        description: `Settings for organization ${organizationId}`,
        updatedById: userId,
      },
    });
    return { organizationId, settings: record.value };
  }

  private _resolveRolePermissions(roleName: string): string[] {
    const aliasMap: Record<string, RoleType> = {
      BUSINESS_OWNER: Roles.PARTNER_OWNER,
      VENUE_MANAGER: Roles.PARTNER_MANAGER,
      STAFF: Roles.PARTNER_STAFF,
      ADMIN: Roles.PLAYHUB_ADMIN,
      PLATFORM_ADMIN: Roles.PLAYHUB_SUPER_ADMIN,
    };
    const key = (aliasMap[roleName] || roleName) as RoleType;
    return RolePermissionsMap[key] || [];
  }

  private async _ensureRoleWithPermissions(roleName: string, tx?: any) {
    const client = tx || this.prisma;
    let role = await client.role.findFirst({ where: { name: roleName }, include: { permissions: true } });
    const expectedPerms = this._resolveRolePermissions(roleName);

    if (!role) {
      const permIds: { id: string }[] = [];
      for (const permStr of expectedPerms) {
        const [action, resource] = permStr.split(':');
        if (!action || !resource) continue;
        const p = await client.permission.upsert({
          where: { action_resource: { action, resource } },
          update: {},
          create: { action, resource, description: `${action} on ${resource}` },
        });
        permIds.push({ id: p.id });
      }

      role = await client.role.create({
        data: {
          name: roleName,
          description: `${roleName} role`,
          permissions: { connect: permIds },
        },
        include: { permissions: true },
      });
    } else if ((!role.permissions || role.permissions.length === 0) && expectedPerms.length > 0) {
      const permIds: { id: string }[] = [];
      for (const permStr of expectedPerms) {
        const [action, resource] = permStr.split(':');
        if (!action || !resource) continue;
        const p = await client.permission.upsert({
          where: { action_resource: { action, resource } },
          update: {},
          create: { action, resource, description: `${action} on ${resource}` },
        });
        permIds.push({ id: p.id });
      }
      role = await client.role.update({
        where: { id: role.id },
        data: { permissions: { connect: permIds } },
        include: { permissions: true },
      });
    }

    return role;
  }

  async getMembership(userId: string, organizationId: string) {
    return this.prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId,
        },
      },
      include: {
        roles: {
          include: {
            permissions: true,
          },
        },
      },
    });
  }
}

