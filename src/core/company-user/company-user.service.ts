import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../../generated/prisma/client.js';
import { CompanyUserRole } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService, type CompanyActivity } from '../email/email.service.js';
import { getPagination } from '../../common/utils/pagination.util.js';
import type { CreateCompanyUserDto } from './dto/create-company-user.dto.js';
import type { UpdateCompanyUserDto } from './dto/update-company-user.dto.js';
import type { ListCompanyUserDto } from './dto/list-company-user.dto.js';

const safeUserSelect = {
  id: true,
  companyId: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CompanyUserSelect;

type CompanyNotificationContext = {
  name: string;
  users: { name: string; email: string }[];
};

@Injectable()
export class CompanyUserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async findAll(companyId: string, query: ListCompanyUserDto) {
    const { page, limit, skip } = getPagination(this.configService, query.page, query.limit);
    const search = query.search?.trim();
    const where: Prisma.CompanyUserWhereInput = {
      companyId,
      ...(query.role ? { role: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [users, total] = await this.prisma.$transaction([
      this.prisma.companyUser.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: safeUserSelect,
      }),
      this.prisma.companyUser.count({ where }),
    ]);

    return {
      data: users,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(companyId: string, id: string) {
    const user = await this.prisma.companyUser.findFirst({
      where: { id, companyId },
      select: safeUserSelect,
    });
    if (!user) throw new NotFoundException('Company user not found');
    return user;
  }

  async updateOwnProfile(companyId: string, userId: string, name: string) {
    const user = await this.prisma.companyUser.findFirst({
      where: { id: userId, companyId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('Company user not found');
    const company = await this.getCompanyNotificationContext(companyId);
    const updated = await this.prisma.companyUser.update({
      where: { id: user.id },
      data: { name: name.trim() },
      select: safeUserSelect,
    });
    await this.notifyAccountAndOwners(company, updated, 'user-updated');
    return updated;
  }

  async create(companyId: string, dto: CreateCompanyUserDto) {
    if (dto.role !== CompanyUserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN accounts can be created');
    }
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const company = await this.getCompanyNotificationContext(companyId);
    try {
      const created = await this.prisma.companyUser.create({
        data: {
          companyId,
          name: dto.name.trim(),
          email,
          passwordHash,
          role: CompanyUserRole.ADMIN,
          isActive: true,
        },
        select: safeUserSelect,
      });
      await this.notifyAccountAndOwners(company, created, 'user-created');
      return created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already in use');
      }
      throw error;
    }
  }

  async update(companyId: string, id: string, dto: UpdateCompanyUserDto) {
    const user = await this.prisma.companyUser.findFirst({ where: { id, companyId } });
    if (!user) throw new NotFoundException('Company user not found');
    if (user.role === CompanyUserRole.OWNER) {
      throw new ForbiddenException("The company owner's role cannot be changed");
    }
    if (dto.role && dto.role !== CompanyUserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN is a permitted role');
    }
    const company = await this.getCompanyNotificationContext(companyId);
    const updated = await this.prisma.companyUser.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.role ? { role: dto.role } : {}),
      },
      select: safeUserSelect,
    });
    await this.notifyAccountAndOwners(company, updated, 'user-updated');
    return updated;
  }

  async changeStatus(companyId: string, id: string, isActive: boolean, actorId: string) {
    const company = await this.getCompanyNotificationContext(companyId);
    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.companyUser.findFirst({
        where: { id, companyId },
        select: { id: true, role: true, isActive: true },
      });
      if (!user) throw new NotFoundException('Company user not found');

      if (!isActive) {
        if (user.role === CompanyUserRole.OWNER) {
          const activeOwners = await tx.companyUser.count({
            where: { companyId, role: CompanyUserRole.OWNER, isActive: true },
          });
          if (activeOwners <= 1) {
            throw new BadRequestException('The last active company owner cannot be deactivated');
          }
        }
        if (user.id === actorId) {
          throw new ForbiddenException('You cannot deactivate your own account');
        }
      }

      const updated = await tx.companyUser.update({
        where: { id: user.id },
        data: { isActive },
        select: safeUserSelect,
      });
      if (!isActive) {
        await tx.refreshSession.updateMany({
          where: { companyUserId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated;
    });
    await this.notifyAccountAndOwners(
      company,
      updated,
      isActive ? 'user-activated' : 'user-deactivated',
    );
    return updated;
  }

  private async notifyAccountAndOwners(
    company: CompanyNotificationContext,
    account: { name: string; email: string },
    activity: CompanyActivity,
  ) {
    await Promise.all([
      this.emailService.sendCompanyActivityEmail({
        email: account.email,
        name: account.name,
        companyName: company.name,
        activity,
      }),
      ...company.users
        .filter((owner) => owner.email !== account.email)
        .map((owner) =>
          this.emailService.sendCompanyActivityEmail({
            email: owner.email,
            name: owner.name,
            companyName: company.name,
            activity,
            details: `${account.name} (${account.email})`,
          }),
        ),
    ]);
  }

  private async getCompanyNotificationContext(
    companyId: string,
  ): Promise<CompanyNotificationContext> {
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
