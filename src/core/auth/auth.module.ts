import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PlatformJwtAuthGuard } from './guards/platform-jwt-auth.guard.js';
import { PlatformJwtStrategy } from './strategies/platform-jwt.strategy.js';
import { PlatformOwnerGuard } from './guards/platform-owner.guard.js';
import { CompanyJwtAuthGuard } from './guards/company-jwt-auth.guard.js';
import { CompanyJwtStrategy } from './strategies/company-jwt.strategy.js';
import { CompanyRoleGuard } from './guards/company-role.guard.js';
import { EmailModule } from '../email/email.module.js';

import type { StringValue } from 'ms';

@Module({
  imports: [
    PassportModule,
    EmailModule,

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),

        signOptions: {
          expiresIn: configService.getOrThrow<StringValue>(
            'JWT_ACCESS_EXPIRES_IN',
          ),
        },
      }),
    }),
  ],

  controllers: [AuthController],

  providers: [
    AuthService,
    PlatformOwnerGuard,
    PlatformJwtStrategy,
    PlatformJwtAuthGuard,
    CompanyJwtStrategy,
    CompanyJwtAuthGuard,
    CompanyRoleGuard,
  ],

  exports: [
    AuthService,
    PlatformJwtAuthGuard,
    PlatformOwnerGuard,
    CompanyJwtAuthGuard,
    CompanyRoleGuard,
  ],
})
export class AuthModule {}
