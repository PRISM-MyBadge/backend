import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthTokenType } from './types/auth-token-type.enum.js';
import type { StringValue } from 'ms';
import { Prisma } from '../../generated/prisma/client.js';

import {
  CompanyStatus,
  CompanyUserRole,
  PlatformRole,
} from '../../generated/prisma/client.js';

import type { PlatformLoginDto } from './dto/platform-login.dto.js';
import type { CompanyLoginDto } from './dto/company-login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async loginPlatform(platformLoginDto: PlatformLoginDto) {
    const email = platformLoginDto.email.trim().toLowerCase();
    const password = platformLoginDto.password;

    const platformUser = await this.prisma.platformUser.findUnique({
      where: { email },
    });

    if (!platformUser) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(
      password,
      platformUser.passwordHash,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createPlatformTokens(platformUser);
  }

  async refreshPlatform(refreshToken: string) {
    let payload: {
      sub: string;
      type: AuthTokenType;
      role: PlatformRole;
      jti: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (payload.type !== AuthTokenType.PLATFORM || !payload.jti) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: {
        jti: payload.jti,
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.revokedAt) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    if (session.platformUserId !== payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenMatches = await bcrypt.compare(refreshToken, session.tokenHash);

    if (!tokenMatches) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.prisma.$transaction(async (tx) => {
      const platformUser = await tx.platformUser.findUnique({
        where: {
          id: payload.sub,
        },
      });

      if (!platformUser) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const now = new Date();

      const revokedSession = await tx.refreshSession.updateMany({
        where: {
          id: session.id,
          jti: payload.jti,
          platformUserId: payload.sub,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          revokedAt: now,
        },
      });

      if (revokedSession.count !== 1) {
        throw new UnauthorizedException(
          'Refresh token has already been used or is invalid',
        );
      }

      return this.createPlatformTokens(platformUser, tx);
    });
  }

  async logoutPlatform(refreshToken: string) {
    let payload: {
      sub: string;
      type: AuthTokenType;
      role: PlatformRole;
      jti: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      return { message: 'Logged out successfully' };
    }

    if (
      payload.type !== AuthTokenType.PLATFORM ||
      !payload.jti ||
      !payload.sub
    ) {
      return { message: 'Logged out successfully' };
    }

    await this.prisma.refreshSession.updateMany({
      where: {
        jti: payload.jti,
        platformUserId: payload.sub,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out successfully',
    };
  }

  private async createPlatformTokens(
    platformUser: {
      id: string;
      role: PlatformRole;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();

    const accessToken = await this.jwtService.signAsync({
      sub: platformUser.id,
      type: AuthTokenType.PLATFORM,
      role: platformUser.role,
      jti: accessJti,
    });

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: platformUser.id,
        type: AuthTokenType.PLATFORM,
        role: platformUser.role,
        jti: refreshJti,
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),

        expiresIn: this.configService.getOrThrow<StringValue>(
          'JWT_REFRESH_EXPIRES_IN',
        ),
      },
    );

    const tokenHash = await bcrypt.hash(refreshToken, 12);

    const refreshExpiresIn = this.configService.getOrThrow<string>(
      'JWT_REFRESH_EXPIRES_IN',
    );

    const expiresAt = new Date(
      Date.now() + this.parseDurationToMilliseconds(refreshExpiresIn),
    );

    const db = tx ?? this.prisma;

    await db.refreshSession.create({
      data: {
        platformUserId: platformUser.id,
        jti: refreshJti,
        tokenHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  private parseDurationToMilliseconds(duration: string): number {
    const match = duration.trim().match(/^(\d+)\s*(s|m|h|d)$/i);

    if (!match) {
      throw new Error('Invalid JWT_REFRESH_EXPIRES_IN format');
    }

    const value = Number(match[1]);
    const unit = match[2].toLowerCase();

    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };

    return value * multipliers[unit];
  }

  async loginCompany(loginDto: CompanyLoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const password = loginDto.password;

    const companyUser = await this.prisma.companyUser.findUnique({
      where: {
        email,
      },
      include: {
        company: true,
      },
    });

    if (!companyUser) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(
      password,
      companyUser.passwordHash,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (companyUser?.company?.status !== CompanyStatus.ACTIVE) {
      throw new UnauthorizedException('Company account is not active');
    }

    return this.createCompanyTokens(companyUser);
  }

  async refreshCompany(refreshToken: string) {
    let payload: {
      sub: string;
      companyId: string;
      type: AuthTokenType;
      role: CompanyUserRole;
      jti: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (
      payload.type !== AuthTokenType.COMPANY ||
      !payload.jti ||
      !payload.companyId
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: {
        jti: payload.jti,
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.revokedAt) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    if (session.companyUserId !== payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenMatches = await bcrypt.compare(refreshToken, session.tokenHash);

    if (!tokenMatches) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.prisma.$transaction(async (tx) => {
      const companyUser = await tx.companyUser.findUnique({
        where: {
          id: payload.sub,
        },
        include: {
          company: true,
        },
      });

      if (!companyUser) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (companyUser.companyId !== payload.companyId) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (companyUser.company.status !== CompanyStatus.ACTIVE) {
        throw new UnauthorizedException('Company account is not active');
      }

      const now = new Date();

      const revokedSession = await tx.refreshSession.updateMany({
        where: {
          id: session.id,
          jti: payload.jti,
          companyUserId: payload.sub,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          revokedAt: now,
        },
      });

      if (revokedSession.count !== 1) {
        throw new UnauthorizedException(
          'Refresh token has already been used or is invalid',
        );
      }

      return this.createCompanyTokens(companyUser, tx);
    });
  }

  async logoutCompany(refreshToken: string) {
    let payload: {
      sub: string;
      companyId: string;
      type: AuthTokenType;
      jti: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      return { message: 'Logged out successfully' };
    }

    if (
      payload.type !== AuthTokenType.COMPANY ||
      !payload.jti ||
      !payload.sub ||
      !payload.companyId
    ) {
      return { message: 'Logged out successfully' };
    }

    await this.prisma.refreshSession.updateMany({
      where: {
        jti: payload.jti,
        companyUserId: payload.sub,
        revokedAt: null,
        companyUser: {
          companyId: payload.companyId,
        },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out successfully',
    };
  }

  private async createCompanyTokens(
    companyUser: {
      id: string;
      companyId: string;
      role: CompanyUserRole;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();

    const accessToken = await this.jwtService.signAsync({
      sub: companyUser.id,
      companyId: companyUser.companyId,
      type: AuthTokenType.COMPANY,
      role: companyUser.role,
      jti: accessJti,
    });

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: companyUser.id,
        companyId: companyUser.companyId,
        type: AuthTokenType.COMPANY,
        role: companyUser.role,
        jti: refreshJti,
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),

        expiresIn: this.configService.getOrThrow<StringValue>(
          'JWT_REFRESH_EXPIRES_IN',
        ),
      },
    );

    const tokenHash = await bcrypt.hash(refreshToken, 12);

    const refreshExpiresIn = this.configService.getOrThrow<string>(
      'JWT_REFRESH_EXPIRES_IN',
    );

    const expiresAt = new Date(
      Date.now() + this.parseDurationToMilliseconds(refreshExpiresIn),
    );

    const db = tx ?? this.prisma;

    await db.refreshSession.create({
      data: {
        companyUserId: companyUser.id,
        jti: refreshJti,
        tokenHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  async getCompanyCurrentUser(userId: string) {
    const user = await this.prisma.companyUser.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        companyId: true,

        company: {
          select: {
            id: true,
            name: true,
            slug: true,
            email: true,
            logoUrl: true,
            status: true,
          },
        },

        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    if (user.company.status !== CompanyStatus.ACTIVE) {
      throw new UnauthorizedException('Company account is not active');
    }

    return user;
  }
}
