import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Transporter } from 'nodemailer';
import { MAIL_TRANSPORT } from './email.constants.js';

export interface PasswordResetEmail {
  email: string;
  name: string;
  resetUrl: string;
}

export type CompanyEmailStatus =
  | 'received'
  | 'active'
  | 'restored'
  | 'rejected'
  | 'suspended';
export type CompanyActivity =
  | 'company-profile-updated'
  | 'user-created'
  | 'user-updated'
  | 'user-activated'
  | 'user-deactivated'
  | 'user-password-reset'
  | 'user-password-changed'
  | 'id-card-issued'
  | 'id-card-revoked'
  | 'id-card-reissued'
  | 'id-card-reactivated';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transporter: Transporter,
    private readonly configService: ConfigService,
  ) {}

  async sendPasswordResetEmail(message: PasswordResetEmail): Promise<void> {
    const sent = await this.sendMail(
      message.email,
      'Reset your PRISM password',
      [
        `Hello ${message.name},`,
        '',
        'We received a request to reset your PRISM password.',
        'Use the link below within 30 minutes to choose a new password:',
        message.resetUrl,
        '',
        'If you did not request this change, you can ignore this email.',
        'For your security, this link can only be used once.',
      ].join('\n'),
      this.passwordResetTemplate(
        this.escapeHtml(message.name),
        this.escapeHtml(message.resetUrl),
      ),
      'password-reset',
    );

    if (!sent) {
      throw new Error('Password reset email delivery failed');
    }
  }

  async sendCompanyLifecycleEmail(message: {
    email: string;
    name: string;
    companyName: string;
    status: CompanyEmailStatus;
    note?: string | null;
  }): Promise<boolean> {
    const content = this.lifecycleContent(message.status);
    const escapedName = this.escapeHtml(message.name);
    const escapedCompanyName = this.escapeHtml(message.companyName);
    const escapedNote = message.note ? this.escapeHtml(message.note) : undefined;
    const noteText = message.note ? `\n\nReview note: ${message.note}` : '';

    return this.sendMail(
      message.email,
      content.subject,
      `Hello ${message.name},\n\n${content.text(message.companyName)}${noteText}`,
      this.lifecycleTemplate(
        escapedName,
        escapedCompanyName,
        message.status,
        escapedNote,
      ),
      `company-${message.status}`,
    );
  }

  async sendCompanyActivityEmail(message: {
    email: string;
    name: string;
    companyName: string;
    activity: CompanyActivity;
    details?: string;
  }): Promise<boolean> {
    const content = this.activityContent(message.activity, message.details);
    return this.sendMail(
      message.email,
      content.subject,
      `Hello ${message.name},\n\n${content.text(message.companyName)}`,
      this.activityTemplate(
        this.escapeHtml(message.name),
        this.escapeHtml(message.companyName),
        content.title,
        content.description,
        message.details ? this.escapeHtml(message.details) : undefined,
      ),
      `company-activity-${message.activity}`,
    );
  }

  async sendPasswordChangedEmail(message: {
    email: string;
    name: string;
    accountType: 'company' | 'platform';
  }): Promise<boolean> {
    const accountLabel =
      message.accountType === 'company' ? 'company' : 'platform administrator';
    return this.sendMail(
      message.email,
      'Your PRISM password was changed',
      `Hello ${message.name},\n\nThe password for your PRISM ${accountLabel} account was changed. If you did not make this change, contact your administrator immediately.`,
      this.activityTemplate(
        this.escapeHtml(message.name),
        accountLabel,
        'Password changed',
        `The password for your PRISM ${accountLabel} account was changed. If you did not make this change, contact your administrator immediately.`,
        undefined,
        'Account type',
      ),
      'password-changed',
    );
  }

  async verifyConnection(): Promise<void> {
    await this.transporter.verify();
  }

  private activityContent(
    activity: CompanyActivity,
    details?: string,
  ): {
    subject: string;
    title: string;
    description: string;
    text: (companyName: string) => string;
  } {
    const messages: Record<
      CompanyActivity,
      { subject: string; title: string; description: string }
    > = {
      'company-profile-updated': {
        subject: 'PRISM company details updated',
        title: 'Company details updated',
        description:
          'The organization profile was updated by an authorized PRISM account.',
      },
      'user-created': {
        subject: 'A company account was created in PRISM',
        title: 'Company account created',
        description:
          'A new administrator account was created for your organization.',
      },
      'user-updated': {
        subject: 'Your PRISM company account was updated',
        title: 'Account details updated',
        description:
          'Your PRISM company account details were updated by an authorized company owner.',
      },
      'user-activated': {
        subject: 'Your PRISM company account is active',
        title: 'Account activated',
        description:
          'Your PRISM company account has been activated. You can now sign in.',
      },
      'user-deactivated': {
        subject: 'Your PRISM company account was deactivated',
        title: 'Account deactivated',
        description:
          'Your PRISM company account was deactivated. Contact your company owner if you believe this was a mistake.',
      },
      'user-password-reset': {
        subject: 'A company member password reset was requested',
        title: 'Password reset requested',
        description:
          'A company owner requested password reset instructions for a company member.',
      },
      'user-password-changed': {
        subject: 'A company member password was changed',
        title: 'Member password changed',
        description:
          'The password for a company member account was changed. No password information is included in this notification.',
      },
      'id-card-issued': {
        subject: 'An employee ID card was issued in PRISM',
        title: 'ID card issued',
        description: 'A new employee identity card was issued.',
      },
      'id-card-revoked': {
        subject: 'An employee ID card was revoked in PRISM',
        title: 'ID card revoked',
        description: 'An employee identity card was revoked.',
      },
      'id-card-reissued': {
        subject: 'An employee ID card was reissued in PRISM',
        title: 'ID card reissued',
        description: 'A replacement employee identity card was issued.',
      },
      'id-card-reactivated': {
        subject: 'An employee ID card was reactivated in PRISM',
        title: 'ID card reactivated',
        description: 'An employee identity card was reactivated.',
      },
    };
    const content = messages[activity];
    return {
      ...content,
      text: (companyName) =>
        `${content.description} Organization: ${companyName}.${details ? ` Details: ${details}` : ''}`,
    };
  }

  private activityTemplate(
    name: string,
    companyName: string,
    title: string,
    description: string,
    details?: string,
    contextLabel = 'Organization',
  ): string {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${this.escapeHtml(title)} | PRISM</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f6f4;font-family:Arial,Helvetica,sans-serif;color:#17211f;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f4;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5e1;border-radius:10px;overflow:hidden;">
          <tr><td style="padding:22px 28px;background:#18332b;color:#ffffff;">
            <div style="font-size:12px;font-weight:700;letter-spacing:3px;">PRISM</div>
            <div style="margin-top:7px;color:#c4d8cf;font-size:12px;">Employee identity verification</div>
          </td></tr>
          <tr><td style="padding:32px 28px 30px;">
            <p style="margin:0 0 12px;color:#196b50;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;">Account activity</p>
            <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;font-weight:700;">${this.escapeHtml(title)}</h1>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.65;">Hello ${name},</p>
            <p style="margin:0 0 12px;color:#53615b;font-size:14px;line-height:1.7;">${this.escapeHtml(description)}</p>
            <p style="margin:0;color:#53615b;font-size:14px;line-height:1.7;"><strong>${this.escapeHtml(contextLabel)}:</strong> ${this.escapeHtml(companyName)}</p>
            ${details ? `<p style="margin:12px 0 0;color:#53615b;font-size:14px;line-height:1.7;"><strong>Details:</strong> ${details}</p>` : ''}
          </td></tr>
          <tr><td style="padding:16px 28px;background:#f8faf9;border-top:1px solid #e7ece9;color:#7b8580;font-size:11px;line-height:1.5;">This is an automated account update from PRISM. Please do not reply to this email.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  }

  private async sendMail(
    email: string,
    subject: string,
    text: string,
    html: string,
    event: string,
  ): Promise<boolean> {
    const fromName = this.configService.getOrThrow<string>('MAIL_FROM_NAME');
    const fromEmail = this.configService.getOrThrow<string>('MAIL_FROM_EMAIL');

    try {
      await this.transporter.sendMail({
        from: {
          name: this.escapeHeader(fromName),
          address: fromEmail,
        },
        to: email,
        subject,
        text,
        html,
      });
      return true;
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String(error.code).replace(/[^A-Z0-9_-]/gi, '').slice(0, 40)
          : 'unknown';
      this.logger.error(
        `${event} email delivery failed (SMTP code: ${code}).`,
      );
      return false;
    }
  }

  private lifecycleContent(status: CompanyEmailStatus): {
    subject: string;
    title: string;
    description: string;
    text: (companyName: string) => string;
  } {
    switch (status) {
      case 'received':
        return {
          subject: 'We received your PRISM company registration',
          title: 'Registration received',
          description:
            'Your organization details have been submitted for review. We will email you again when the review is complete.',
          text: (companyName) =>
            `We received the registration for ${companyName}. Our team will review the information and contact you when the review is complete.`,
        };
      case 'active':
        return {
          subject: 'Your PRISM company workspace is active',
          title: 'Your workspace is active',
          description:
            'Your organization has been approved. You can now sign in to PRISM and start managing employee identity cards.',
          text: (companyName) =>
            `${companyName} has been approved. You can now sign in to PRISM and start managing employee identity cards.`,
        };
      case 'restored':
        return {
          subject: 'Your PRISM company workspace has been restored',
          title: 'Your workspace is restored',
          description:
            'Your organization workspace has been restored and access is available again.',
          text: (companyName) =>
            `Access to the ${companyName} workspace has been restored. You can sign in to PRISM and continue managing employee identity cards.`,
        };
      case 'rejected':
        return {
          subject: 'Update about your PRISM company registration',
          title: 'Registration review update',
          description:
            'We could not approve the company registration at this time. Review the note below or contact the PRISM team for assistance.',
          text: (companyName) =>
            `We could not approve the registration for ${companyName} at this time. Please review the note below or contact the PRISM team for assistance.`,
        };
      case 'suspended':
        return {
          subject: 'Your PRISM company workspace has been suspended',
          title: 'Workspace suspended',
          description:
            'Access to your organization workspace has been suspended. Contact the PRISM team if you need assistance.',
          text: (companyName) =>
            `Access to the ${companyName} workspace has been suspended. Please contact the PRISM team if you need assistance.`,
        };
    }
  }

  private lifecycleTemplate(
    name: string,
    companyName: string,
    status: CompanyEmailStatus,
    note?: string,
  ): string {
    const content = this.lifecycleContent(status);
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${this.escapeHtml(content.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f6f4;font-family:Arial,Helvetica,sans-serif;color:#17211f;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f4;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5e1;border-radius:10px;overflow:hidden;">
          <tr><td style="padding:22px 28px;background:#18332b;color:#ffffff;">
            <div style="font-size:12px;font-weight:700;letter-spacing:3px;">PRISM</div>
            <div style="margin-top:7px;color:#c4d8cf;font-size:12px;">Employee identity verification</div>
          </td></tr>
          <tr><td style="padding:32px 28px 30px;">
            <p style="margin:0 0 12px;color:#196b50;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;">Company account update</p>
            <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;font-weight:700;">${this.escapeHtml(content.title)}</h1>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.65;">Hello ${name},</p>
            <p style="margin:0 0 12px;color:#53615b;font-size:14px;line-height:1.7;">${this.escapeHtml(content.description)}</p>
            <p style="margin:0;color:#53615b;font-size:14px;line-height:1.7;"><strong>Organization:</strong> ${companyName}</p>
            ${note ? `<div style="margin-top:20px;padding:14px 16px;border-left:3px solid #196b50;background:#f3f6f4;color:#53615b;font-size:13px;line-height:1.65;"><strong style="color:#17211f;">Review note</strong><br>${note}</div>` : ''}
          </td></tr>
          <tr><td style="padding:16px 28px;background:#f8faf9;border-top:1px solid #e7ece9;color:#7b8580;font-size:11px;line-height:1.5;">This is an automated account update from PRISM. Please do not reply to this email.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  }

  private passwordResetTemplate(name: string, resetUrl: string): string {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>Reset your PRISM password</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f6f4;font-family:Arial,Helvetica,sans-serif;color:#17211f;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f4;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5e1;border-radius:10px;overflow:hidden;">
          <tr><td style="padding:22px 28px;background:#18332b;color:#ffffff;">
            <div style="font-size:12px;font-weight:700;letter-spacing:3px;">PRISM</div>
            <div style="margin-top:7px;color:#c4d8cf;font-size:12px;">Employee identity verification</div>
          </td></tr>
          <tr><td style="padding:32px 28px 20px;">
            <p style="margin:0 0 12px;color:#196b50;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;">Password reset</p>
            <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;font-weight:700;">Choose a new password</h1>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.65;">Hello ${name},</p>
            <p style="margin:0 0 24px;color:#53615b;font-size:14px;line-height:1.7;">We received a request to reset the password for your PRISM account. Use the button below within 30 minutes to choose a new password.</p>
            <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#196b50" style="border-radius:6px;">
              <a href="${resetUrl}" style="display:inline-block;padding:13px 20px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;">Reset password</a>
            </td></tr></table>
            <p style="margin:24px 0 8px;color:#68736f;font-size:12px;line-height:1.6;">If the button does not work, copy and paste this link into your browser:</p>
            <p style="margin:0;overflow-wrap:anywhere;color:#196b50;font-size:12px;line-height:1.6;">${resetUrl}</p>
            <div style="height:1px;margin:24px 0;background:#e7ece9;"></div>
            <p style="margin:0 0 8px;color:#53615b;font-size:12px;line-height:1.6;"><strong>Didn’t request a password reset?</strong> You can safely ignore this email. Your password will not change.</p>
            <p style="margin:0;color:#68736f;font-size:12px;line-height:1.6;">This link expires in 30 minutes and can only be used once.</p>
          </td></tr>
          <tr><td style="padding:16px 28px;background:#f8faf9;border-top:1px solid #e7ece9;color:#7b8580;font-size:11px;line-height:1.5;">This is an automated security message from PRISM. Please do not reply to this email.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private escapeHeader(value: string): string {
    return value.replace(/[\r\n"]/g, '');
  }
}
