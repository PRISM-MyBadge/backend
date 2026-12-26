import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  CompanyStatus,
  ScreeningStatus,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

import type { ReviewCompanyDto } from './dto/review-company.dto.js';
import { EmailService, type CompanyEmailStatus } from '../email/email.service.js';
import type { UpdateCompanyProfileDto } from '../company/dto/update-company-profile.dto.js';

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async updateProfile(userId: string, dto: { name?: string }) {
    const user = await this.prisma.platformUser.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Platform user not found');
    return this.prisma.platformUser.update({
      where: { id: userId },
      data: dto.name !== undefined ? { name: dto.name.trim() } : {},
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        updatedAt: true,
      },
    });
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.platformUser.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return user;
  }

  async getCompanies() {
    return this.prisma.company.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        website: true,
        logoUrl: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
        createdAt: true,
        updatedAt: true,

        _count: {
          select: {
            users: true,
            employees: true,
            idCards: true,
            verificationLogs: true,
          },
        },
      },
    });
  }

  async getCompany(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: {
        id: companyId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        website: true,
        logoUrl: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
        createdAt: true,
        updatedAt: true,

        reviewedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },

        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true,
          },
        },

        slugScreenings: {
          orderBy: {
            createdAt: 'desc',
          },
          select: {
            id: true,
            requestedSlug: true,
            matchedText: true,
            matchType: true,
            severity: true,
            source: true,
            createdAt: true,

            matchedTerm: {
              select: {
                id: true,
                term: true,
                type: true,
                matchType: true,
                reason: true,
                source: true,
              },
            },
          },
        },

        _count: {
          select: {
            employees: true,
            idCards: true,
            verificationLogs: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return company;
  }

  async updateCompany(companyId: string, dto: UpdateCompanyProfileDto) {
    const existing = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        users: {
          where: { role: 'OWNER', isActive: true },
          select: { name: true, email: true },
        },
      },
    });
    if (!existing) throw new NotFoundException('Company not found');
    const updatedCompany = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.email !== undefined
          ? { email: dto.email?.trim().toLowerCase() || null }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.website !== undefined
          ? { website: dto.website?.trim() || null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        website: true,
        logoUrl: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    await Promise.all(
      existing.users.map((owner) =>
        this.emailService.sendCompanyActivityEmail({
          email: owner.email,
          name: owner.name,
          companyName: updatedCompany.name,
          activity: 'company-profile-updated',
          details: 'Updated by a PRISM platform administrator',
        }),
      ),
    );
    return updatedCompany;
  }

  async reviewCompany(
    companyId: string,
    platformUserId: string,
    reviewCompanyDto: ReviewCompanyDto,
  ) {
    const company = await this.prisma.company.findUnique({
      where: {
        id: companyId,
      },
      include: {
        users: {
          where: { role: 'OWNER', isActive: true },
          select: { name: true, email: true },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    const { status, note } = reviewCompanyDto;

    if (status !== CompanyStatus.ACTIVE && status !== CompanyStatus.REJECTED) {
      throw new BadRequestException(
        'Company can only be approved or rejected during review',
      );
    }

    if (company.status !== CompanyStatus.PENDING) {
      throw new BadRequestException(
        `Company cannot be reviewed because its current status is ${company.status}`,
      );
    }

    const updatedCompany = await this.prisma.company.update({
      where: {
        id: companyId,
      },
      data: {
        status,
        reviewedById: platformUserId,
        reviewedAt: new Date(),
        reviewNote: note ?? null,

        ...(status === CompanyStatus.ACTIVE
          ? {
              screeningStatus:
                company.screeningStatus === ScreeningStatus.PENDING
                  ? ScreeningStatus.CLEAR
                  : company.screeningStatus,
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
      },
    });

    await Promise.all(
      company.users.map((owner) =>
        this.notifyCompanyOwner(
          owner,
          updatedCompany.name,
          status === CompanyStatus.ACTIVE ? 'active' : 'rejected',
          note,
        ),
      ),
    );

    return {
      message:
        status === CompanyStatus.ACTIVE
          ? 'Company approved successfully'
          : 'Company rejected successfully',
      company: updatedCompany,
    };
  }

  async suspendCompany(
    companyId: string,
    platformUserId: string,
    note?: string,
  ) {
    const company = await this.prisma.company.findUnique({
      where: {
        id: companyId,
      },
      include: {
        users: {
          where: { role: 'OWNER', isActive: true },
          select: { name: true, email: true },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (company.status !== CompanyStatus.ACTIVE) {
      throw new BadRequestException(
        `Only active companies can be suspended. Current status is ${company.status}`,
      );
    }

    const updatedCompany = await this.prisma.company.update({
      where: {
        id: companyId,
      },
      data: {
        status: CompanyStatus.SUSPENDED,
        reviewedById: platformUserId,
        reviewedAt: new Date(),
        reviewNote: note ?? null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
      },
    });

    await Promise.all(
      company.users.map((owner) =>
        this.notifyCompanyOwner(owner, updatedCompany.name, 'suspended', note),
      ),
    );

    return {
      message: 'Company suspended successfully',
      company: updatedCompany,
    };
  }

  async restoreCompany(
    companyId: string,
    platformUserId: string,
    note?: string,
  ) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: {
        users: {
          where: { role: 'OWNER', isActive: true },
          select: { name: true, email: true },
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    if (company.status !== CompanyStatus.SUSPENDED) {
      throw new BadRequestException(
        `Only suspended companies can be restored. Current status is ${company.status}`,
      );
    }
    const updatedCompany = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        status: CompanyStatus.ACTIVE,
        reviewedById: platformUserId,
        reviewedAt: new Date(),
        reviewNote: note ?? null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        screeningStatus: true,
        reviewedAt: true,
        reviewNote: true,
      },
    });
    await Promise.all(
      company.users.map((owner) =>
        this.notifyCompanyOwner(owner, updatedCompany.name, 'restored', note),
      ),
    );
    return {
      message: 'Company restored successfully',
      company: updatedCompany,
    };
  }

  private async notifyCompanyOwner(
    owner: { email: string; name: string } | undefined,
    companyName: string,
    status: CompanyEmailStatus,
    note?: string | null,
  ) {
    if (!owner) return;

    await this.emailService.sendCompanyLifecycleEmail({
      email: owner.email,
      name: owner.name,
      companyName,
      status,
      note,
    });
  }
}
