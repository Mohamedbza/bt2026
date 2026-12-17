import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AdminRole } from '@prisma/client';
import { env } from '../config/env';
import { randomUUID } from 'node:crypto';
import { randomToken, sha256 } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

/** A rotated refresh token presented again within this window is a retry, not theft. */
const REUSE_GRACE_MS = 30_000;

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async issue(kind: 'user' | 'admin', id: string, role?: AdminRole): Promise<TokenPair> {
    const { tokenId: _id, ...pair } = await this.create(kind, id, role);
    return pair;
  }

  private async create(kind: 'user' | 'admin', id: string, role?: AdminRole, familyId: string = randomUUID()): Promise<TokenPair & { tokenId: string }> {
    const owner =
      kind === 'user'
        ? await this.prisma.user.findUniqueOrThrow({ where: { id }, select: { sessionVersion: true } })
        : await this.prisma.admin.findUniqueOrThrow({ where: { id }, select: { sessionVersion: true } });
    // sv: ends with "sign out everywhere"; fid: ends when this login's refresh family is revoked (logout, theft).
    const accessToken = await this.jwt.signAsync({ sub: id, kind, sv: owner.sessionVersion, fid: familyId, ...(role ? { role } : {}) });
    const refreshToken = randomToken();
    const row = await this.prisma.refreshToken.create({
      data: {
        tokenHash: sha256(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + env().REFRESH_TTL_DAYS * 86_400_000),
        ...(kind === 'user' ? { userId: id } : { adminId: id }),
      },
    });
    return { accessToken, refreshToken, expiresIn: env().JWT_ACCESS_TTL, tokenId: row.id };
  }

  /**
   * Rotate: the old token is revoked and replaced. Presenting an already-rotated token again:
   *  - within REUSE_GRACE_MS (two requests raced, or the response was lost on a weak network):
   *    a new token in the same family is issued, nobody is signed out;
   *  - later: treated as theft, the whole family (that one login) is revoked; other devices stay signed in.
   */
  async rotate(kind: 'user' | 'admin', refreshToken: string): Promise<TokenPair> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: { select: { status: true } }, admin: { select: { active: true, role: true } } },
    });
    const owner = kind === 'user' ? row?.userId : row?.adminId;
    if (!row || !owner) throw new UnauthorizedException({ code: 'INVALID_REFRESH', message: 'Invalid session' });
    if (row.revokedAt) {
      const graceful = row.replacedById && Date.now() - row.revokedAt.getTime() < REUSE_GRACE_MS;
      if (graceful && row.expiresAt > new Date()) {
        const { tokenId: _t, ...pair } = await this.create(kind, owner, row.admin?.role, row.familyId);
        return pair;
      }
      await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
      throw new UnauthorizedException({ code: 'INVALID_REFRESH', message: 'Session revoked' });
    }
    if (row.expiresAt < new Date()) throw new UnauthorizedException({ code: 'INVALID_REFRESH', message: 'Session expired' });
    if (kind === 'user' && row.user?.status !== 'ACTIVE') throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Account disabled' });
    if (kind === 'admin' && !row.admin?.active) throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Admin disabled' });

    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new UnauthorizedException({ code: 'INVALID_REFRESH', message: 'Session already used' });
    const { tokenId, ...pair } = await this.create(kind, owner, row.admin?.role, row.familyId);
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { replacedById: tokenId } });
    return pair;
  }

  async revoke(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Sign out everywhere: refresh tokens revoked and every access token already issued stops working. */
  async revokeAll(kind: 'user' | 'admin', id: string) {
    await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({
        where: { ...(kind === 'user' ? { userId: id } : { adminId: id }), revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      kind === 'user'
        ? this.prisma.user.update({ where: { id }, data: { sessionVersion: { increment: 1 } } })
        : this.prisma.admin.update({ where: { id }, data: { sessionVersion: { increment: 1 } } }),
    ]);
  }
}
