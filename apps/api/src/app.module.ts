import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { env } from './config/env';
import { AdminController } from './admin/admin.controller';
import { AdminService } from './admin/admin.service';
import { AuditService } from './audit/audit.service';
import { AdminAuthController, AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { TokensService } from './auth/tokens.service';
import { AdminCatalogController, CatalogController } from './catalog/catalog.controller';
import { CatalogService } from './catalog/catalog.service';
import { AuthGuard } from './common/auth.guard';
import { ErrorsFilter } from './common/errors.filter';
import { HealthController } from './health/health.controller';
import { JobsService } from './jobs/jobs.service';
import { LedgerService } from './ledger/ledger.service';
import { MembershipsService } from './memberships/memberships.service';
import { NetworkService } from './network/network.service';
import { MailerService } from './notifications/mailer.service';
import { NotificationsService } from './notifications/notifications.service';
import { PushService } from './notifications/push.service';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { OutboxService } from './outbox/outbox.service';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { clientIp, PgThrottlerStorage } from './common/pg-throttler.storage';
import { CronController } from './cron/cron.controller';
import { OutboxInterceptor } from './outbox/outbox.interceptor';
import { UploadsController } from './uploads/uploads.controller';
import { UploadsService } from './uploads/uploads.service';
import { AdminUsersController, MeController } from './users/users.controller';
import { UsersService } from './users/users.service';
import { WithdrawalsController } from './withdrawals/withdrawals.controller';
import { WithdrawalsService } from './withdrawals/withdrawals.service';

@Module({
  imports: [
    PrismaModule,
    // On Vercel there is no long-running process: timers are replaced by Vercel Cron (see CronController).
    ...(env().SERVERLESS ? [] : [ScheduleModule.forRoot()]),
    ThrottlerModule.forRootAsync({
      imports: [PrismaModule],
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: env().NODE_ENV === 'test' ? 100_000 : 300 }],
        getTracker: (req: any) => clientIp(req),
        ...(env().NODE_ENV === 'test' ? {} : { storage: new PgThrottlerStorage(prisma) }),
      }),
    }),
    JwtModule.register({
      global: true,
      secret: env().JWT_ACCESS_SECRET,
      signOptions: { expiresIn: env().JWT_ACCESS_TTL as any },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    AdminAuthController,
    MeController,
    AdminUsersController,
    CatalogController,
    AdminCatalogController,
    OrdersController,
    WithdrawalsController,
    UploadsController,
    AdminController,
    CronController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: ErrorsFilter },
    { provide: APP_INTERCEPTOR, useClass: OutboxInterceptor },
    AuditService,
    AuthService,
    TokensService,
    CatalogService,
    LedgerService,
    MembershipsService,
    NetworkService,
    MailerService,
    PushService,
    NotificationsService,
    OutboxService,
    OrdersService,
    UploadsService,
    UsersService,
    WithdrawalsService,
    AdminService,
    JobsService,
  ],
})
export class AppModule {}
