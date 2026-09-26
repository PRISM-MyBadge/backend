import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';

import { PlatformJwtAuthGuard } from '../auth/guards/platform-jwt-auth.guard.js';
import { PlatformOwnerGuard } from '../auth/guards/platform-owner.guard.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { PlatformService } from './platform.service.js';
import { ReviewCompanyDto } from './dto/review-company.dto.js';
import { SuspendCompanyDto } from './dto/suspend-company.dto.js';

@Controller('platform')
@ApiBearerAuth('access-token')
@UseGuards(PlatformJwtAuthGuard, PlatformOwnerGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('me')
  async getCurrentUser(@CurrentUser() user: AuthenticatedUser) {
    return this.platformService.getCurrentUser(user.id);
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
}
