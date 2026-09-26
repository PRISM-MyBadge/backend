import { PlatformRole } from '../../../generated/prisma/client.js';

import { AuthTokenType } from './auth-token-type.enum.js';

export interface PlatformJwtPayload {
  sub: string;
  type: AuthTokenType;
  jti: string;
  role: PlatformRole;
}
