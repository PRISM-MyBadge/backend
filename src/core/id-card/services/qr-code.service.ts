import { Injectable } from '@nestjs/common';
import QRCode from 'qrcode';

@Injectable()
export class QrCodeService {
  async generate(verificationUrl: string): Promise<string> {
    return QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
    });
  }
}
