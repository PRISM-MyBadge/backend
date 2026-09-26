import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import { CompanyUserRole } from '../../../generated/prisma/client.js';
import { AuthTokenType } from '../types/auth-token-type.enum.js';

export interface CompanyAuthenticatedUser {
  id: string;
  companyId: string;
  type: AuthTokenType.COMPANY;
  role: CompanyUserRole;
  jti: string;
}

export const CompanyCurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CompanyAuthenticatedUser => {
    const request = context.switchToHttp().getRequest();

    return request.user;
  },
);
