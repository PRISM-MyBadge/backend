import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';

import { PlatformJwtAuthGuard } from '../auth/guards/platform-jwt-auth.guard.js';
import { PlatformOwnerGuard } from '../auth/guards/platform-owner.guard.js';
import { PlatformService } from './platform.service.js';
import { ReviewCompanyDto } from './dto/review-company.dto.js';
import { SuspendCompanyDto } from './dto/suspend-company.dto.js';
import { UpdatePlatformProfileDto } from './dto/update-platform-profile.dto.js';
import { UpdateCompanyProfileDto } from '../company/dto/update-company-profile.dto.js';

@Controller('platform')
@UseGuards(PlatformJwtAuthGuard, PlatformOwnerGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('me')
  async getCurrentUser(@CurrentUser() user: AuthenticatedUser) {
    return this.platformService.getCurrentUser(user.id);
  }

  @Get('profile')
  async getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.platformService.getCurrentUser(user.id);
  }

  @Patch('profile')
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePlatformProfileDto,
  ) {
    return this.platformService.updateProfile(user.id, dto);
  }

  @Get('companies')
  async getCompanies() {
    return this.platformService.getCompanies();
  }

  @Get('companies/:companyId')
  async getCompany(
    @Param(
      'companyId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    companyId: string,
  ) {
    return this.platformService.getCompany(companyId);
  }

  @Patch('companies/:companyId')
  async updateCompany(
    @Param(
      'companyId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    companyId: string,
    @Body() dto: UpdateCompanyProfileDto,
  ) {
    return this.platformService.updateCompany(companyId, dto);
  }

  @Patch('companies/:companyId/review')
  async reviewCompany(
    @Param(
      'companyId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    companyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() reviewCompanyDto: ReviewCompanyDto,
  ) {
    return this.platformService.reviewCompany(
      companyId,
      user.id,
      reviewCompanyDto,
    );
  }

  @Patch('companies/:companyId/suspend')
  async suspendCompany(
    @Param(
      'companyId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    companyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() suspendCompanyDto?: SuspendCompanyDto,
  ) {
    return this.platformService.suspendCompany(
      companyId,
      user.id,
      suspendCompanyDto?.note,
    );
  }

  @Patch('companies/:companyId/restore')
  async restoreCompany(
    @Param(
      'companyId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    companyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() restoreCompanyDto?: SuspendCompanyDto,
  ) {
    return this.platformService.restoreCompany(
      companyId,
      user.id,
      restoreCompanyDto?.note,
    );
  }
}
