import { Controller, HttpCode, Post } from '@nestjs/common';
import {
  adminLoginSchema, totpCodeSchema, totpDisableSchema, changePasswordSchema, forgotPasswordSchema, loginSchema, refreshSchema, registerSchema, resetPasswordSchema,
} from '@bt/shared';
import type { z } from 'zod';
import { AdminId, AdminRoute, Public, UserId, UserRoute } from '../common/auth.decorators';
import { RateLimit } from '../common/throttle';
import { ZBody } from '../common/zod.pipe';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';


@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
  ) {}

  @Public() @RateLimit(10) @Post('register')
  register(@ZBody(registerSchema) body: z.infer<typeof registerSchema>) {
    return this.auth.register(body);
  }

  @Public() @RateLimit(10) @Post('login') @HttpCode(200)
  login(@ZBody(loginSchema) body: z.infer<typeof loginSchema>) {
    return this.auth.login(body.phone, body.password);
  }

  @Public() @Post('refresh') @HttpCode(200)
  refresh(@ZBody(refreshSchema) body: z.infer<typeof refreshSchema>) {
    return this.tokens.rotate('user', body.refreshToken);
  }

  @Public() @Post('logout') @HttpCode(204)
  async logout(@ZBody(refreshSchema) body: z.infer<typeof refreshSchema>) {
    await this.tokens.revoke(body.refreshToken);
  }

  @Public() @RateLimit(5) @Post('password/forgot') @HttpCode(202)
  async forgot(@ZBody(forgotPasswordSchema) body: z.infer<typeof forgotPasswordSchema>) {
    await this.auth.forgotPassword(body.identifier);
    return { message: 'If the account exists and has an email, a code was sent.' };
  }

  @Public() @RateLimit(10) @Post('password/reset') @HttpCode(204)
  async reset(@ZBody(resetPasswordSchema) body: z.infer<typeof resetPasswordSchema>) {
    await this.auth.resetPassword(body.identifier, body.code, body.newPassword);
  }

  /** Returns a new session for this device; every other session is ended. */
  @UserRoute() @Post('password/change') @HttpCode(200)
  change(@UserId() userId: string, @ZBody(changePasswordSchema) body: z.infer<typeof changePasswordSchema>) {
    return this.auth.changePassword(userId, body.currentPassword, body.newPassword);
  }
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
  ) {}

  @Public() @RateLimit(10) @Post('login') @HttpCode(200)
  login(@ZBody(adminLoginSchema) body: z.infer<typeof adminLoginSchema>) {
    return this.auth.adminLogin(body.username, body.password, body.otp);
  }

  @Public() @Post('refresh') @HttpCode(200)
  refresh(@ZBody(refreshSchema) body: z.infer<typeof refreshSchema>) {
    return this.tokens.rotate('admin', body.refreshToken);
  }

  @Public() @Post('logout') @HttpCode(204)
  async logout(@ZBody(refreshSchema) body: z.infer<typeof refreshSchema>) {
    await this.tokens.revoke(body.refreshToken);
  }

  /** Two-step login: start (returns the secret / otpauth link to add in an authenticator app). */
  @AdminRoute() @Post('2fa/setup') @HttpCode(200)
  totpSetup(@AdminId() adminId: string) {
    return this.auth.totpSetup(adminId);
  }
  /** Confirm with a first code; returns a new session (others are ended). */
  @AdminRoute() @Post('2fa/enable') @HttpCode(200)
  totpEnable(@AdminId() adminId: string, @ZBody(totpCodeSchema) body: z.infer<typeof totpCodeSchema>) {
    return this.auth.totpEnable(adminId, body.code);
  }
  @AdminRoute() @Post('2fa/disable') @HttpCode(204)
  async totpDisable(@AdminId() adminId: string, @ZBody(totpDisableSchema) body: z.infer<typeof totpDisableSchema>) {
    await this.auth.totpDisable(adminId, body.password, body.code);
  }
}
