import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';

export interface ChainRow {
  id: string;
  level: number;
  tier: 'FREE' | 'BRONZE' | 'SILVER' | 'GOLD';
  status: 'ACTIVE' | 'DISABLED';
}

@Injectable()
export class NetworkService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Full upline of a user in ONE query: level 1 = direct sponsor. Cycle-safe (path check)
   * and bounded by a hard safety depth.
   */
  upline(db: Tx | PrismaService, userId: string, maxDepth = 10_000): Promise<ChainRow[]> {
    return db.$queryRaw<ChainRow[]>`
      WITH RECURSIVE up AS (
        SELECT s."id", s."sponsorId", s."rankCode", s."status", 1 AS level, ARRAY[${userId}::text, s."id"] AS path
        FROM "User" u JOIN "User" s ON s."id" = u."sponsorId"
        WHERE u."id" = ${userId}
        UNION ALL
        SELECT s."id", s."sponsorId", s."rankCode", s."status", up.level + 1, up.path || s."id"
        FROM up JOIN "User" s ON s."id" = up."sponsorId"
        WHERE NOT s."id" = ANY(up.path) AND up.level < ${maxDepth}
      )
      SELECT up."id", up.level, r."tier"::text AS tier, up."status"::text AS status
      FROM up JOIN "RankDefinition" r ON r."code" = up."rankCode"
      ORDER BY up.level`;
  }

  /** Would setting sponsor(userId) = sponsorId create a cycle? (sponsorId is in userId's downline) */
  async wouldCycle(userId: string, sponsorId: string, db: Tx | PrismaService = this.prisma): Promise<boolean> {
    if (userId === sponsorId) return true;
    const chain = await this.upline(db as Tx, sponsorId);
    return chain.some((c) => c.id === userId);
  }

  /** Downline stats: direct count, total descendants, descendants with an active membership. */
  async stats(userId: string) {
    const [row] = await this.prisma.$queryRaw<{ direct: number; total: number; active: number; depth: number }[]>`
      WITH RECURSIVE down AS (
        SELECT u."id", 1 AS level, ARRAY[${userId}::text, u."id"] AS path FROM "User" u WHERE u."sponsorId" = ${userId}
        UNION ALL
        SELECT c."id", d.level + 1, d.path || c."id" FROM down d JOIN "User" c ON c."sponsorId" = d."id"
        WHERE NOT c."id" = ANY(d.path)
      )
      SELECT
        COUNT(*) FILTER (WHERE level = 1)::int AS direct,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM "Membership" m WHERE m."userId" = down."id" AND m."expiresAt" > now()))::int AS active,
        COALESCE(MAX(level), 0)::int AS depth
      FROM down`;
    return row ?? { direct: 0, total: 0, active: 0, depth: 0 };
  }

  /** Direct downline of a node, paginated, with each child's own direct/total counts (for a lazy tree UI). */
  async children(userId: string, skip: number, take: number, q?: string) {
    const filter = q ? Prisma.sql`AND (lower(u."username") LIKE ${'%' + likeEscape(q.toLowerCase()) + '%'} OR lower(u."id") = ${q.toLowerCase()} OR u."phone" = ${q})` : Prisma.empty;
    const items = await this.prisma.$queryRaw<
      { id: string; username: string; rankCode: string; createdAt: Date; directCount: number; courseActive: boolean; productActive: boolean }[]
    >`
      SELECT u."id", u."username", u."rankCode", u."createdAt",
        (SELECT COUNT(*)::int FROM "User" c WHERE c."sponsorId" = u."id") AS "directCount",
        EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."track" = 'COURSE' AND m."expiresAt" > now()) AS "courseActive",
        EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."track" = 'PRODUCT' AND m."expiresAt" > now()) AS "productActive"
      FROM "User" u
      WHERE u."sponsorId" = ${userId} ${filter}
      ORDER BY u."createdAt" DESC, u."id"
      OFFSET ${skip} LIMIT ${take}`;
    const [countRow] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total FROM "User" u WHERE u."sponsorId" = ${userId} ${filter}`;
    return { items, total: countRow?.total ?? 0 };
  }
}

/** Escape LIKE wildcards so a search for "50%" or "a_b" matches literally. */
const likeEscape = (v: string) => v.replace(/[\\%_]/g, (c) => '\\' + c);
