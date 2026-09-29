import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import type { CompanyJwtPayload } from '../../core/auth/types/company-jwt-payload.type.js';

export const CurrentCompanyUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();

    const user = request.user as CompanyJwtPayload & {
      id: string;
    };

    return user.id;
  },
);
