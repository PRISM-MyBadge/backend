import { Injectable } from '@nestjs/common';

import {
  ProtectedTermType,
  ScreeningMatchType,
  ScreeningSeverity,
} from '../../../generated/prisma/client.js';

import { PrismaService } from '../../../prisma/prisma.service.js';

export interface ProtectedTermMatch {
  termId: string;
  term: string;
  type: ProtectedTermType;
  matchType: ScreeningMatchType;
  severity: ScreeningSeverity;
  source: string | null;
}

@Injectable()
export class ProtectedTermService {
  constructor(private readonly prisma: PrismaService) {}

  async findMatches(value: string): Promise<ProtectedTermMatch[]> {
    const normalizedValue = value.trim().toLowerCase();

    const protectedTerms = await this.prisma.protectedTerm.findMany({
      where: {
        active: true,
      },
    });

    const matches: ProtectedTermMatch[] = [];

    for (const protectedTerm of protectedTerms) {
      const normalizedTerm = protectedTerm.term.trim().toLowerCase();

      if (!normalizedTerm) {
        continue;
      }

      let matchType: ScreeningMatchType | null = null;

      if (normalizedValue === normalizedTerm) {
        matchType = ScreeningMatchType.EXACT;
      } else if (normalizedValue.startsWith(`${normalizedTerm}-`)) {
        matchType = ScreeningMatchType.PREFIX;
      } else if (normalizedValue.endsWith(`-${normalizedTerm}`)) {
        matchType = ScreeningMatchType.SUFFIX;
      } else if (normalizedValue.includes(normalizedTerm)) {
        matchType = ScreeningMatchType.CONTAINS;
      }

      if (!matchType) {
        continue;
      }

      matches.push({
        termId: protectedTerm.id,
        term: protectedTerm.term,
        type: protectedTerm.type,
        matchType,
        severity: this.getSeverity(matchType),
        source: protectedTerm.source,
      });
    }

    return matches;
  }

  private getSeverity(matchType: ScreeningMatchType): ScreeningSeverity {
    switch (matchType) {
      case ScreeningMatchType.EXACT:
        return ScreeningSeverity.HIGH;

      case ScreeningMatchType.PREFIX:
      case ScreeningMatchType.SUFFIX:
        return ScreeningSeverity.MEDIUM;

      case ScreeningMatchType.CONTAINS:
        return ScreeningSeverity.LOW;
    }
  }
}
