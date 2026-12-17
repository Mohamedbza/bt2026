import { Controller, Get, Headers, Logger, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../common/auth.decorators';
import { env } from '../config/env';
import { JobsService } from '../jobs/jobs.service';
import { OutboxService } from '../outbox/outbox.service';

/** Endpoints for Vercel Cron (vercel.json). Vercel calls them with "Authorization: Bearer $CRON_SECRET". */
@Controller('cron')
export class CronController {
  private readonly log = new Logger('Cron');
  constructor(
    private readonly outbox: OutboxService,
    private readonly jobs: JobsService,
  ) {}

  private check(auth?: string) {
    const secret = env().CRON_SECRET;
    const given = Buffer.from(auth ?? '');
    const want = Buffer.from(`Bearer ${secret ?? ''}`);
    if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Cron only' });
    }
  }

  /** Deliver queued notifications/emails (retries included). */
  @Public() @Get('outbox')
  async drain(@Headers('authorization') auth?: string) {
    this.check(auth);
    return { delivered: await this.outbox.drain(400), dead: (await this.outbox.deadLetters()).length };
  }

  /** Daily housekeeping: expiry reminders, old rate-limit rows. */
  @Public() @Get('daily')
  async daily(@Headers('authorization') auth?: string) {
    this.check(auth);
    const reminders = await this.jobs.expiryReminders();
    const purged = await this.jobs.purge();
    const delivered = await this.outbox.drain(400);
    this.log.log(`daily: ${reminders} reminders, ${delivered} delivered, purge ${JSON.stringify(purged)}`);
    return { reminders, delivered, purged };
  }
}
