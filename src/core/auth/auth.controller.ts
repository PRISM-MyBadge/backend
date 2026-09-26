import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { PlatformLoginDto } from './dto/platform-login.dto.js';
import { CompanyLoginDto } from './dto/company-login.dto.js';

import { CompanyCurrentUser } from './decorators/company-current-user.decorator.js';
import type { CompanyAuthenticatedUser } from './decorators/company-current-user.decorator.js';
import { CompanyJwtAuthGuard } from './guards/company-jwt-auth.guard.js';

import { CompanyRoles } from './decorators/company-roles.decorator.js';
import { CompanyRoleGuard } from './guards/company-role.guard.js';
import { CompanyUserRole } from '../../generated/prisma/client.js';

import { CurrentCompanyId } from './decorators/current-company-id.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('platform/login')
  async loginPlatform(@Body() loginDto: PlatformLoginDto) {
    return this.authService.loginPlatform(loginDto);
  }

  @Post('platform/refresh')
  async refreshPlatform(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshPlatform(refreshTokenDto.refreshToken);
  }

  @Post('platform/logout')
  async logoutPlatform(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.logoutPlatform(refreshTokenDto.refreshToken);
  }

  @Post('company/login')
  async loginCompany(@Body() loginDto: CompanyLoginDto) {
    return this.authService.loginCompany(loginDto);
  }

  @Post('company/refresh')
  async refreshCompany(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshCompany(refreshTokenDto.refreshToken);
  }

  @Get('company/me')
  @UseGuards(CompanyJwtAuthGuard)
  @ApiBearerAuth('access-token')
  async getCompanyCurrentUser(
    @CompanyCurrentUser() user: CompanyAuthenticatedUser,
  ) {
    return this.authService.getCompanyCurrentUser(user.id);
  }
}
