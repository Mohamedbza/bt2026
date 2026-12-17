import { z } from 'zod';

/** Algerian mobile: 05/06/07 + 8 digits, also accepts +213 / 00213 prefix. Normalized to 0XXXXXXXXX. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s.-]/g, ''))
  .transform((s) => s.replace(/^(\+213|00213)/, '0'))
  .refine((s) => /^0[5-7]\d{8}$/.test(s), { message: 'Invalid phone number' });

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128);
// Max price keeps price × quantity (≤ 50) + fees inside Postgres int4.
export const moneySchema = z.number().int().nonnegative().max(20_000_000);
/** A display name with at least 2 visible characters (zero-width / control characters do not count). */
export const usernameSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .refine((v) => v.replace(/[\p{Cc}\p{Cf}\s]/gu, '').length >= 2, 'Name must have at least 2 visible characters');
export const idSchema = z.string().trim().min(1).max(64);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type Pagination = z.infer<typeof paginationSchema>;

// ---------- auth ----------
export const registerSchema = z.object({
  username: usernameSchema,
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email().optional(),
  password: passwordSchema,
  /** Referral code (= sponsor's user id). */
  sponsorCode: idSchema,
});
export const loginSchema = z.object({ phone: phoneSchema, password: z.string().min(1).max(128) });
export const refreshSchema = z.object({ refreshToken: z.string().min(20) });
export const forgotPasswordSchema = z.object({ identifier: z.string().trim().min(3).max(120) });
export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(120),
  code: z.string().regex(/^\d{6}$/),
  newPassword: passwordSchema,
});
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });
export const adminLoginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
  /** 6-digit code from the authenticator app, when two-step login is on. */
  otp: z.string().trim().regex(/^\d{6}$/).optional(),
});
export const totpCodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, '6 digits') });
export const totpDisableSchema = z.object({ password: z.string().min(1), code: z.string().trim().regex(/^\d{6}$/, '6 digits') });

// ---------- profile ----------
export const updateProfileSchema = z
  .object({
    username: usernameSchema,
    email: z.string().trim().toLowerCase().email().nullable(),
    shippingAddress: z.string().trim().max(300).nullable(),
    avatarUrl: z.string().url().nullable(),
    /** Required when the email changes (password resets go to that address). */
    currentPassword: z.string().min(1).max(200),
  })
  .partial();
export const deviceTokenSchema = z.object({ token: z.string().min(10).max(300), platform: z.enum(['ios', 'android', 'web']) });

// ---------- catalog ----------
export const catalogQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'rating']).default('newest'),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

export const courseInputSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(1).max(10_000),
  author: z.string().trim().min(1).max(120),
  price: moneySchema,
  imageUrl: z.string().url(),
  rating: z.number().min(0).max(5).default(0),
  episodes: z.number().int().nonnegative().default(0),
  totalHours: z.number().nonnegative().default(0),
  category: z.string().trim().max(60).nullable().optional(),
  contentUrl: z.string().url(),
  published: z.boolean().default(true),
});
export const courseUpdateSchema = courseInputSchema.partial();

export const productInputSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(1).max(10_000),
  category: z.string().trim().min(1).max(60),
  price: moneySchema,
  images: z.array(z.string().url()).max(12).default([]),
  colors: z.array(z.string().trim().max(30)).max(30).default([]),
  sizes: z.array(z.string().trim().max(20)).max(30).default([]),
  shoeSizes: z.array(z.string().trim().max(10)).max(30).default([]),
  rating: z.number().min(0).max(5).default(0),
  stock: z.number().int().nonnegative().nullable().optional(),
  published: z.boolean().default(true),
});
export const productUpdateSchema = productInputSchema.partial();

// ---------- orders ----------
export const cartItemSchema = z.discriminatedUnion('track', [
  /** Activation / early renewal on its own: 3000 DA (courses) or 1500 DA (products), adds 365 days. */
  z.object({ track: z.literal('RENEWAL'), membership: z.enum(['COURSE', 'PRODUCT']) }),
  z.object({ track: z.literal('COURSE'), courseId: idSchema }),
  z.object({
    track: z.literal('PRODUCT'),
    productId: idSchema,
    quantity: z.number().int().min(1).max(50).default(1),
    color: z.string().trim().max(30).optional(),
    size: z.string().trim().max(20).optional(),
    shoeSize: z.string().trim().max(10).optional(),
  }),
]);
export type CartItem = z.infer<typeof cartItemSchema>;
export const quoteSchema = z.object({ items: z.array(cartItemSchema).min(1).max(30) });
export const checkoutSchema = quoteSchema.extend({
  receiptUrl: z.string().url(),
  shippingAddress: z.string().trim().max(300).optional(),
});
export const rejectSchema = z.object({
  reason: z.string().trim().min(2).max(500),
  /** Withdrawals only: rejecting an APPROVED one (already in a bank batch) needs this confirmation. */
  confirmNotPaid: z.boolean().optional(),
});
export const orderListQuerySchema = paginationSchema.extend({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
  track: z.enum(['COURSE', 'PRODUCT']).optional(),
  userId: z.string().optional(),
  q: z.string().trim().max(100).optional(),
});

// ---------- withdrawals ----------
export const withdrawalRequestSchema = z.object({
  amount: z.number().int().positive().max(100_000_000),
  fullName: z.string().trim().min(3).max(120),
  ripNumber: z.string().trim().regex(/^\d{10,20}$/, 'Invalid RIP number'),
  ripKey: z.string().trim().regex(/^\d{2}$/, 'Invalid RIP key'),
  address: z.string().trim().min(3).max(300),
});
export const withdrawalListQuerySchema = paginationSchema.extend({
  status: z.enum(['PENDING', 'APPROVED', 'PAID', 'REJECTED']).optional(),
  userId: z.string().optional(),
});

// ---------- admin ----------
export const adminUserListQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  rankCode: z.string().optional(),
});
export const adminCreateUserSchema = registerSchema.extend({ sponsorCode: idSchema.nullable() });
export const adminUpdateUserSchema = z
  .object({
    username: usernameSchema,
    phone: phoneSchema,
    email: z.string().trim().toLowerCase().email().nullable(),
    shippingAddress: z.string().trim().max(300).nullable(),
    status: z.enum(['ACTIVE', 'DISABLED']),
  })
  .partial();
export const adminSetSponsorSchema = z.object({ sponsorId: idSchema.nullable(), reason: z.string().trim().min(3).max(500) });
export const adminSetRankSchema = z.object({ rankCode: z.string().nullable() }); // null = back to automatic
export const adminGrantMembershipSchema = z.object({
  track: z.enum(['COURSE', 'PRODUCT']),
  days: z.number().int().min(1).max(3650),
  note: z.string().trim().min(3).max(500),
});
export const adminAdjustmentSchema = z.object({
  // Balances are int4 in Postgres: keep one adjustment well inside that range.
  amount: z.number().int().min(-100_000_000).max(100_000_000).refine((n) => n !== 0, 'Amount cannot be 0'),
  reason: z.string().trim().min(3).max(500),
  /** Sent once per adjustment form, so a double submit cannot credit twice. */
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});
export const adminResetUserPasswordSchema = z.object({ newPassword: passwordSchema });
export const rankInputSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9_]{1,30}$/, 'Use UPPER_SNAKE_CASE'),
  name: z.string().trim().min(1).max(60),
  tier: z.enum(['FREE', 'BRONZE', 'SILVER', 'GOLD']),
  sortOrder: z.number().int().min(31).max(10_000),
});
export const rankUpdateSchema = rankInputSchema.omit({ code: true }).partial();
export const adminInputSchema = z.object({
  username: z.string().trim().min(3).max(50),
  email: z.string().trim().toLowerCase().email(),
  password: passwordSchema,
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'VIEWER']),
});
export const adminUpdateSchema = z
  .object({ role: z.enum(['SUPER_ADMIN', 'ADMIN', 'VIEWER']), active: z.boolean(), password: passwordSchema, resetTwoFactor: z.literal(true) })
  .partial();
export const notificationSendSchema = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(2000),
  /** omit = broadcast to all active users */
  userIds: z.array(idSchema).max(1000).optional(),
});
export const auditQuerySchema = paginationSchema.extend({
  entity: z.string().optional(),
  entityId: z.string().optional(),
  adminId: z.string().optional(),
});
export const uploadSignSchema = z.object({
  purpose: z.enum(['receipt', 'avatar', 'product', 'course']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  size: z.number().int().positive().max(10 * 1024 * 1024),
});
