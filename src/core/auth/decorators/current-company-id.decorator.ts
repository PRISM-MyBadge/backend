import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import type { CompanyAuthenticatedUser } from './company-current-user.decorator.js';

export const CurrentCompanyId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest();

    const user = request.user as CompanyAuthenticatedUser | undefined;

    if (!user?.companyId) {
      throw new UnauthorizedException('Company authentication required');
    }

    return user.companyId;
  },
);
