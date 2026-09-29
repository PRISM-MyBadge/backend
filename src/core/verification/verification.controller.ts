import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';

import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

import { VerificationService } from './verification.service.js';

@ApiTags('Public Verification')
@Controller('v')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get(':token')
  @ResponseMessage('ID card verification completed successfully')
  async verify(@Param('token') token: string, @Req() request: Request) {
    return this.verificationService.verify(
      token,
      request.ip,
      request.get('user-agent') ?? undefined,
    );
  }
}
