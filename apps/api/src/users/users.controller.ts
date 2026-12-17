import { Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  adminAdjustmentSchema, adminCreateUserSchema, adminGrantMembershipSchema, adminResetUserPasswordSchema, adminSetRankSchema,
  adminSetSponsorSchema, adminUpdateUserSchema, adminUserListQuerySchema, deviceTokenSchema, paginationSchema, updateProfileSchema,
} from '@bt/shared';
import type { Pagination } from '@bt/shared';
import { z } from 'zod';
import { AdminId, AdminRoute, AdminWrite, UserId, UserRoute } from '../common/auth.decorators';
import { skipTake, page } from '../common/pagination';
import { ZBody, ZQuery } from '../common/zod.pipe';
import { LedgerService } from '../ledger/ledger.service';
import { NetworkService } from '../network/network.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

const networkQuery = paginationSchema.extend({ q: z.string().trim().max(60).optional() });
const readSchema = z.object({ ids: z.array(z.string()).max(500).optional() });

@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly ledger: LedgerService,
    private readonly network: NetworkService,
    private readonly notifications: NotificationsService,
  ) {}

  @UserRoute() @Get()
  me(@UserId() id: string) {
    return this.users.profile(id);
  }
  @UserRoute() @Patch()
  update(@UserId() id: string, @ZBody(updateProfileSchema) b: z.infer<typeof updateProfileSchema>) {
    return this.users.updateProfile(id, b);
  }
  @UserRoute() @Get('earnings')
  earnings(@UserId() id: string) {
    return this.ledger.summary(id);
  }
  @UserRoute() @Get('ledger')
  async ledgerList(@UserId() id: string, @ZQuery(paginationSchema) p: Pagination) {
    const { skip, take } = skipTake(p);
    const [items, total] = await this.ledger.list(id, skip, take);
    return page(items, total, p);
  }
  @UserRoute() @Get('network/stats')
  stats(@UserId() id: string) {
    return this.network.stats(id);
  }
  @UserRoute() @Get('network')
  async children(@UserId() id: string, @ZQuery(networkQuery) q: z.infer<typeof networkQuery>) {
    const { skip, take } = skipTake(q);
    const r = await this.network.children(id, skip, take, q.q);
    return page(r.items, r.total, q);
  }
  @UserRoute() @Get('network/:nodeId')
  async nodeChildren(@UserId() id: string, @Param('nodeId') nodeId: string, @ZQuery(networkQuery) q: z.infer<typeof networkQuery>) {
    await this.users.assertInDownline(id, nodeId);
    const { skip, take } = skipTake(q);
    const r = await this.network.children(nodeId, skip, take, q.q);
    return page(r.items, r.total, q);
  }

  @UserRoute() @Get('notifications')
  notificationsList(@UserId() id: string, @ZQuery(paginationSchema) p: Pagination) {
    return this.notifications.list(id, p);
  }
  @UserRoute() @Post('notifications/read') @HttpCode(204)
  async read(@UserId() id: string, @ZBody(readSchema) b: z.infer<typeof readSchema>) {
    await this.notifications.markRead(id, b.ids);
  }
  @UserRoute() @Delete('notifications') @HttpCode(204)
  async clear(@UserId() id: string) {
    await this.notifications.deleteAll(id);
  }
  @UserRoute() @Post('devices') @HttpCode(204)
  async device(@UserId() id: string, @ZBody(deviceTokenSchema) b: z.infer<typeof deviceTokenSchema>) {
    await this.notifications.registerDevice(id, b.token, b.platform);
  }
  @UserRoute() @Delete('devices/:token') @HttpCode(204)
  async removeDevice(@UserId() id: string, @Param('token') token: string) {
    await this.notifications.unregisterDevice(id, token);
  }
}

@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly users: UsersService,
    private readonly ledger: LedgerService,
    private readonly network: NetworkService,
    private readonly prisma: PrismaService,
  ) {}

  @AdminRoute() @Get()
  list(@ZQuery(adminUserListQuerySchema) q: z.infer<typeof adminUserListQuerySchema>) {
    return this.users.list(q);
  }
  @AdminRoute() @Get(':id')
  detail(@Param('id') id: string) {
    return this.users.detail(id);
  }
  @AdminRoute() @Get(':id/ledger')
  async ledgerList(@Param('id') id: string, @ZQuery(paginationSchema) p: Pagination) {
    const { skip, take } = skipTake(p);
    const [items, total] = await this.ledger.list(id, skip, take);
    return page(items, total, p);
  }
  @AdminRoute() @Get(':id/network')
  async children(@Param('id') id: string, @ZQuery(networkQuery) q: z.infer<typeof networkQuery>) {
    const { skip, take } = skipTake(q);
    const r = await this.network.children(id, skip, take, q.q);
    return page(r.items, r.total, q);
  }
  @AdminRoute() @Get(':id/upline')
  upline(@Param('id') id: string) {
    return this.network.upline(this.prisma, id);
  }
  @AdminWrite() @Post()
  create(@AdminId() a: string, @ZBody(adminCreateUserSchema) b: z.infer<typeof adminCreateUserSchema>) {
    return this.users.create(a, b);
  }
  @AdminWrite() @Patch(':id')
  update(@AdminId() a: string, @Param('id') id: string, @ZBody(adminUpdateUserSchema) b: z.infer<typeof adminUpdateUserSchema>) {
    return this.users.update(a, id, b);
  }
  @AdminWrite() @Post(':id/sponsor')
  sponsor(@AdminId() a: string, @Param('id') id: string, @ZBody(adminSetSponsorSchema) b: z.infer<typeof adminSetSponsorSchema>) {
    return this.users.setSponsor(a, id, b.sponsorId, b.reason);
  }
  @AdminWrite() @Post(':id/rank')
  rank(@AdminId() a: string, @Param('id') id: string, @ZBody(adminSetRankSchema) b: z.infer<typeof adminSetRankSchema>) {
    return this.users.setRank(a, id, b.rankCode);
  }
  @AdminWrite() @Post(':id/memberships')
  membership(@AdminId() a: string, @Param('id') id: string, @ZBody(adminGrantMembershipSchema) b: z.infer<typeof adminGrantMembershipSchema>) {
    return this.users.grantMembership(a, id, b);
  }
  @AdminRoute('SUPER_ADMIN') @Post(':id/adjustments')
  adjust(@AdminId() a: string, @Param('id') id: string, @ZBody(adminAdjustmentSchema) b: z.infer<typeof adminAdjustmentSchema>) {
    return this.users.adjust(a, id, b.amount, b.reason, b.idempotencyKey);
  }
  @AdminWrite() @Post(':id/password') @HttpCode(204)
  async password(@AdminId() a: string, @Param('id') id: string, @ZBody(adminResetUserPasswordSchema) b: z.infer<typeof adminResetUserPasswordSchema>) {
    await this.users.resetPassword(a, id, b.newPassword);
  }
}
