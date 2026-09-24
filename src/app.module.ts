import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';

import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './core/auth/auth.module.js';
import { PlatformModule } from './core/platform/platform.module.js';
import { CompanyModule } from './core/company/company.module.js';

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
      }),
    }),

    PrismaModule,
    AuthModule,
    PlatformModule,
    CompanyModule,
  ],
})
export class AppModule {}
