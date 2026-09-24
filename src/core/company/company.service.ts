import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import type { CreateCompanyDto } from './dto/create-company.dto.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';
import { normalizeSlug } from './utils/slug.util.js';

@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservedSlugService: ReservedSlugService,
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

    return {
      message: 'Company registration is available',
      slug,
    };
  }
}
