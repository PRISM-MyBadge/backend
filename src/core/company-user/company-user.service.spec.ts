import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';
import { CompanyUserService } from './company-user.service.js';
import { vi } from 'vitest';

describe('CompanyUserService email notifications', () => {
  const prisma = {
    companyUser: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    company: {
      findUnique: vi.fn(),
    },
  };
  const emailService = {
    sendCompanyActivityEmail: vi.fn().mockResolvedValue(true),
  };
  const service = new CompanyUserService(
    prisma as unknown as PrismaService,
    {} as ConfigService,
    emailService as unknown as EmailService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    emailService.sendCompanyActivityEmail.mockResolvedValue(true);
  });

  it('notifies the changed member and other active company owners', async () => {
    prisma.companyUser.findFirst.mockResolvedValue({
      id: 'member-id',
      role: 'ADMIN',
    });
    prisma.companyUser.update.mockResolvedValue({
      id: 'member-id',
      name: 'Updated Member',
      email: 'member@example.com',
    });
    prisma.company.findUnique.mockResolvedValue({
      name: 'North Company',
      users: [{ name: 'Company Owner', email: 'owner@example.com' }],
    });

    await service.update('company-id', 'member-id', {
      name: 'Updated Member',
    });

    expect(emailService.sendCompanyActivityEmail).toHaveBeenCalledTimes(2);
    expect(emailService.sendCompanyActivityEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'member@example.com',
        activity: 'user-updated',
      }),
    );
    expect(emailService.sendCompanyActivityEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'owner@example.com',
        activity: 'user-updated',
      }),
    );
  });
});
