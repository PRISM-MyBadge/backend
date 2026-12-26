import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { PlatformController } from './platform.controller.js';
import { PlatformService } from './platform.service.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [AuthModule, EmailModule],
  controllers: [PlatformController],
  providers: [PlatformService],
})
export class PlatformModule {}
