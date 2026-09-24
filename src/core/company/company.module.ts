import { Module } from '@nestjs/common';

import { CompanyController } from './company.controller.js';
import { CompanyService } from './company.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';

@Module({
  controllers: [CompanyController],
  providers: [CompanyService, ReservedSlugService],
})
export class CompanyModule {}
