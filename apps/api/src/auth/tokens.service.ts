import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AdminRole } from '@prisma/client';
import { env } from '../config/env';
import { randomToken, sha256 } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async issue(kind: 'user' | 'admin', id: string, role?: AdminRole): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync({ sub: id, kind, ...(role ? { role } : {}) });
    const refreshToken = randomToken();
    await this.prisma.refreshToken.create({
      data: {
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + env().REFRESH_TTL_DAYS * 86_400_000),
        ...(kind === 'user' ? { userId: id } : { adminId: id }),
      },
    });
    return { accessToken, refreshToken, expiresIn: env().JWT_ACCESS_TTL };
  }

  /** Rotate: old token is revoked; presenting an already-revoked token revokes the whole family (theft detection). */
  async rotate(kind: 'user' | 'admin', refreshToken: string): Promise<TokenPair> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: { select: { status: true } }, admin: { select: { active: true, role: true } } },
    });
    const owner = kind === 'user' ? row?.userId : row?.adminId;
    if (!row || !owner) throw new UnauthorizedException({ code: 'INVALID_REFRESH', message: 'Invalid session' });
    if (row.revokedAt) {
      await this.revokeAll(kind, owner);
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
    return this.issue(kind, owner, row.admin?.role);
  }

  async revoke(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  revokeAll(kind: 'user' | 'admin', id: string) {
    return this.prisma.refreshToken.updateMany({
      where: { ...(kind === 'user' ? { userId: id } : { adminId: id }), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
