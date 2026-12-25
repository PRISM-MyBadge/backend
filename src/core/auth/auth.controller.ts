import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { PlatformLoginDto } from './dto/platform-login.dto.js';
import { CompanyLoginDto } from './dto/company-login.dto.js';

import { CompanyCurrentUser } from './decorators/company-current-user.decorator.js';
import type { CompanyAuthenticatedUser } from './decorators/company-current-user.decorator.js';
import { CompanyJwtAuthGuard } from './guards/company-jwt-auth.guard.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('platform/login')
  @ResponseMessage('Platform user logged in successfully')
  async loginPlatform(@Body() loginDto: PlatformLoginDto) {
    return this.authService.loginPlatform(loginDto);
  }

  @Post('platform/refresh')
  async refreshPlatform(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshPlatform(refreshTokenDto.refreshToken);
  }

  @Post('platform/logout')
  @ResponseMessage('Logged out successfully')
  async logoutPlatform(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.logoutPlatform(refreshTokenDto.refreshToken);
  }

  @Post('company/login')
  @ResponseMessage('Company user logged in successfully')
  async loginCompany(@Body() loginDto: CompanyLoginDto) {
    return this.authService.loginCompany(loginDto);
  }

  @Post('company/refresh')
  async refreshCompany(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshCompany(refreshTokenDto.refreshToken);
  }

  @Post('company/logout')
  @ResponseMessage('Logged out successfully')
  async logoutCompany(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.logoutCompany(refreshTokenDto.refreshToken);
  }

  @Get('company/me')
  @UseGuards(CompanyJwtAuthGuard)
  async getCompanyCurrentUser(
    @CompanyCurrentUser() user: CompanyAuthenticatedUser,
  ) {
    return this.authService.getCompanyCurrentUser(user.id);
  }
}
