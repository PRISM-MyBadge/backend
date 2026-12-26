import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { IdCardController } from './id-card.controller.js';
import { IdCardService } from './id-card.service.js';
import { IdCardTokenService } from './services/id-card-token.service.js';
import { QrCodeService } from './services/qr-code.service.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [AuthModule, EmailModule],
  controllers: [IdCardController],
  providers: [IdCardService, IdCardTokenService, QrCodeService],
})
export class IdCardModule {}
