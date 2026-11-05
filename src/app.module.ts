import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';

import { PrismaModule } from './prisma/prisma.module.js';
import { CommonModule } from './common/common.module.js';
import { AuthModule } from './core/auth/auth.module.js';
import { PlatformModule } from './core/platform/platform.module.js';
import { CompanyModule } from './core/company/company.module.js';
import { EmployeeModule } from './core/employee/employee.module.js';
import { IdCardModule } from './core/id-card/id-card.module.js';
import { VerificationModule } from './core/verification/verification.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),

        PORT: Joi.number().port().default(3000),

        DATABASE_URL: Joi.string().uri().required(),

        JWT_ACCESS_SECRET: Joi.string().min(32).required(),

        JWT_REFRESH_SECRET: Joi.string().min(32).required(),

        JWT_ACCESS_EXPIRES_IN: Joi.string().required(),

        JWT_REFRESH_EXPIRES_IN: Joi.string().required(),

        FRONTEND_URL: Joi.string().uri().required(),
        APP_BASE_DOMAIN: Joi.string().required(),

        PAGINATION_DEFAULT_PAGE: Joi.number().integer().min(1).default(1),

        PAGINATION_DEFAULT_LIMIT: Joi.number().integer().min(1).default(20),

        PAGINATION_MAX_LIMIT: Joi.number().integer().min(1).default(100),
      }),
    }),

    PrismaModule,
    CommonModule,
    AuthModule,
    PlatformModule,
    CompanyModule,
    EmployeeModule,
    IdCardModule,
    VerificationModule,
  ],
})
export class AppModule {}
