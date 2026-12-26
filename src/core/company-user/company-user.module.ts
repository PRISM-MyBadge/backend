import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CompanyUserController } from './company-user.controller.js';
import { CompanyUserService } from './company-user.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CompanyUserController],
  providers: [CompanyUserService],
})
export class CompanyUserModule {}
