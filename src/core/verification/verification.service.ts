import { Injectable } from '@nestjs/common';

import {
  EmployeeStatus,
  IdCardStatus,
  VerificationResult,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService) {}

  async verify(
    token: string,
    ipAddress: string | undefined,
    userAgent: string | undefined,
  ) {
    const card = await this.prisma.idCard.findUnique({
      where: {
        verificationToken: token,
      },
      include: {
        company: {
          select: {
            name: true,
            logoUrl: true,
            status: true,
          },
        },
        employee: {
          select: {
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
      await this.createVerificationLog({
        result: VerificationResult.INVALID_ID,
        ipAddress,
        userAgent,
      });

      return {
        result: VerificationResult.INVALID_ID,
      };
    }

    if (card.company.status === 'SUSPENDED') {
      await this.createVerificationLog({
        companyId: card.companyId,
        employeeId: card.employeeId,
        idCardId: card.id,
        result: VerificationResult.COMPANY_SUSPENDED,
        ipAddress,
        userAgent,
      });

      return {
        result: VerificationResult.COMPANY_SUSPENDED,
        company: {
          name: card.company.name,
          logoUrl: card.company.logoUrl,
        },
      };
    }

    if (card.status === IdCardStatus.REVOKED) {
      await this.createVerificationLog({
        companyId: card.companyId,
        employeeId: card.employeeId,
        idCardId: card.id,
        result: VerificationResult.INVALID_ID_CARD,
        ipAddress,
        userAgent,
      });

      return {
        result: VerificationResult.INVALID_ID_CARD,
        company: card.company,
      };
    }

    if (card.employee.status === EmployeeStatus.INACTIVE) {
      await this.createVerificationLog({
        companyId: card.companyId,
        employeeId: card.employeeId,
        idCardId: card.id,
        result: VerificationResult.EMPLOYEE_INACTIVE,
        ipAddress,
        userAgent,
      });

      return {
        result: VerificationResult.EMPLOYEE_INACTIVE,
        company: card.company,
        employee: {
          employeeId: card.employee.employeeId,
          fullName: card.employee.fullName,
          photoUrl: card.employee.photoUrl,
          department: card.employee.department,
          designation: card.employee.designation,
        },
        card: {
          issueDate: card.issueDate,
        },
      };
    }

    await this.createVerificationLog({
      companyId: card.companyId,
      employeeId: card.employeeId,
      idCardId: card.id,
      result: VerificationResult.VERIFIED,
      ipAddress,
      userAgent,
    });

    return {
      result: VerificationResult.VERIFIED,
      company: card.company,
      employee: {
        employeeId: card.employee.employeeId,
        fullName: card.employee.fullName,
        photoUrl: card.employee.photoUrl,
        department: card.employee.department,
        designation: card.employee.designation,
      },
      card: {
        issueDate: card.issueDate,
      },
    };
  }

  private async createVerificationLog(data: {
    companyId?: string;
    employeeId?: string;
    idCardId?: string;
    result: VerificationResult;
    ipAddress?: string;
    userAgent?: string;
  }) {
    await this.prisma.verificationLog.create({
      data: {
        companyId: data.companyId,
        employeeId: data.employeeId,
        idCardId: data.idCardId,
        result: data.result,
        ipAddress: data.ipAddress ?? null,
        userAgent: data.userAgent ?? null,
      },
    });
  }
}
