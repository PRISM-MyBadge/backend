import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../prisma/prisma.service.js';
import { IdCardTokenService } from './services/id-card-token.service.js';
import { CreateIdCardDto } from './dto/create-id-card.dto.js';
import { ListIdCardDto } from './dto/list-id-card.dto.js';
import { QrCodeService } from './services/qr-code.service.js';

import {
  EmployeeStatus,
  IdCardHistoryAction,
  IdCardStatus,
  Prisma,
} from '../../generated/prisma/client.js';

import { getPagination } from '../../common/utils/pagination.util.js';
import type { PaginatedResponse } from '../../common/types/paginated-response.type.js';
import { RevokeIdCardDto } from './dto/revoke-id-card.dto.js';
import { EmailService } from '../email/email.service.js';
import { CompanyUserRole } from '../../generated/prisma/enums.js';

@Injectable()
export class IdCardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly tokenService: IdCardTokenService,
    private readonly qrCodeService: QrCodeService,
    private readonly emailService: EmailService,
  ) {}

  private async generateUniqueToken(
    prisma: Prisma.TransactionClient,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const token = this.tokenService.generate();

      const existing = await prisma.idCard.findUnique({
        where: {
          verificationToken: token,
        },
        select: {
          id: true,
        },
      });

      if (!existing) {
        return token;
      }
    }

    throw new BadRequestException(
      'Unable to generate a unique verification token',
    );
  }

  private async createHistory(
    prisma: Prisma.TransactionClient,
    companyId: string,
    employeeId: string,
    idCardId: string,
    action: IdCardHistoryAction,
    performedBy: string,
    reason?: string,
  ) {
    return prisma.idCardHistory.create({
      data: {
        companyId,
        employeeId,
        idCardId,
        action,
        performedBy,
        reason: reason?.trim() || null,
      },
    });
  }

  async create(
    companyId: string,
    performedBy: string,
    dto: CreateIdCardDto,
  ): Promise<unknown> {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: dto.employeeId,
        companyId,
      },
      select: {
        id: true,
        employeeId: true,
        fullName: true,
        photoUrl: true,
        department: true,
        designation: true,
        joiningDate: true,
        status: true,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (employee.status === EmployeeStatus.INACTIVE) {
      throw new BadRequestException(
        'Cannot generate an ID card for an inactive employee',
      );
    }

    const existingActiveCard = await this.prisma.idCard.findFirst({
      where: {
        companyId,
        employeeId: employee.id,
        status: IdCardStatus.ACTIVE,
      },
      select: {
        id: true,
      },
    });

    if (existingActiveCard) {
      throw new BadRequestException('Employee already has an active ID card');
    }

    const notificationContext = await this.getCompanyNotificationContext(companyId);
    const card = await this.prisma.$transaction(async (tx) => {
      const verificationToken = await this.generateUniqueToken(tx);

      const card = await tx.idCard.create({
        data: {
          companyId,
          employeeId: employee.id,
          verificationToken,
          status: IdCardStatus.ACTIVE,
        },
        select: {
          id: true,
          employeeId: true,
          verificationToken: true,
          issueDate: true,
          status: true,
          revokedAt: true,
          revokedReason: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.createHistory(
        tx,
        companyId,
        employee.id,
        card.id,
        IdCardHistoryAction.ISSUED,
        performedBy,
      );

      return card;
    });
    await this.notifyCompanyOwners(
      notificationContext,
      'id-card-issued',
    );
    return card;
  }

  async findOne(companyId: string, id: string) {
    const card = await this.prisma.idCard.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
        employeeId: true,
        verificationToken: true,
        issueDate: true,
        status: true,
        revokedAt: true,
        revokedReason: true,
        createdAt: true,
        updatedAt: true,

        employee: {
          select: {
            id: true,
            employeeId: true,
            fullName: true,
            photoUrl: true,
            department: true,
            designation: true,
            joiningDate: true,
            status: true,
          },
        },
      },
    });

    if (!card) {
      throw new NotFoundException('ID card not found');
    }

    return card;
  }

  async findAll(
    companyId: string,
    query: ListIdCardDto,
  ): Promise<PaginatedResponse<unknown>> {
    const pagination = getPagination(
      this.configService,
      query.page,
      query.limit,
    );

    const search = query.search?.trim();

    const where = {
      companyId,

      ...(query.status
        ? {
            status: query.status,
          }
        : {}),

      ...(query.employeeId
        ? {
            employeeId: query.employeeId,
          }
        : {}),

      ...(search
        ? {
            OR: [
              {
                employee: {
                  employeeId: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              },
              {
                employee: {
                  fullName: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              },
              {
                employee: {
                  department: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              },
              {
                employee: {
                  designation: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [cards, total] = await this.prisma.$transaction([
      this.prisma.idCard.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          employeeId: true,
          issueDate: true,
          status: true,
          revokedAt: true,
          revokedReason: true,
          createdAt: true,
          updatedAt: true,

          employee: {
            select: {
              id: true,
              employeeId: true,
              fullName: true,
              photoUrl: true,
              department: true,
              designation: true,
              status: true,
            },
          },
        },
      }),

      this.prisma.idCard.count({
        where,
      }),
    ]);

    return {
      data: cards,
      meta: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  async revoke(
    companyId: string,
    performedBy: string,
    id: string,
    dto: RevokeIdCardDto,
  ): Promise<unknown> {
    const notificationContext = await this.getCompanyNotificationContext(companyId);
    const card = await this.prisma.$transaction(async (tx) => {
      const card = await tx.idCard.findFirst({
        where: {
          id,
          companyId,
        },
        select: {
          id: true,
          employeeId: true,
          status: true,
        },
      });

      if (!card) {
        throw new NotFoundException('ID card not found');
      }

      if (card.status === IdCardStatus.REVOKED) {
        throw new BadRequestException('ID card is already revoked');
      }

      const reason = dto.reason?.trim() || null;

      const updatedCard = await tx.idCard.update({
        where: {
          id: card.id,
        },
        data: {
          status: IdCardStatus.REVOKED,
          revokedAt: new Date(),
          revokedReason: reason,
        },
        select: {
          id: true,
          employeeId: true,
          issueDate: true,
          status: true,
          revokedAt: true,
          revokedReason: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.createHistory(
        tx,
        companyId,
        card.employeeId,
        card.id,
        IdCardHistoryAction.REVOKED,
        performedBy,
        reason ?? undefined,
      );

      return updatedCard;
    });
    await this.notifyCompanyOwners(
      notificationContext,
      'id-card-revoked',
    );
    return card;
  }

  async reissue(
    companyId: string,
    performedBy: string,
    id: string,
  ): Promise<unknown> {
    const notificationContext = await this.getCompanyNotificationContext(companyId);
    const card = await this.prisma.$transaction(async (tx) => {
      const oldCard = await tx.idCard.findFirst({
        where: {
          id,
          companyId,
        },
        select: {
          id: true,
          employeeId: true,
          status: true,
        },
      });

      if (!oldCard) {
        throw new NotFoundException('ID card not found');
      }

      if (oldCard.status === IdCardStatus.REVOKED) {
        throw new BadRequestException('Cannot reissue a revoked ID card');
      }

      const employee = await tx.employee.findFirst({
        where: {
          id: oldCard.employeeId,
          companyId,
        },
        select: {
          id: true,
          status: true,
          employeeId: true,
          fullName: true,
        },
      });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      if (employee.status === EmployeeStatus.INACTIVE) {
        throw new BadRequestException(
          'Cannot reissue an ID card for an inactive employee',
        );
      }

      const verificationToken = await this.generateUniqueToken(tx);

      const now = new Date();

      await tx.idCard.update({
        where: {
          id: oldCard.id,
        },
        data: {
          status: IdCardStatus.REVOKED,
          revokedAt: now,
          revokedReason: 'Replaced by a new ID card',
        },
      });

      await this.createHistory(
        tx,
        companyId,
        employee.id,
        oldCard.id,
        IdCardHistoryAction.REVOKED,
        performedBy,
        'Replaced by a new ID card',
      );

      const newCard = await tx.idCard.create({
        data: {
          companyId,
          employeeId: employee.id,
          verificationToken,
          issueDate: now,
          status: IdCardStatus.ACTIVE,
        },
        select: {
          id: true,
          employeeId: true,
          verificationToken: true,
          issueDate: true,
          status: true,
          revokedAt: true,
          revokedReason: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.createHistory(
        tx,
        companyId,
        employee.id,
        newCard.id,
        IdCardHistoryAction.ISSUED,
        performedBy,
        `Replacement for ID card ${oldCard.id}`,
      );

      return newCard;
    });
    await this.notifyCompanyOwners(
      notificationContext,
      'id-card-reissued',
    );
    return card;
  }

  async reactivate(
    companyId: string,
    performedBy: string,
    id: string,
  ): Promise<unknown> {
    const notificationContext = await this.getCompanyNotificationContext(companyId);
    const card = await this.prisma.$transaction(async (tx) => {
      const card = await tx.idCard.findFirst({
        where: {
          id,
          companyId,
        },
        select: {
          id: true,
          employeeId: true,
          status: true,
        },
      });

      if (!card) {
        throw new NotFoundException('ID card not found');
      }

      if (card.status === IdCardStatus.ACTIVE) {
        throw new BadRequestException('ID card is already active');
      }

      const employee = await tx.employee.findFirst({
        where: {
          id: card.employeeId,
          companyId,
        },
        select: {
          id: true,
          status: true,
          employeeId: true,
          fullName: true,
        },
      });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      if (employee.status === EmployeeStatus.INACTIVE) {
        throw new BadRequestException(
          'Cannot reactivate an ID card for an inactive employee',
        );
      }

      const activeCards = await tx.idCard.findMany({
        where: {
          companyId,
          employeeId: employee.id,
          status: IdCardStatus.ACTIVE,
          id: {
            not: card.id,
          },
        },
        select: {
          id: true,
        },
      });

      const now = new Date();

      for (const activeCard of activeCards) {
        await tx.idCard.update({
          where: {
            id: activeCard.id,
          },
          data: {
            status: IdCardStatus.REVOKED,
            revokedAt: now,
            revokedReason: 'Another ID card was reactivated',
          },
        });

        await this.createHistory(
          tx,
          companyId,
          employee.id,
          activeCard.id,
          IdCardHistoryAction.REVOKED,
          performedBy,
          'Another ID card was reactivated',
        );
      }

      const reactivatedCard = await tx.idCard.update({
        where: {
          id: card.id,
        },
        data: {
          status: IdCardStatus.ACTIVE,
          revokedAt: null,
          revokedReason: null,
        },
        select: {
          id: true,
          employeeId: true,
          verificationToken: true,
          issueDate: true,
          status: true,
          revokedAt: true,
          revokedReason: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.createHistory(
        tx,
        companyId,
        employee.id,
        card.id,
        IdCardHistoryAction.REACTIVATED,
        performedBy,
      );

      return reactivatedCard;
    });
    await this.notifyCompanyOwners(
      notificationContext,
      'id-card-reactivated',
    );
    return card;
  }

  async findHistory(companyId: string, id: string) {
    const card = await this.prisma.idCard.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
      },
    });

    if (!card) {
      throw new NotFoundException('ID card not found');
    }

    return this.prisma.idCardHistory.findMany({
      where: {
        companyId,
        idCardId: id,
      },
      select: {
        id: true,
        action: true,
        reason: true,
        performedBy: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async generateQrCode(companyId: string, id: string) {
    const card = await this.prisma.idCard.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
        verificationToken: true,
        status: true,
        company: {
          select: {
            slug: true,
          },
        },
      },
    });

    if (!card) {
      throw new NotFoundException('ID card not found');
    }

    if (card.status !== IdCardStatus.ACTIVE) {
      throw new BadRequestException(
        'Cannot generate a QR code for a revoked ID card',
      );
    }

    const nodeEnv = this.configService.get<string>('NODE_ENV');

    const verificationUrl =
      nodeEnv === 'production'
        ? `https://${card.company.slug}.${this.configService.get<string>('APP_BASE_DOMAIN')}/v/${card.verificationToken}`
        : `${this.configService.get<string>('FRONTEND_URL')!.replace(/\/+$/, '')}/v/${card.verificationToken}`;

    const qrCode = await this.qrCodeService.generate(verificationUrl);

    return {
      verificationUrl,
      qrCode,
    };
  }

  private async notifyCompanyOwners(
    company: {
      name: string;
      users: { name: string; email: string }[];
    },
    activity:
      | 'id-card-issued'
      | 'id-card-revoked'
      | 'id-card-reissued'
      | 'id-card-reactivated',
    details?: string,
  ) {
    await Promise.all(
      company.users.map((owner) =>
        this.emailService.sendCompanyActivityEmail({
          email: owner.email,
          name: owner.name,
          companyName: company.name,
          activity,
          details,
        }),
      ),
    );
  }

  private async getCompanyNotificationContext(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        name: true,
        users: {
          where: { role: CompanyUserRole.OWNER, isActive: true },
          select: { name: true, email: true },
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }
}
