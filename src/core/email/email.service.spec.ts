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

  it('sends the company status lifecycle email with an escaped review note', async () => {
    transporter.sendMail.mockResolvedValue({ messageId: 'message-id' });

    await service.sendCompanyLifecycleEmail({
      email: 'owner@example.com',
      name: 'Company Owner',
      companyName: 'North & South <Group>',
      status: 'suspended',
      note: '<Please contact support>',
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        subject: 'Your PRISM company workspace has been suspended',
        text: expect.stringContaining('North & South <Group>'),
        html: expect.stringContaining('North &amp; South &lt;Group&gt;'),
      }),
    );
    expect(transporter.sendMail.mock.calls.at(-1)?.[0].html).toContain(
      '&lt;Please contact support&gt;',
    );
  });

  it('sends escaped company activity notifications', async () => {
    transporter.sendMail.mockResolvedValue({ messageId: 'message-id' });

    await expect(
      service.sendCompanyActivityEmail({
        email: 'owner@example.com',
        name: 'Company Owner',
        companyName: 'North & South <Group>',
        activity: 'id-card-issued',
        details: '<Employee details>',
      }),
    ).resolves.toBe(true);

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        subject: 'An employee ID card was issued in PRISM',
        html: expect.stringContaining('&lt;Employee details&gt;'),
      }),
    );
  });

  it('uses a restoration-specific lifecycle email', async () => {
    transporter.sendMail.mockResolvedValue({ messageId: 'message-id' });

    await service.sendCompanyLifecycleEmail({
      email: 'owner@example.com',
      name: 'Company Owner',
      companyName: 'North Company',
      status: 'restored',
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Your PRISM company workspace has been restored',
        text: expect.stringContaining('has been restored'),
      }),
    );
  });

  it('sends password change notices without including password values', async () => {
    transporter.sendMail.mockResolvedValue({ messageId: 'message-id' });

    await service.sendPasswordChangedEmail({
      email: 'person@example.com',
      name: 'Person',
      accountType: 'company',
    });

    const message = transporter.sendMail.mock.calls.at(-1)?.[0];
    expect(message.subject).toBe('Your PRISM password was changed');
    expect(message.text).not.toContain('currentPassword');
    expect(message.text).not.toContain('newPassword');
  });

  it('provides an SMTP connectivity check', async () => {
    transporter.verify.mockResolvedValue(true);

    await expect(service.verifyConnection()).resolves.toBeUndefined();
    expect(transporter.verify).toHaveBeenCalledOnce();
  });
});
