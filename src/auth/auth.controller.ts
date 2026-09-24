import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import type { AuthenticatedUser } from './decorators/current-user.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { ApiBearerAuth } from '@nestjs/swagger';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('platform/login')
  async loginPlatform(@Body() loginDto: LoginDto) {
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
}
