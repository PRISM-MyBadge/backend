import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';

import { PlatformRole } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

import type { LoginDto } from './dto/login.dto.js';
import { AuthTokenType } from './types/auth-token-type.enum.js';
import type { StringValue } from 'ms';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async loginPlatform(loginDto: LoginDto) {
    const { email, password } = loginDto;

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

    const platformUser = await this.prisma.platformUser.findUnique({
      where: {
        id: payload.sub,
      },
    });

    if (!platformUser) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.prisma.refreshSession.update({
      where: {
        id: session.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return this.createPlatformTokens(platformUser);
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
      return {
        message: 'Logged out successfully',
      };
    }

    if (payload.type !== AuthTokenType.PLATFORM || !payload.jti) {
      return {
        message: 'Logged out successfully',
      };
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: {
        jti: payload.jti,
      },
    });

    if (!session || session.revokedAt) {
      return {
        message: 'Logged out successfully',
      };
    }

    await this.prisma.refreshSession.update({
      where: {
        id: session.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out successfully',
    };
  }

  private async createPlatformTokens(platformUser: {
    id: string;
    role: PlatformRole;
  }) {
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

    await this.prisma.refreshSession.create({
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
}
