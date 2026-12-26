import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../email/email.service.js';
import { createHash } from 'node:crypto';
import { vi } from 'vitest';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    companyUser: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    platformUser: { findUnique: ReturnType<typeof vi.fn> };
    passwordResetToken: { updateMany: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let emailService: {
    sendPasswordResetEmail: ReturnType<typeof vi.fn>;
    sendPasswordChangedEmail: ReturnType<typeof vi.fn>;
    sendCompanyActivityEmail: ReturnType<typeof vi.fn>;
  };
  let tokenCreate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    tokenCreate = vi.fn().mockResolvedValue({});
    const tx = {
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: tokenCreate,
      },
    };
    prisma = {
      companyUser: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      platformUser: { findUnique: vi.fn() },
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (operation: unknown) => {
        if (typeof operation === 'function') {
          return operation(tx);
        }
        return Promise.all(operation as Promise<unknown>[]);
      }),
    };
    emailService = {
      sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
      sendPasswordChangedEmail: vi.fn().mockResolvedValue(true),
      sendCompanyActivityEmail: vi.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: {} },
        {
          provide: ConfigService,
          useValue: { getOrThrow: vi.fn().mockReturnValue('https://prism.example') },
        },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('does not reveal whether a company account exists', async () => {
    prisma.companyUser.findUnique.mockResolvedValue(null);
    const result = await service.forgotCompanyPassword('missing@example.com');

    expect(result.message).toContain('This response does not confirm email delivery');
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('sends the reset token only in the reset URL and stores only its hash', async () => {
    prisma.companyUser.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'owner@example.com',
      name: 'Company Owner',
    });

    await service.forgotCompanyPassword(' OWNER@example.com ');

    const createCall = tokenCreate.mock.calls[0]?.[0] as {
      data: { tokenHash: string; companyUserId: string; expiresAt: Date };
    };
    const emailCall = emailService.sendPasswordResetEmail.mock.calls[0]?.[0] as {
      email: string;
      resetUrl: string;
    };
    const token = new URL(emailCall.resetUrl).searchParams.get('token');

    expect(emailCall.email).toBe('owner@example.com');
    expect(emailCall.resetUrl).toContain('/company/reset-password?token=');
    expect(token).toBeTruthy();
    expect(createCall.data.tokenHash).toBe(
      createHash('sha256').update(token!).digest('hex'),
    );
    expect(createCall.data.tokenHash).not.toBe(token);
    expect(createCall.data.companyUserId).toBe('user-id');
    expect(createCall.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('revokes an undispatched reset token when email delivery fails', async () => {
    prisma.companyUser.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'owner@example.com',
      name: 'Company Owner',
    });
    emailService.sendPasswordResetEmail.mockRejectedValue(
      new Error('SMTP unavailable'),
    );

    const result = await service.forgotCompanyPassword('owner@example.com');

    expect(result.message).toContain('This response does not confirm email delivery');
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tokenHash: expect.any(String),
          revokedAt: null,
        }),
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    );
  });

  it('sends a reset link only to a member of the requesting company', async () => {
    prisma.companyUser.findFirst.mockResolvedValue({
      id: 'member-id',
      email: 'member@example.com',
      name: 'Company Member',
      company: { name: 'North Company' },
    });
    prisma.companyUser.findMany.mockResolvedValue([
      { email: 'owner@example.com', name: 'Company Owner' },
    ]);

    await service.sendCompanyUserPasswordReset(
      'company-id',
      'member-id',
      'owner-id',
    );

    expect(prisma.companyUser.findFirst).toHaveBeenCalledWith({
      where: { id: 'member-id', companyId: 'company-id' },
      select: {
        id: true,
        email: true,
        name: true,
        company: { select: { name: true } },
      },
    });
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'member@example.com' }),
    );
    expect(emailService.sendCompanyActivityEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        activity: 'user-password-reset',
        email: 'owner@example.com',
      }),
    );
  });

  it('does not reset the requesting owner through the member reset endpoint', async () => {
    await expect(
      service.sendCompanyUserPasswordReset(
        'company-id',
        'owner-id',
        'owner-id',
      ),
    ).rejects.toThrow('Use the forgot-password flow');
    expect(prisma.companyUser.findFirst).not.toHaveBeenCalled();
  });

  it('reports failed member reset delivery instead of claiming success', async () => {
    prisma.companyUser.findFirst.mockResolvedValue({
      id: 'member-id',
      email: 'member@example.com',
      name: 'Company Member',
    });
    emailService.sendPasswordResetEmail.mockRejectedValue(
      new Error('SMTP unavailable'),
    );

    await expect(
      service.sendCompanyUserPasswordReset(
        'company-id',
        'member-id',
        'owner-id',
      ),
    ).rejects.toThrow('Password reset email could not be delivered');
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalled();
  });
});
