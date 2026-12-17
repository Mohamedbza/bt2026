import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Uniform JSON errors: { code, message, ...extra }. Never leaks internals. */
@Catch()
export class ErrorsFilter implements ExceptionFilter {
  private readonly log = new Logger('Errors');

  catch(err: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();

    if (err instanceof HttpException) {
      const status = err.getStatus();
      const body = err.getResponse();
      const obj = typeof body === 'string' ? { message: body } : (body as Record<string, unknown>);
      return res.status(status).json({ code: obj.code ?? httpCode(status), message: obj.message ?? err.message, ...pick(obj) });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        const target = String(err.meta?.target ?? '');
        if (target.includes('phone')) return res.status(409).json({ code: 'PHONE_TAKEN', message: 'Phone already registered', issues: [{ path: ['phone'], message: 'Phone already registered' }] });
        if (target.includes('email')) return res.status(409).json({ code: 'EMAIL_TAKEN', message: 'Email already registered', issues: [{ path: ['email'], message: 'Email already registered' }] });
        return res.status(409).json({ code: 'CONFLICT', message: 'Already exists', target: err.meta?.target });
      }
      if (err.code === 'P2025') return res.status(404).json({ code: 'NOT_FOUND', message: 'Not found' });
      if (err.code === 'P2003') return res.status(409).json({ code: 'REFERENCE_ERROR', message: 'Related record missing or in use' });
    }
    // body-parser errors (too large, bad encoding) carry their own 4xx status.
    const st = (err as { status?: number; statusCode?: number })?.status ?? (err as { statusCode?: number })?.statusCode;
    if (typeof st === 'number' && st >= 400 && st < 500) {
      return res.status(st).json({ code: st === 413 ? 'PAYLOAD_TOO_LARGE' : httpCode(st), message: st === 413 ? 'Request too large' : 'Bad request' });
    }
    this.log.error(err instanceof Error ? err.stack : String(err));
    return res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong' });
  }
}

const httpCode = (s: number) =>
  ({ 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 429: 'RATE_LIMITED' })[s] ?? 'ERROR';

const pick = (o: Record<string, unknown>) => {
  const { code: _c, message: _m, statusCode: _s, error: _e, ...rest } = o;
  return rest;
};
