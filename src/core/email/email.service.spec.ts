import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { MAIL_TRANSPORT } from './email.constants.js';
import { EmailService } from './email.service.js';

describe('EmailService', () => {
  const transporter = {
    sendMail: vi.fn(),
    verify: vi.fn(),
  };
  const configService = {
    getOrThrow: vi.fn((key: string) =>
      key === 'MAIL_FROM_NAME' ? 'PRISM Security' : 'security@example.com',
    ),
  };
  let service: EmailService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        EmailService,
        { provide: MAIL_TRANSPORT, useValue: transporter },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();
    service = module.get(EmailService);
  });

  it('sends branded HTML and plain-text reset email', async () => {
    transporter.sendMail.mockResolvedValue({ messageId: 'message-id' });

    await service.sendPasswordResetEmail({
      email: 'person@example.com',
      name: '<Alice & Bob>',
      resetUrl: 'https://prism.example/company/reset-password?token=secret',
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'person@example.com',
        subject: 'Reset your PRISM password',
        text: expect.stringContaining(
          'https://prism.example/company/reset-password?token=secret',
        ),
        html: expect.stringContaining('&lt;Alice &amp; Bob&gt;'),
      }),
    );
  });

  it('does not expose SMTP failure details to callers', async () => {
    transporter.sendMail.mockRejectedValue(
      Object.assign(new Error('secret SMTP response'), { code: 'EAUTH' }),
    );

    await expect(
      service.sendPasswordResetEmail({
        email: 'person@example.com',
        name: 'Person',
        resetUrl: 'https://prism.example/company/reset-password?token=secret',
      }),
    ).rejects.toThrow('Password reset email delivery failed');
  });

  it('provides an SMTP connectivity check', async () => {
    transporter.verify.mockResolvedValue(true);

    await expect(service.verifyConnection()).resolves.toBeUndefined();
    expect(transporter.verify).toHaveBeenCalledOnce();
  });
});
