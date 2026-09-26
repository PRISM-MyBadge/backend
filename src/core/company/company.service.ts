import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import type { CreateCompanyDto } from './dto/create-company.dto.js';
import { ProtectedTermService } from './services/protected-term.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';
import { normalizeSlug } from './utils/slug.util.js';

import * as bcrypt from 'bcrypt';

import {
  CompanyStatus,
  ScreeningStatus,
} from '../../generated/prisma/client.js';

@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservedSlugService: ReservedSlugService,
    private readonly protectedTermService: ProtectedTermService,
  ) {}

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
