import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { from, Observable } from 'rxjs';
import { concatMap } from 'rxjs/operators';
import { env } from '../config/env';
import { OutboxService } from './outbox.service';

/**
 * Serverless only: a function may be frozen as soon as it answers, so queued notifications and
 * emails (e.g. a password-reset code) are delivered before the response of each write request.
 * Bounded, and errors never fail the request; Vercel Cron picks up anything left over.
 */
@Injectable()
export class OutboxInterceptor implements NestInterceptor {
  private readonly log = new Logger('OutboxInline');
  constructor(private readonly outbox: OutboxService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const method = ctx.switchToHttp().getRequest()?.method;
    if (!env().SERVERLESS || method === 'GET' || method === 'HEAD') return next.handle();
    return next.handle().pipe(
      concatMap((body) =>
        from(
          this.outbox
            .drain(25)
            .catch((e) => this.log.warn(`inline drain failed: ${String(e)}`))
            .then(() => body),
        ),
      ),
    );
  }
}
