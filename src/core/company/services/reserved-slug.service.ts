import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../../prisma/prisma.service.js';

@Injectable()
export class ReservedSlugService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureAvailable(value: string): Promise<void> {
    const reservedSlug = await this.prisma.reservedSlug.findFirst({
      where: {
        value,
        active: true,
      },
    });

    if (reservedSlug) {
      throw new ConflictException(
        'This company slug is reserved and cannot be used',
      );
    }
  }
}
