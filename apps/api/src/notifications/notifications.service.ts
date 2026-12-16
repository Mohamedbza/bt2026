import { Injectable } from '@nestjs/common';
import type { Pagination } from '@bt/shared';
import { PrismaService } from '../prisma/prisma.service';
import { page, skipTake } from '../common/pagination';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, p: Pagination) {
    const where = { userId };
    const [items, total, unread] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(p) }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { ...page(items, total, p), unread };
  }

  markRead(userId: string, ids?: string[]) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
  }

  deleteAll(userId: string) {
    return this.prisma.notification.deleteMany({ where: { userId } });
  }

  async registerDevice(userId: string, token: string, platform: string) {
    await this.prisma.deviceToken.upsert({ where: { token }, create: { userId, token, platform }, update: { userId, platform } });
  }
  unregisterDevice(userId: string, token: string) {
    return this.prisma.deviceToken.deleteMany({ where: { userId, token } });
  }
}
