import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { AuthTokenType } from '../types/auth-token-type.enum.js';
import type { CompanyJwtPayload } from '../types/company-jwt-payload.type.js';

@Injectable()
export class CompanyJwtStrategy extends PassportStrategy(
  Strategy,
  'company-jwt',
) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  validate(payload: CompanyJwtPayload) {
    if (payload.type !== AuthTokenType.COMPANY || !payload.companyId) {
      throw new UnauthorizedException('Invalid company access token');
    }

    return {
      id: payload.sub,
      companyId: payload.companyId,
      type: payload.type,
      role: payload.role,
      jti: payload.jti,
    };
  }
}
