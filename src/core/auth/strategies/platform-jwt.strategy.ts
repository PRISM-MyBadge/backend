import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { AuthTokenType } from '../types/auth-token-type.enum.js';
import type { PlatformJwtPayload } from '../types/platform-jwt-payload.type.js';

@Injectable()
export class PlatformJwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  validate(payload: PlatformJwtPayload) {
    if (payload.type !== AuthTokenType.PLATFORM) {
      throw new UnauthorizedException('Invalid access token');
    }

    return {
      id: payload.sub,
      type: payload.type,
      role: payload.role,
      jti: payload.jti,
    };
  }
}
