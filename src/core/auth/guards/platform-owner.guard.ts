import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import { PlatformRole } from '../../../generated/prisma/client.js';

import type { AuthenticatedUser } from '../decorators/current-user.decorator.js';

@Injectable()
export class PlatformOwnerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    const user = request.user as AuthenticatedUser | undefined;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.role !== PlatformRole.OWNER) {
      throw new ForbiddenException('Platform owner access required');
    }

    return true;
  }
}
