import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../../prisma/prisma.service.js';
import { AuthTokenType } from '../types/auth-token-type.enum.js';
import type { PlatformJwtPayload } from '../types/platform-jwt-payload.type.js';

@Injectable()
export class PlatformJwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: PlatformJwtPayload) {
    if (
      payload.type !== AuthTokenType.PLATFORM ||
      !payload.sub ||
      !payload.jti
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    const platformUser = await this.prisma.platformUser.findUnique({
      where: {
        id: payload.sub,
      },
      select: {
        id: true,
        role: true,
      },
    });

    if (!platformUser) {
      throw new UnauthorizedException('Platform user no longer exists');
    }

    return {
      id: platformUser.id,
      type: payload.type,
      role: platformUser.role,
      jti: payload.jti,
    };
  }
}
