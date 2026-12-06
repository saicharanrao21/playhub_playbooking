import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const userPermissions: string[] = Array.isArray(user.permissions) ? user.permissions : [];
    const userRoles: string[] = Array.isArray(user.roles) ? user.roles : [];

    // Platform Admins and Super Admins bypass individual permission checks
    if (
      user.isPlatformAdmin ||
      userRoles.includes('PLATFORM_ADMIN') ||
      userRoles.includes('PLAYHUB_SUPER_ADMIN') ||
      userPermissions.includes('*')
    ) {
      return true;
    }

    if (userPermissions.length === 0) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const hasPermission = requiredPermissions.every((permission) =>
      userPermissions.includes(permission) || userPermissions.includes('*'),
    );

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
