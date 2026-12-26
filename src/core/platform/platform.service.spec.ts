import { CompanyStatus, ScreeningStatus } from '../../generated/prisma/client.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PlatformService } from './platform.service.js';
import { vi } from 'vitest';

describe('PlatformService company notifications', () => {
  const owner = { name: 'Company Owner', email: 'owner@example.com' };
  const emailService = {
    sendCompanyLifecycleEmail: vi.fn().mockResolvedValue(true),
  };
  const prisma = {
    company: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  const service = new PlatformService(
    prisma as unknown as PrismaService,
    emailService as unknown as EmailService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    emailService.sendCompanyLifecycleEmail.mockResolvedValue(true);
  });

  it('emails the company owner after approval', async () => {
    prisma.company.findUnique.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.PENDING,
      screeningStatus: ScreeningStatus.PENDING,
      users: [owner],
    });
    prisma.company.update.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.ACTIVE,
    });

    await service.reviewCompany('company-id', 'platform-id', {
      status: CompanyStatus.ACTIVE,
    });

    expect(emailService.sendCompanyLifecycleEmail).toHaveBeenCalledWith({
      ...owner,
      companyName: 'North Company',
      status: 'active',
      note: undefined,
    });
  });

  it('emails the company owner when a workspace is suspended', async () => {
    prisma.company.findUnique.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.ACTIVE,
      users: [owner],
    });
    prisma.company.update.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.SUSPENDED,
    });

    await service.suspendCompany('company-id', 'platform-id', 'Policy review');

    expect(emailService.sendCompanyLifecycleEmail).toHaveBeenCalledWith({
      ...owner,
      companyName: 'North Company',
      status: 'suspended',
      note: 'Policy review',
    });
  });

  it('restores a suspended company and notifies its owner', async () => {
    prisma.company.findUnique.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.SUSPENDED,
      users: [owner],
    });
    prisma.company.update.mockResolvedValue({
      id: 'company-id',
      name: 'North Company',
      status: CompanyStatus.ACTIVE,
    });

    await service.restoreCompany('company-id', 'platform-id');

    expect(prisma.company.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'company-id' },
        data: expect.objectContaining({ status: CompanyStatus.ACTIVE }),
      }),
    );
    expect(emailService.sendCompanyLifecycleEmail).toHaveBeenCalledWith({
      ...owner,
      companyName: 'North Company',
      status: 'restored',
      note: undefined,
    });
  });

  it('allows platform administrators to clear optional company contact details', async () => {
    prisma.company.findUnique.mockResolvedValue({
      id: 'company-id',
      users: [],
    });
    prisma.company.update.mockResolvedValue({
      id: 'company-id',
      email: null,
      phone: null,
      website: null,
    });

    await service.updateCompany('company-id', {
      email: null,
      phone: null,
      website: null,
    });

    expect(prisma.company.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { email: null, phone: null, website: null },
      }),
    );
  });
});
