import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { CompanyStatus } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';

import { AuthTokenType } from '../types/auth-token-type.enum.js';
import type { CompanyJwtPayload } from '../types/company-jwt-payload.type.js';

@Injectable()
export class CompanyJwtStrategy extends PassportStrategy(
  Strategy,
  'company-jwt',
) {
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

  async validate(payload: CompanyJwtPayload) {
    if (payload.type !== AuthTokenType.COMPANY || !payload.companyId) {
      throw new UnauthorizedException('Invalid company access token');
    }

    const companyUser = await this.prisma.companyUser.findUnique({
      where: {
        id: payload.sub,
      },
      select: {
        id: true,
        companyId: true,
        role: true,
        isActive: true,
        company: {
          select: {
            status: true,
          },
        },
      },
    });

    if (
      payload.type !== AuthTokenType.COMPANY ||
      !payload.companyId ||
      !payload.sub ||
      !payload.jti
    ) {
      throw new UnauthorizedException('Invalid company access token');
    }

    if (!companyUser) {
      throw new UnauthorizedException('Company user no longer exists');
    }

    if (!companyUser.isActive) {
      throw new UnauthorizedException('Company user account is inactive');
    }

    if (companyUser.companyId !== payload.companyId) {
      throw new UnauthorizedException('Invalid company access token');
    }

    if (companyUser.company.status !== CompanyStatus.ACTIVE) {
      throw new UnauthorizedException('Company account is not active');
    }

    return {
      id: companyUser.id,
      companyId: companyUser.companyId,
      type: payload.type,
      role: companyUser.role,
      jti: payload.jti,
    };
  }
}
