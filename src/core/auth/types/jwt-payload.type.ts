import { PlatformRole } from '../../../generated/prisma/client.js';

import { AuthTokenType } from './auth-token-type.enum.js';

export interface JwtPayload {
  sub: string;
  type: AuthTokenType;
  jti: string;
  role: PlatformRole;
}
