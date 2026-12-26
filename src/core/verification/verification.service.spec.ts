import { VerificationResult } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { VerificationService } from './verification.service.js';
import { vi } from 'vitest';

describe('VerificationService', () => {
  const prisma = {
    idCard: { findUnique: vi.fn() },
    verificationLog: { create: vi.fn().mockResolvedValue({}) },
  };
  const service = new VerificationService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.verificationLog.create.mockResolvedValue({});
  });

  it('reports suspended companies without changing the active card', async () => {
    prisma.idCard.findUnique.mockResolvedValue({
      id: 'card-id',
      companyId: 'company-id',
      employeeId: 'employee-id',
      status: 'ACTIVE',
      issueDate: new Date(),
      company: { name: 'North Company', logoUrl: null, status: 'SUSPENDED' },
      employee: {
        employeeId: 'EMP-1',
        fullName: 'Employee One',
        photoUrl: null,
        department: 'Operations',
        designation: 'Specialist',
        joiningDate: new Date(),
        status: 'ACTIVE',
      },
    });

    const response = await service.verify('token', undefined, undefined);

    expect(response).toEqual({
      result: VerificationResult.COMPANY_SUSPENDED,
      company: { name: 'North Company', logoUrl: null },
    });
    expect(prisma.verificationLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'company-id',
        employeeId: 'employee-id',
        idCardId: 'card-id',
        result: VerificationResult.COMPANY_SUSPENDED,
      }),
    });
  });
});
