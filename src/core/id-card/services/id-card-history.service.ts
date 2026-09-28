import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../prisma/prisma.service.js';
import { IdCardHistoryAction } from '../../../generated/prisma/client.js';

@Injectable()
export class IdCardHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    companyId: string,
    employeeId: string,
    idCardId: string,
    action: IdCardHistoryAction,
    reason?: string,
    performedBy?: string,
  ) {
    return this.prisma.idCardHistory.create({
      data: {
        companyId,
        employeeId,
        idCardId,
        action,
        reason: reason?.trim() || null,
        performedBy: performedBy ?? null,
      },
    });
  }
}
