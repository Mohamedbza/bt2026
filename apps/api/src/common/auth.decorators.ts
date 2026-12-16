import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AdminRole } from '@prisma/client';

export const ACCESS_KEY = 'bt:access';
export type Access = { kind: 'public' } | { kind: 'user' } | { kind: 'admin'; roles: AdminRole[] };

/** No auth. */
export const Public = () => SetMetadata(ACCESS_KEY, { kind: 'public' } satisfies Access);
/** Logged-in member (mobile app). */
export const UserRoute = () => SetMetadata(ACCESS_KEY, { kind: 'user' } satisfies Access);
/** Admin dashboard. Empty roles = any active admin (incl. VIEWER) — use for reads only. */
export const AdminRoute = (...roles: AdminRole[]) => SetMetadata(ACCESS_KEY, { kind: 'admin', roles } satisfies Access);
/** Shorthand for write operations: SUPER_ADMIN or ADMIN. */
export const AdminWrite = () => AdminRoute('SUPER_ADMIN', 'ADMIN');

export interface AuthPrincipal {
  kind: 'user' | 'admin';
  id: string;
  role?: AdminRole;
}

export const Principal = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthPrincipal => {
  return ctx.switchToHttp().getRequest().principal;
});
/** Current member id (from the token, never from the body). */
export const UserId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return ctx.switchToHttp().getRequest().principal.id;
});
/** Current admin id. */
export const AdminId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return ctx.switchToHttp().getRequest().principal.id;
});
