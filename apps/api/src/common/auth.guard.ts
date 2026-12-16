import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { Access, ACCESS_KEY, AuthPrincipal } from './auth.decorators';

interface AccessPayload {
  sub: string;
  kind: 'user' | 'admin';
  role?: AuthPrincipal['role'];
}

/**
 * Global guard, DENY BY DEFAULT: every handler must declare @Public, @UserRoute or @AdminRoute.
 * Disabled users / inactive admins are rejected on every request (cheap PK lookup).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const access = this.reflector.getAllAndOverride<Access | undefined>(ACCESS_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!access) throw new ForbiddenException('Route has no access policy');
    if (access.kind === 'public') return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Authentication required' });

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token);
    } catch {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid or expired token' });
    }
    if (payload.kind !== access.kind) throw new ForbiddenException('Wrong account type');

    if (payload.kind === 'user') {
      const u = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { status: true } });
      if (!u || u.status !== 'ACTIVE') throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Account disabled' });
      req.principal = { kind: 'user', id: payload.sub } satisfies AuthPrincipal;
    } else {
      const a = await this.prisma.admin.findUnique({ where: { id: payload.sub }, select: { active: true, role: true } });
      if (!a || !a.active) throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Admin disabled' });
      if (access.kind === 'admin' && access.roles.length && !access.roles.includes(a.role)) {
        throw new ForbiddenException('Insufficient role');
      }
      req.principal = { kind: 'admin', id: payload.sub, role: a.role } satisfies AuthPrincipal;
    }
    return true;
  }
}
