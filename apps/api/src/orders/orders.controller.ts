import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { checkoutSchema, orderListQuerySchema, quoteSchema, rejectSchema } from '@bt/shared';
import type { z } from 'zod';
import { AdminId, AdminRoute, AdminWrite, UserId, UserRoute } from '../common/auth.decorators';
import { ZBody, ZQuery } from '../common/zod.pipe';
import { OrdersService } from './orders.service';

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @UserRoute() @Post('me/orders/quote') @HttpCode(200)
  quote(@UserId() userId: string, @ZBody(quoteSchema) b: z.infer<typeof quoteSchema>) {
    return this.orders.quote(userId, b.items);
  }
  @UserRoute() @Post('me/orders')
  checkout(@UserId() userId: string, @ZBody(checkoutSchema) b: z.infer<typeof checkoutSchema>) {
    return this.orders.checkout(userId, b);
  }
  @UserRoute() @Get('me/orders')
  mine(@UserId() userId: string, @ZQuery(orderListQuerySchema) q: z.infer<typeof orderListQuerySchema>) {
    return this.orders.listMine(userId, q);
  }
  @UserRoute() @Post('me/orders/:id/cancel') @HttpCode(204)
  async cancel(@UserId() userId: string, @Param('id') id: string) {
    await this.orders.cancel(userId, id);
  }

  @AdminRoute() @Get('admin/orders')
  list(@ZQuery(orderListQuerySchema) q: z.infer<typeof orderListQuerySchema>) {
    return this.orders.listAdmin(q);
  }
  @AdminRoute() @Get('admin/orders/:id')
  get(@Param('id') id: string) {
    return this.orders.getAdmin(id);
  }
  @AdminRoute() @Get('admin/orders/:id/preview')
  preview(@Param('id') id: string) {
    return this.orders.preview(id);
  }
  @AdminWrite() @Post('admin/orders/:id/approve') @HttpCode(200)
  approve(@AdminId() a: string, @Param('id') id: string) {
    return this.orders.approve(a, id);
  }
  @AdminWrite() @Post('admin/orders/:id/reject') @HttpCode(200)
  reject(@AdminId() a: string, @Param('id') id: string, @ZBody(rejectSchema) b: z.infer<typeof rejectSchema>) {
    return this.orders.reject(a, id, b.reason);
  }
}
