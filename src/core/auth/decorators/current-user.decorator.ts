import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import { PlatformRole } from '../../../generated/prisma/client.js';

import { AuthTokenType } from '../types/auth-token-type.enum.js';

export interface AuthenticatedUser {
  id: string;
  type: AuthTokenType;
  role: PlatformRole;
  jti: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest();

    return request.user;
  },
);
