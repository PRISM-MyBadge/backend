import { Body, Controller, Post } from '@nestjs/common';

import { CompanyService } from './company.service.js';
import { CreateCompanyDto } from '../company/dto/create-company.dto.js';

@Controller('companies')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Post('register')
  async register(@Body() createCompanyDto: CreateCompanyDto) {
    return this.companyService.register(createCompanyDto);
  }
}
