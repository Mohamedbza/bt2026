import { Controller, Get, Header, Param, Post } from '@nestjs/common';
import { rejectSchema, withdrawalListQuerySchema, withdrawalRequestSchema } from '@bt/shared';
import type { z } from 'zod';
import { AdminId, AdminRoute, AdminWrite, AuthPrincipal, Principal, UserId, UserRoute } from '../common/auth.decorators';
import { ZBody, ZQuery } from '../common/zod.pipe';
import { WithdrawalsService } from './withdrawals.service';

@Controller()
export class WithdrawalsController {
  constructor(private readonly w: WithdrawalsService) {}

  @UserRoute() @Post('me/withdrawals')
  request(@UserId() userId: string, @ZBody(withdrawalRequestSchema) b: z.infer<typeof withdrawalRequestSchema>) {
    return this.w.request(userId, b);
  }
  @UserRoute() @Get('me/withdrawals')
  mine(@UserId() userId: string, @ZQuery(withdrawalListQuerySchema) q: z.infer<typeof withdrawalListQuerySchema>) {
    return this.w.listMine(userId, q);
  }

  @AdminRoute() @Get('admin/withdrawals')
  list(@ZQuery(withdrawalListQuerySchema) q: z.infer<typeof withdrawalListQuerySchema>, @Principal() p: AuthPrincipal) {
    // Bank details are for the admins who pay; read-only admins see them masked.
    return this.w.listAdmin(q, p.role !== 'VIEWER');
  }
  @AdminWrite() @Get('admin/withdrawals/export.csv') @Header('content-type', 'text/csv; charset=utf-8')
  export() {
    return this.w.exportApprovedCsv();
  }
  @AdminWrite() @Post('admin/withdrawals/:id/approve')
  approve(@AdminId() a: string, @Param('id') id: string) {
    return this.w.approve(a, id);
  }
  @AdminWrite() @Post('admin/withdrawals/:id/paid')
  paid(@AdminId() a: string, @Param('id') id: string) {
    return this.w.markPaid(a, id);
  }
  @AdminWrite() @Post('admin/withdrawals/:id/reject')
  reject(@AdminId() a: string, @Param('id') id: string, @ZBody(rejectSchema) b: z.infer<typeof rejectSchema>) {
    return this.w.reject(a, id, b.reason, b.confirmNotPaid === true);
  }
}
