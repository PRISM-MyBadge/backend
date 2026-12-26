import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import type { CreateCompanyDto } from './dto/create-company.dto.js';
import { ProtectedTermService } from './services/protected-term.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';
import { normalizeSlug } from './utils/slug.util.js';

import * as bcrypt from 'bcrypt';
import { LocalFileStorageService } from '../../common/storage/local-file.storage.js';
import { EmailService } from '../email/email.service.js';

import {
  CompanyStatus,
  ScreeningStatus,
  CompanyUserRole,
} from '../../generated/prisma/client.js';

@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservedSlugService: ReservedSlugService,
    private readonly protectedTermService: ProtectedTermService,
    private readonly fileStorage: LocalFileStorageService,
    private readonly emailService: EmailService,
  ) {}

  async getProfile(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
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
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async updateProfile(companyId: string, dto: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
  }) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        users: {
          where: { role: CompanyUserRole.OWNER, isActive: true },
          select: { name: true, email: true },
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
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
        updatedAt: true,
      },
    });
    await Promise.all(
      company.users.map((owner) =>
        this.emailService.sendCompanyActivityEmail({
          email: owner.email,
          name: owner.name,
          companyName: updatedCompany.name,
          activity: 'company-profile-updated',
        }),
      ),
    );
    return updatedCompany;
  }

  async updateLogo(companyId: string, file: Express.Multer.File) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const logoUrl = await this.fileStorage.saveCompanyLogo(companyId, file);
    const updateCompany = () => this.prisma.company.update({
      where: { id: companyId },
      data: { logoUrl },
      select: { id: true, name: true, logoUrl: true, updatedAt: true },
    });
    let updatedCompany: Awaited<ReturnType<typeof updateCompany>>;
    try {
      updatedCompany = await updateCompany();
    } catch (error) {
      await this.fileStorage.deleteFile(logoUrl);
      throw error;
    }
    await this.fileStorage.deleteFile(company.logoUrl);
    return updatedCompany;
  }

  async register(createCompanyDto: CreateCompanyDto) {
    const slug = normalizeSlug(createCompanyDto.slug);

    await this.reservedSlugService.ensureAvailable(slug);

    const existingCompany = await this.prisma.company.findUnique({
      where: {
        slug,
      },
    });

    if (existingCompany) {
      throw new ConflictException('Company slug is already in use');
    }

    const protectedMatches = await this.protectedTermService.findMatches(slug);

    const screeningStatus =
      protectedMatches.length > 0
        ? ScreeningStatus.FLAGGED
        : ScreeningStatus.CLEAR;

    const passwordHash = await bcrypt.hash(createCompanyDto.ownerPassword, 12);

    const result = await this.prisma.$transaction(async (tx) => {
      const companyEmail = createCompanyDto.email.trim().toLowerCase();
      const ownerEmail = createCompanyDto.ownerEmail.trim().toLowerCase();

      const company = await tx.company.create({
        data: {
          name: createCompanyDto.name,
          slug,
          email: companyEmail,
          phone: createCompanyDto.contact,
          website: createCompanyDto.website,
          status: CompanyStatus.PENDING,
          screeningStatus,
        },
      });

      const companyUser = await tx.companyUser.create({
        data: {
          companyId: company.id,
          name: createCompanyDto.ownerName,
          email: ownerEmail,
          passwordHash,
          role: 'OWNER',
        },
      });

      if (protectedMatches.length > 0) {
        await tx.slugScreening.createMany({
          data: protectedMatches.map((match) => ({
            companyId: company.id,
            requestedSlug: slug,
            matchedTermId: match.termId,
            matchedText: match.term,
            matchType: match.matchType,
            severity: match.severity,
            source: match.source,
          })),
        });
      }

      return {
        company,
        companyUser,
      };
    });

    await this.emailService.sendCompanyLifecycleEmail({
      email: result.companyUser.email,
      name: result.companyUser.name,
      companyName: result.company.name,
      status: 'received',
    });

    return {
      message: 'Company registration submitted successfully',
      company: {
        id: result.company.id,
        name: result.company.name,
        slug: result.company.slug,
        email: result.company.email,
        status: result.company.status,
        screeningStatus: result.company.screeningStatus,
        createdAt: result.company.createdAt,
      },
      owner: {
        id: result.companyUser.id,
        name: result.companyUser.name,
        email: result.companyUser.email,
        role: result.companyUser.role,
      },
    };
  }
}
