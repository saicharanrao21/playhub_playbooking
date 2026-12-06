import { Injectable, CanActivate, ExecutionContext, ForbiddenException, BadRequestException } from '@nestjs/common';
import { OrganizationsService } from '../../organizations/organizations.service';
import { extractMembershipRoleClaims } from '../constants/roles';

@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(private organizationsService: OrganizationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.userId) {
      throw new ForbiddenException('User context missing');
    }

    // Try to get organizationId from header first, then from path params
    let organizationId = request.headers['x-organization-id'];
    if (!organizationId) {
      organizationId = request.params.organizationId;
    }

    if (!organizationId) {
      throw new BadRequestException('Organization context required');
    }

    const membership = await this.organizationsService.getMembership(user.userId, organizationId);

    if (!membership) {
      throw new ForbiddenException('User is not a member of this organization');
    }

    if ((membership as any).status && (membership as any).status !== 'ACTIVE') {
      throw new ForbiddenException('Organization membership is not active');
    }

    // Extract org-scoped roles & permissions using canonical fallback when legacy DB roles lack permission rows
    const roles = new Set<string>();
    const permissions = new Set<string>();
    extractMembershipRoleClaims(membership.roles, roles, permissions, false);

    // Enforce the verified identity on the request
    request.organizationId = organizationId;
    request.membershipId = membership.id;
    request.user.organizationId = organizationId;
    request.user.membershipId = membership.id;
    request.user.roles = Array.from(roles);
    request.user.permissions = Array.from(permissions);

    return true;
  }
}
