import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { createHash, randomBytes } from 'node:crypto';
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
import { EmailService } from '../email/email.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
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

    if (!companyUser.isActive) {
      throw new UnauthorizedException('Company user account is inactive');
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

      if (!companyUser.isActive) {
        throw new UnauthorizedException('Company user account is inactive');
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

  async changeCompanyPassword(userId: string, dto: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Password confirmation does not match');
    }
    const user = await this.prisma.companyUser.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Company user not found');
    if (!await bcrypt.compare(dto.currentPassword, user.passwordHash)) {
      throw new BadRequestException('Current password is incorrect');
    }
    const company = await this.prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        name: true,
        users: {
          where: { role: 'OWNER', isActive: true },
          select: { name: true, email: true },
        },
      },
    });
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.companyUser.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshSession.updateMany({
        where: { companyUserId: userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.emailService.sendPasswordChangedEmail({
      email: user.email,
      name: user.name,
      accountType: 'company',
    });
    if (company) {
      await this.notifyCompanyOwnersPasswordChanged(
        company,
        user.email,
        user.name,
      );
    }
    return { message: 'Password changed successfully' };
  }

  async changePlatformPassword(userId: string, dto: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Password confirmation does not match');
    }
    const user = await this.prisma.platformUser.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Platform user not found');
    if (!await bcrypt.compare(dto.currentPassword, user.passwordHash)) {
      throw new BadRequestException('Current password is incorrect');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.platformUser.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshSession.updateMany({
        where: { platformUserId: userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.emailService.sendPasswordChangedEmail({
      email: user.email,
      name: user.name,
      accountType: 'platform',
    });
    return { message: 'Password changed successfully' };
  }

  async forgotCompanyPassword(email: string) {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.companyUser.findUnique({ where: { email: normalized } });
    if (user) {
      await this.sendPasswordResetLink('company', user.id, user.email, user.name);
    }
    return {
      message:
        'If an account exists, PRISM will attempt to send reset instructions. This response does not confirm email delivery.',
    };
  }

  async sendCompanyUserPasswordReset(
    companyId: string,
    userId: string,
    actorId: string,
  ) {
    if (userId === actorId) {
      throw new BadRequestException(
        'Use the forgot-password flow to reset your own password',
      );
    }
    const user = await this.prisma.companyUser.findFirst({
      where: { id: userId, companyId },
      select: {
        id: true,
        email: true,
        name: true,
        company: { select: { name: true } },
      },
    });
    if (!user) throw new NotFoundException('Company user not found');
    const owners = await this.prisma.companyUser.findMany({
      where: {
        companyId,
        role: 'OWNER',
        isActive: true,
      },
      select: { email: true, name: true },
    });
    const delivered = await this.sendPasswordResetLink(
      'company',
      user.id,
      user.email,
      user.name,
    );
    if (!delivered) {
      throw new BadRequestException(
        'Password reset email could not be delivered. Please try again later.',
      );
    }
    await Promise.all(
      owners.map((owner) =>
        this.emailService.sendCompanyActivityEmail({
          email: owner.email,
          name: owner.name,
          companyName: user.company.name,
          activity: 'user-password-reset',
          details: `${user.name} (${user.email})`,
        }),
      ),
    );
    return { message: 'Password reset instructions were sent to the member.' };
  }

  async forgotPlatformPassword(email: string) {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.platformUser.findUnique({ where: { email: normalized } });
    if (user) {
      await this.sendPasswordResetLink('platform', user.id, user.email, user.name);
    }
    return {
      message:
        'If an account exists, PRISM will attempt to send reset instructions. This response does not confirm email delivery.',
    };
  }

  async resetCompanyPassword(dto: { token: string; newPassword: string; confirmPassword: string }) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Password confirmation does not match');
    }
    const account = await this.resetPassword('company', dto.token, dto.newPassword);
    await this.emailService.sendPasswordChangedEmail({
      ...account,
      accountType: 'company',
    });
    if (account.company) {
      await this.notifyCompanyOwnersPasswordChanged(
        account.company,
        account.email,
        account.name,
      );
    }
    return { message: 'Password reset successfully' };
  }

  async resetPlatformPassword(dto: { token: string; newPassword: string; confirmPassword: string }) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Password confirmation does not match');
    }
    const account = await this.resetPassword('platform', dto.token, dto.newPassword);
    await this.emailService.sendPasswordChangedEmail({
      ...account,
      accountType: 'platform',
    });
    return { message: 'Password reset successfully' };
  }

  private async sendPasswordResetLink(
    accountType: 'company' | 'platform',
    accountId: string,
    email: string,
    name: string,
  ): Promise<boolean> {
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          ...(accountType === 'company'
            ? { companyUserId: accountId }
            : { platformUserId: accountId }),
          usedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
      await tx.passwordResetToken.create({
        data: {
          ...(accountType === 'company'
            ? { companyUserId: accountId }
            : { platformUserId: accountId }),
          tokenHash,
          expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
        },
      });
    });

    const frontendUrl = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/+$/, '');
    const resetRoute =
      accountType === 'company'
        ? '/company/reset-password'
        : '/platform/reset-password';
    const resetUrl = new URL(resetRoute, `${frontendUrl}/`);
    resetUrl.searchParams.set('token', token);

    try {
      await this.emailService.sendPasswordResetEmail({
        email,
        name,
        resetUrl: resetUrl.toString(),
      });
      return true;
    } catch {
      await this.prisma.passwordResetToken.updateMany({
        where: {
          tokenHash,
          usedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      return false;
    }
  }

  private async resetPassword(
    accountType: 'company' | 'platform',
    token: string,
    password: string,
  ): Promise<{
    email: string;
    name: string;
    company?: {
      name: string;
      users: { name: string; email: string }[];
    };
  }> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const account = await this.prisma.$transaction(async (tx) => {
      const reset = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (
        !reset ||
        reset.usedAt ||
        reset.revokedAt ||
        reset.expiresAt <= new Date() ||
        (accountType === 'company' ? !reset.companyUserId : !reset.platformUserId)
      ) {
        throw new BadRequestException('Reset token is invalid or expired');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      let account: {
        email: string;
        name: string;
        company?: {
          name: string;
          users: { name: string; email: string }[];
        };
      } | null = null;
      if (accountType === 'company' && reset.companyUserId) {
        account = await tx.companyUser.update({
          where: { id: reset.companyUserId },
          data: { passwordHash },
          select: {
            email: true,
            name: true,
            company: {
              select: {
                name: true,
                users: {
                  where: { role: 'OWNER', isActive: true },
                  select: { name: true, email: true },
                },
              },
            },
          },
        });
        await tx.refreshSession.updateMany({
          where: { companyUserId: reset.companyUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      } else if (accountType === 'platform' && reset.platformUserId) {
        account = await tx.platformUser.update({
          where: { id: reset.platformUserId },
          data: { passwordHash },
          select: { email: true, name: true },
        });
        await tx.refreshSession.updateMany({
          where: { platformUserId: reset.platformUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await tx.passwordResetToken.update({
        where: { id: reset.id },
        data: { usedAt: new Date(), revokedAt: new Date() },
      });
      if (!account) throw new BadRequestException('Reset token is invalid or expired');
      return account;
    });
    return account;
  }

  private async notifyCompanyOwnersPasswordChanged(
    company: {
      name: string;
      users: { name: string; email: string }[];
    },
    accountEmail: string,
    accountName: string,
  ) {
    await Promise.all(
      company.users
        .filter((owner) => owner.email !== accountEmail)
        .map((owner) =>
          this.emailService.sendCompanyActivityEmail({
            email: owner.email,
            name: owner.name,
            companyName: company.name,
            activity: 'user-password-changed',
            details: `${accountName} (${accountEmail})`,
          }),
        ),
    );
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
