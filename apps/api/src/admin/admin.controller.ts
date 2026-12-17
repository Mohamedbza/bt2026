import { Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  adminInputSchema, adminUpdateSchema, auditQuerySchema, notificationSendSchema, rankInputSchema, rankUpdateSchema,
} from '@bt/shared';
import type { z } from 'zod';
import { AdminId, AdminRoute, AdminWrite } from '../common/auth.decorators';
import { ZBody, ZQuery } from '../common/zod.pipe';
import { LedgerService } from '../ledger/ledger.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly ledger: LedgerService,
    private readonly prisma: PrismaService,
  ) {}

  @AdminRoute() @Get('me')
  me(@AdminId() id: string) {
    return this.prisma.admin.findUniqueOrThrow({
      where: { id },
      select: { id: true, username: true, email: true, role: true, lastLoginAt: true, totpEnabled: true },
    });
  }

  @AdminRoute() @Get('dashboard')
  dashboard() {
    return this.admin.dashboard();
  }

  @AdminRoute() @Get('ranks')
  ranks() {
    return this.admin.ranks();
  }
  @AdminRoute('SUPER_ADMIN') @Post('ranks')
  createRank(@AdminId() a: string, @ZBody(rankInputSchema) b: z.infer<typeof rankInputSchema>) {
    return this.admin.createRank(a, b);
  }
  @AdminRoute('SUPER_ADMIN') @Patch('ranks/:code')
  updateRank(@AdminId() a: string, @Param('code') code: string, @ZBody(rankUpdateSchema) b: z.infer<typeof rankUpdateSchema>) {
    return this.admin.updateRank(a, code, b);
  }
  @AdminRoute('SUPER_ADMIN') @Delete('ranks/:code') @HttpCode(204)
  async deleteRank(@AdminId() a: string, @Param('code') code: string) {
    await this.admin.deleteRank(a, code);
  }

  @AdminRoute('SUPER_ADMIN') @Get('admins')
  admins() {
    return this.admin.admins();
  }
  @AdminRoute('SUPER_ADMIN') @Post('admins')
  createAdmin(@AdminId() a: string, @ZBody(adminInputSchema) b: z.infer<typeof adminInputSchema>) {
    return this.admin.createAdmin(a, b);
  }
  @AdminRoute('SUPER_ADMIN') @Patch('admins/:id')
  updateAdmin(@AdminId() a: string, @Param('id') id: string, @ZBody(adminUpdateSchema) b: z.infer<typeof adminUpdateSchema>) {
    return this.admin.updateAdmin(a, id, b);
  }

  @AdminRoute() @Get('audit')
  audit(@ZQuery(auditQuerySchema) q: z.infer<typeof auditQuerySchema>) {
    return this.admin.auditLog(q);
  }

  @AdminWrite() @Post('notifications')
  notify(@AdminId() a: string, @ZBody(notificationSendSchema) b: z.infer<typeof notificationSendSchema>) {
    return this.admin.sendNotification(a, b);
  }

  /** Integrity check: cached balances vs ledger sums. Must always return []. */
  @AdminRoute('SUPER_ADMIN') @Get('ledger/verify')
  verify() {
    return this.ledger.verify();
  }
}
