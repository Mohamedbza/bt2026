import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { env } from '../config/env';

@Injectable()
export class MailerService {
  private readonly log = new Logger('Mailer');
  private transport?: nodemailer.Transporter;
  /** Tests read sent mail from here. */
  readonly sent: { to: string; subject: string; text: string }[] = [];

  async send(to: string, subject: string, text: string) {
    const e = env();
    if (e.NODE_ENV === 'test') {
      this.sent.push({ to, subject, text });
      return;
    }
    if (!e.SMTP_HOST) {
      this.log.warn(`SMTP not configured; mail "${subject}" not sent`);
      return;
    }
    this.transport ??= nodemailer.createTransport({
      host: e.SMTP_HOST,
      port: e.SMTP_PORT ?? 465,
      secure: (e.SMTP_PORT ?? 465) === 465,
      auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
    });
    await this.transport.sendMail({ from: e.MAIL_FROM, to, subject, text });
  }
}
