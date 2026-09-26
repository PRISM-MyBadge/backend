import { CompanyUserRole } from '../../../generated/prisma/client.js';

import { AuthTokenType } from './auth-token-type.enum.js';

export interface CompanyJwtPayload {
  sub: string;
  companyId: string;
  type: AuthTokenType;
  role: CompanyUserRole;
  jti: string;
}
