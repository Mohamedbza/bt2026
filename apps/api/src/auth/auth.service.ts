import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { decrypt, encrypt, newUserId, sha256, sixDigitCode } from '../common/crypto';
import { newTotpSecret, otpauthUrl, verifyTotp } from '../common/totp';
import { dummyVerify, hashPassword, verifyPassword } from '../common/password';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';
import { TokensService } from './tokens.service';

const RESET_TTL_MS = 10 * 60_000;
const RESET_MAX_ATTEMPTS = 5;
const RESET_MAX_PER_HOUR = 3;

export interface CreateUserInput {
  username: string;
  phone: string;
  email?: string | null;
  password: string;
  sponsorId: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly outbox: OutboxService,
  ) {}

  /** Shared by public registration and admin "create member". */
  async createUser(input: CreateUserInput, db: Tx | PrismaService = this.prisma) {
    let sponsorId: string | null = null;
    if (input.sponsorId) {
      const code = input.sponsorId.trim();
      const sponsor =
        (await db.user.findUnique({ where: { id: code }, select: { id: true, status: true } })) ??
        (await db.user.findFirst({ where: { id: { equals: code, mode: 'insensitive' } }, select: { id: true, status: true } }));
      if (!sponsor || sponsor.status !== 'ACTIVE') {
        throw new BadRequestException({ code: 'INVALID_SPONSOR', message: 'Referral code not found' });
      }
      sponsorId = sponsor.id;
    }
    const passwordHash = await hashPassword(input.password);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await db.user.create({
          data: {
            id: newUserId(),
            username: input.username,
            phone: input.phone,
            email: input.email ?? null,
            passwordHash,
            sponsorId,
          },
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          const target = String(e.meta?.target ?? '');
          if (target.includes('phone')) throw new ConflictException({ code: 'PHONE_TAKEN', message: 'Phone already registered' });
          if (target.includes('email')) throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Email already registered' });
          continue; // id collision → retry with a new id
        }
        throw e;
      }
    }
    throw new Error('Could not allocate user id');
  }

  async register(input: { username: string; phone: string; email?: string; password: string; sponsorCode: string }) {
    const user = await this.prisma.$transaction(async (tx) => {
      const u = await this.createUser({ ...input, sponsorId: input.sponsorCode }, tx);
      await this.outbox.enqueue(tx, {
        type: 'notify',
        payload: {
          userIds: [u.sponsorId!],
          title: 'عضو جديد في شبكتك',
          message: `انضم ${u.username} إلى شبكتك باستعمال رمز الإحالة الخاص بك.`,
          data: { type: 'network', id: u.id },
        },
      });
      return u;
    });
    return { user: publicUser(user), ...(await this.tokens.issue('user', user.id)) };
  }

  async login(phone: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      await dummyVerify(password);
      throw invalidCredentials();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw lockedError(user.lockedUntil);
    const { ok, needsRehash } = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      const u = await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
      const until = lockFor(u.failedLogins);
      if (until) {
        await this.prisma.user.update({ where: { id: user.id }, data: { lockedUntil: until } });
        throw lockedError(until);
      }
      throw invalidCredentials();
    }
    if (user.status !== 'ACTIVE') throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Account disabled' });
    if (needsRehash || user.failedLogins || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: null, ...(needsRehash ? { passwordHash: await hashPassword(password) } : {}) },
      });
    }
    return { user: publicUser(user), ...(await this.tokens.issue('user', user.id)) };
  }

  private findByIdentifier(identifier: string) {
    const id = identifier.trim();
    const digits = id.replace(/[\s.-]/g, '').replace(/^(\+213|00213)/, '0');
    return this.prisma.user.findFirst({
      where: { OR: [{ email: id.toLowerCase() }, { phone: digits }] },
    });
  }

  /** Always resolves the same way (no account enumeration). */
  async forgotPassword(identifier: string) {
    const user = await this.findByIdentifier(identifier);
    if (!user?.email || user.status !== 'ACTIVE') return;
    const recent = await this.prisma.passwordResetCode.count({
      where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3_600_000) } },
    });
    if (recent >= RESET_MAX_PER_HOUR) return;
    const code = sixDigitCode();
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetCode.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
      await tx.passwordResetCode.create({
        data: { userId: user.id, codeHash: sha256(`${user.id}:${code}`), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
      });
      await this.outbox.enqueue(tx, {
        type: 'email',
        payload: {
          to: user.email!,
          subject: 'Business Titans — رمز إعادة تعيين كلمة السر',
          text: `رمز إعادة تعيين كلمة السر: ${code}\nصالح لمدة 10 دقائق. إذا لم تطلب ذلك، تجاهل هذه الرسالة.`,
        },
      });
    });
  }

  async resetPassword(identifier: string, code: string, newPassword: string) {
    const fail = () => new BadRequestException({ code: 'INVALID_CODE', message: 'Invalid or expired code' });
    const user = await this.findByIdentifier(identifier);
    if (!user) throw fail();
    const row = await this.prisma.passwordResetCode.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) throw fail();
    // Spend one attempt BEFORE comparing, atomically: parallel guesses cannot exceed the limit.
    const claimed = await this.prisma.passwordResetCode.updateMany({
      where: { id: row.id, usedAt: null, attempts: { lt: RESET_MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 } },
    });
    if (!claimed.count) throw fail();
    const a = Buffer.from(row.codeHash);
    const b = Buffer.from(sha256(`${user.id}:${code}`));
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw fail();
    const hash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      const used = await tx.passwordResetCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
      if (!used.count) throw fail();
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: hash, failedLogins: 0, lockedUntil: null } });
    });
    await this.tokens.revokeAll('user', user.id);
  }

  async changePassword(userId: string, current: string, next: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, current)).ok) {
      throw new BadRequestException({ code: 'WRONG_PASSWORD', message: 'Current password is wrong' });
    }
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
    // Every other device is signed out; this one gets a fresh session.
    await this.tokens.revokeAll('user', userId);
    return this.tokens.issue('user', userId);
  }

  async adminLogin(username: string, password: string, otp?: string) {
    const admin = await this.prisma.admin.findUnique({ where: { username } });
    if (!admin) {
      await dummyVerify(password);
      throw invalidCredentials();
    }
    if (admin.lockedUntil && admin.lockedUntil > new Date()) throw lockedError(admin.lockedUntil);
    const fail = async () => {
      const a = await this.prisma.admin.update({ where: { id: admin.id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
      const until = lockFor(a.failedLogins);
      if (until) {
        await this.prisma.admin.update({ where: { id: admin.id }, data: { lockedUntil: until } });
        return lockedError(until);
      }
      return invalidCredentials();
    };
    const { ok, needsRehash } = await verifyPassword(admin.passwordHash, password);
    if (!ok) throw await fail();
    if (!admin.active) throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Admin disabled' });

    let totpLastStep = admin.totpLastStep;
    if (admin.totpEnabled && admin.totpSecretEnc) {
      if (!otp) throw new UnauthorizedException({ code: 'OTP_REQUIRED', message: 'Enter the code from your authenticator app' });
      const step = verifyTotp(decrypt(admin.totpSecretEnc), otp, admin.totpLastStep);
      if (step === null) {
        const e = await fail();
        throw (e.getResponse() as { code?: string }).code === 'ACCOUNT_LOCKED'
          ? e
          : new UnauthorizedException({ code: 'INVALID_OTP', message: 'Wrong or expired code' });
      }
      totpLastStep = step;
    }
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        lastLoginAt: new Date(),
        failedLogins: 0,
        lockedUntil: null,
        totpLastStep,
        ...(needsRehash ? { passwordHash: await hashPassword(password) } : {}),
      },
    });
    return { admin: safeAdmin(admin), ...(await this.tokens.issue('admin', admin.id, admin.role)) };
  }

  // ---------- admin two-step login (TOTP) ----------

  /** Starts enrolment: a new secret (not active until confirmed with a code). */
  async totpSetup(adminId: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    if (admin.totpEnabled) throw new ConflictException({ code: 'OTP_ALREADY_ON', message: 'Two-step login is already on' });
    const secret = newTotpSecret();
    await this.prisma.admin.update({ where: { id: adminId }, data: { totpSecretEnc: encrypt(secret), totpLastStep: null } });
    return { secret, otpauthUrl: otpauthUrl(secret, admin.username) };
  }

  async totpEnable(adminId: string, code: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    if (!admin.totpSecretEnc) throw new BadRequestException({ code: 'OTP_NOT_SET_UP', message: 'Start the setup first' });
    const step = verifyTotp(decrypt(admin.totpSecretEnc), code, null);
    if (step === null) throw new BadRequestException({ code: 'INVALID_OTP', message: 'Wrong or expired code', issues: [{ path: ['code'], message: 'Wrong code' }] });
    await this.prisma.admin.update({ where: { id: adminId }, data: { totpEnabled: true, totpLastStep: step } });
    // Sessions opened without the second step are ended.
    await this.tokens.revokeAll('admin', adminId);
    return this.tokens.issue('admin', adminId, admin.role);
  }

  async totpDisable(adminId: string, password: string, code: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    if (!admin.totpEnabled || !admin.totpSecretEnc) return;
    if (!(await verifyPassword(admin.passwordHash, password)).ok) throw new BadRequestException({ code: 'WRONG_PASSWORD', message: 'Wrong password' });
    if (verifyTotp(decrypt(admin.totpSecretEnc), code, admin.totpLastStep) === null) {
      throw new BadRequestException({ code: 'INVALID_OTP', message: 'Wrong or expired code' });
    }
    await this.prisma.admin.update({ where: { id: adminId }, data: { totpEnabled: false, totpSecretEnc: null, totpLastStep: null } });
  }

}


/** After this many wrong passwords in a row the account is locked for a while (doubling each time). */
const LOCK_AFTER = 5;
const LOCK_BASE_MS = 5 * 60_000;
const LOCK_MAX_MS = 24 * 3_600_000;
const lockedError = (until: Date) =>
  new UnauthorizedException({
    code: 'ACCOUNT_LOCKED',
    message: 'Too many wrong passwords. Try again later.',
    retryAfterSeconds: Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000)),
  });
const lockFor = (failed: number) => (failed < LOCK_AFTER ? null : new Date(Date.now() + Math.min(LOCK_MAX_MS, LOCK_BASE_MS * 2 ** (failed - LOCK_AFTER))));

export function safeAdmin<T extends { passwordHash: string }>(a: T) {
  const { passwordHash: _p, totpSecretEnc: _t, totpLastStep: _s, sessionVersion: _v, failedLogins: _f, lockedUntil: _l, ...rest } = a as T & Record<string, unknown>;
  return rest;
}

const invalidCredentials = () => new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Wrong phone or password' });

export function publicUser<T extends { passwordHash: string }>(u: T) {
  const { passwordHash: _p, sessionVersion: _s, failedLogins: _f, lockedUntil: _l, ...rest } = u as T & {
    sessionVersion?: number; failedLogins?: number; lockedUntil?: Date | null;
  };
  return rest as Omit<T, 'passwordHash' | 'sessionVersion' | 'failedLogins' | 'lockedUntil'>;
}
