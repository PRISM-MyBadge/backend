import { Body, Controller, Get, Patch, Post, UploadedFile, UseGuards, UseInterceptors, FileTypeValidator, MaxFileSizeValidator, ParseFilePipe } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';

import { CompanyService } from './company.service.js';
import { CreateCompanyDto } from '../company/dto/create-company.dto.js';
import { UpdateCompanyProfileDto } from './dto/update-company-profile.dto.js';
import { CompanyJwtAuthGuard } from '../auth/guards/company-jwt-auth.guard.js';
import { CompanyRoleGuard } from '../auth/guards/company-role.guard.js';
import { CompanyRoles } from '../auth/decorators/company-roles.decorator.js';
import { CurrentCompanyId } from '../auth/decorators/current-company-id.decorator.js';
import { CompanyUserRole } from '../../generated/prisma/client.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

@ApiTags('Companies')
@Controller('companies')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Post('register')
  async register(@Body() createCompanyDto: CreateCompanyDto) {
    return this.companyService.register(createCompanyDto);
  }
}

@ApiTags('Company Profile')
@Controller('company')
export class CompanyProfileController {
  constructor(private readonly companyService: CompanyService) {}

  @Get('profile')
  @ApiBearerAuth('access-token')
  @UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  getProfile(@CurrentCompanyId() companyId: string) {
    return this.companyService.getProfile(companyId);
  }

  @Patch('profile')
  @ApiBearerAuth('access-token')
  @UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
  @CompanyRoles(CompanyUserRole.OWNER)
  @ResponseMessage('Company profile updated successfully')
  updateProfile(
    @CurrentCompanyId() companyId: string,
    @Body() dto: UpdateCompanyProfileDto,
  ) {
    return this.companyService.updateProfile(companyId, dto);
  }

  @Patch('profile/logo')
  @ApiBearerAuth('access-token')
  @UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
  @CompanyRoles(CompanyUserRole.OWNER)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { logo: { type: 'string', format: 'binary' } }, required: ['logo'] } })
  @ResponseMessage('Company logo updated successfully')
  @UseInterceptors(FileInterceptor('logo', { storage: memoryStorage() }))
  updateLogo(
    @CurrentCompanyId() companyId: string,
    @UploadedFile(new ParseFilePipe({
      validators: [
        new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
        new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ }),
      ],
    })) logo: Express.Multer.File,
  ) {
    return this.companyService.updateLogo(companyId, logo);
  }
}
