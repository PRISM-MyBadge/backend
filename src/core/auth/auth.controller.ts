import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { PlatformLoginDto } from './dto/platform-login.dto.js';
import { CompanyLoginDto } from './dto/company-login.dto.js';

import { CompanyCurrentUser } from './decorators/company-current-user.decorator.js';
import type { CompanyAuthenticatedUser } from './decorators/company-current-user.decorator.js';
import { CompanyJwtAuthGuard } from './guards/company-jwt-auth.guard.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { PlatformJwtAuthGuard } from './guards/platform-jwt-auth.guard.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import type { AuthenticatedUser } from './decorators/current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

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

  @Patch('company/change-password')
  @UseGuards(CompanyJwtAuthGuard)
  @ResponseMessage('Password changed successfully')
  changeCompanyPassword(
    @CompanyCurrentUser() user: CompanyAuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changeCompanyPassword(user.id, dto);
  }

  @Patch('platform/change-password')
  @UseGuards(PlatformJwtAuthGuard)
  @ResponseMessage('Password changed successfully')
  changePlatformPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePlatformPassword(user.id, dto);
  }

  @Post('company/forgot-password')
  forgotCompanyPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotCompanyPassword(dto.email);
  }

  @Post('company/reset-password')
  resetCompanyPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetCompanyPassword(dto);
  }

  @Post('platform/forgot-password')
  forgotPlatformPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPlatformPassword(dto.email);
  }

  @Post('platform/reset-password')
  resetPlatformPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPlatformPassword(dto);
  }
}
