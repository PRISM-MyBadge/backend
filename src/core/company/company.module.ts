import { Module } from '@nestjs/common';

import { CompanyController, CompanyProfileController } from './company.controller.js';
import { CompanyService } from './company.service.js';
import { ProtectedTermService } from './services/protected-term.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [CompanyController, CompanyProfileController],
  providers: [CompanyService, ProtectedTermService, ReservedSlugService],
})
export class CompanyModule {}
