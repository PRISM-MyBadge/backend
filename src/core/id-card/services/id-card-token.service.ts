import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

@Injectable()
export class IdCardTokenService {
  generate(): string {
    return randomBytes(32).toString('hex');
  }
}
