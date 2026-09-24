import { Module } from '@nestjs/common';

import { CompanyController } from './company.controller.js';
import { CompanyService } from './company.service.js';
import { ProtectedTermService } from './services/protected-term.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';

@Module({
  controllers: [CompanyController],
  providers: [CompanyService, ProtectedTermService, ReservedSlugService],
})
export class CompanyModule {}
