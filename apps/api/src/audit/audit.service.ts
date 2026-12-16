import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Tx } from '../prisma/tx';

@Injectable()
export class AuditService {
  log(
    tx: Tx,
    a: { adminId: string | null; action: string; entity: string; entityId: string; before?: unknown; after?: unknown },
  ) {
    return tx.auditLog.create({
      data: {
        adminId: a.adminId,
        action: a.action,
        entity: a.entity,
        entityId: a.entityId,
        before: toJson(a.before),
        after: toJson(a.after),
      },
    });
  }
}

const toJson = (v: unknown) => (v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue));
