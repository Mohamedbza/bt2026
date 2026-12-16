/**
 * Demo data for local development, created THROUGH the HTTP API so every balance comes from real
 * approvals. Never run against production.
 *
 *   pnpm --filter @bt/api admin:create -- admin admin@example.com "dev-password-123"
 *   pnpm --filter @bt/api dev            # in another terminal
 *   pnpm --filter @bt/api seed:dev
 */
import 'dotenv/config';

const API = process.env.SEED_API ?? 'http://localhost:3000/v1';
const ADMIN = { username: process.env.SEED_ADMIN ?? 'admin', password: process.env.SEED_ADMIN_PASSWORD ?? 'dev-password-123' };
if (/prod/i.test(process.env.NODE_ENV ?? '')) throw new Error('seed-dev refuses to run in production');

async function call<T = any>(path: string, token: string | null, body?: unknown, method?: string, attempt = 0): Promise<T> {
  const r = await fetch(API + path, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (r.status === 429 && attempt < 10) {
    await new Promise((res) => setTimeout(res, 10_000)); // rate-limited: wait for the window
    return call<T>(path, token, body, method, attempt + 1);
  }
  const text = await r.text();
  if (!r.ok) throw new Error(`${method ?? 'POST'} ${path} → ${r.status} ${text}`);
  return text ? JSON.parse(text) : (undefined as T);
}

const NAMES = ['أمين بوزيد', 'سارة بن علي', 'يوسف مرابط', 'ليلى حمادي', 'كريم سعيدي', 'نسرين بلقاسم', 'رياض عيساوي', 'هدى زروقي', 'مراد بن يحيى', 'إيمان قاسمي', 'سفيان طالبي', 'رانيا بوعلام', 'عادل منصوري', 'وفاء شريف', 'بلال حداد', 'خديجة عمراني', 'زكريا بوشامة', 'ملاك سليماني'];
const RECEIPT = (i: number) => `https://picsum.photos/seed/receipt${i}/640/900`;

async function main() {
  const admin = (await call<{ accessToken: string }>('/admin/auth/login', null, ADMIN)).accessToken;

  const courses = [];
  for (const c of [
    { title: 'أساسيات التداول', author: 'ف. بن عمر', price: 4000, episodes: 24, totalHours: 9 },
    { title: 'التسويق عبر فيسبوك', author: 'س. حمدي', price: 6000, episodes: 18, totalHours: 7 },
    { title: 'إدارة المال الشخصي', author: 'م. بلعيد', price: 3500, episodes: 12, totalHours: 4 },
    { title: 'التجارة الإلكترونية من الصفر', author: 'ن. شريفي', price: 12000, episodes: 40, totalHours: 16 },
  ]) {
    courses.push(
      await call('/admin/courses', admin, {
        ...c,
        description: 'دورة عملية بالدارجة والعربية مع تمارين بعد كل حلقة.',
        imageUrl: `https://picsum.photos/seed/${encodeURIComponent(c.title)}/800/500`,
        contentUrl: 'https://example.com/course-content',
        rating: 4.5,
        category: 'أعمال',
      }),
    );
  }
  const products = [];
  for (const p of [
    { title: 'حذاء رياضي', category: 'رياضة', price: 4500, shoeSizes: ['40', '41', '42', '43'], colors: ['أسود', 'أبيض'], stock: 25 },
    { title: 'ساعة يد كلاسيكية', category: 'إكسسوارات', price: 7000, colors: ['فضي', 'ذهبي'], stock: 8 },
    { title: 'حقيبة ظهر', category: 'سفر', price: 3200, colors: ['رمادي'], stock: null },
  ]) {
    products.push(
      await call('/admin/products', admin, {
        sizes: [],
        shoeSizes: [],
        ...p,
        description: 'منتج أصلي مع ضمان، التوصيل لكل الولايات.',
        images: [`https://picsum.photos/seed/${encodeURIComponent(p.title)}/800/800`],
        rating: 4.2,
      }),
    );
  }

  // A tree: a root with three branches, each 4-6 deep.
  const users: { id: string; token: string; phone: string }[] = [];
  let phone = 550100000;
  const register = async (name: string, sponsor: string | null) => {
    await new Promise((r) => setTimeout(r, 6500)); // stay under the 10/min/IP auth rate limit
    const ph = `0${++phone}`;
    const body = { username: name, phone: ph, password: 'password123', ...(sponsor ? { sponsorCode: sponsor } : {}) };
    // register returns tokens; only the root (no sponsor) is created by the admin and logs in once
    const r = sponsor
      ? await call('/auth/register', null, body)
      : { user: await call('/admin/users', admin, { ...body, sponsorCode: null }), accessToken: null };
    const token = r.accessToken ?? (await call('/auth/login', null, { phone: ph, password: 'password123' })).accessToken;
    const u = { id: r.user.id as string, token: token as string, phone: ph };
    users.push(u);
    return u;
  };
  const root = await register('مؤسس الشبكة', null);
  let k = 0;
  const branches: string[][] = [];
  for (let b = 0; b < 3; b++) {
    let sponsor = root.id;
    const chain: string[] = [];
    for (let d = 0; d < 4 + b; d++) {
      const u = await register(NAMES[k++ % NAMES.length]!, sponsor);
      chain.push(u.id);
      sponsor = u.id;
    }
    branches.push(chain);
  }
  const tok = (id: string) => users.find((u) => u.id === id)!.token;
  const buy = (id: string, items: unknown[], receipt: number) =>
    call('/me/orders', tok(id), { items, receiptUrl: RECEIPT(receipt), shippingAddress: 'حي 500 مسكن، عمارة 12، وهران' });

  // Everyone in the upper part of the tree buys a course top-down and gets approved (pays upline).
  let r = 0;
  const approveAll = async (res: any) => {
    for (const o of res.orders) await call(`/admin/orders/${o.id}/approve`, admin, {});
  };
  await approveAll(await buy(root.id, [{ track: 'COURSE', courseId: courses[3].id }, { track: 'PRODUCT', productId: products[2].id, quantity: 1, color: 'رمادي' }], r++));
  for (const chain of branches) {
    for (const [i, id] of chain.entries()) {
      if (i >= chain.length - 1) continue; // leave the last of each branch for pending orders
      const c = courses[i % courses.length];
      await approveAll(await buy(id, [{ track: 'COURSE', courseId: c.id }], r++));
    }
  }
  // Pending queue: last member of each branch, plus a product order with options.
  for (const chain of branches) await buy(chain[chain.length - 1]!, [{ track: 'COURSE', courseId: courses[0].id }], r++);
  await buy(branches[0]![1]!, [{ track: 'PRODUCT', productId: products[0].id, quantity: 2, shoeSize: '42', color: 'أسود' }], r++);
  await buy(branches[2]![2]!, [{ track: 'COURSE', courseId: courses[3].id }, { track: 'PRODUCT', productId: products[1].id, quantity: 1, color: 'فضي' }], r++);
  // One rejected order.
  const rej = await buy(branches[1]![0]!, [{ track: 'COURSE', courseId: courses[1].id }], r++);
  await call(`/admin/orders/${rej.orders[0].id}/reject`, admin, { reason: 'المبلغ في الإيصال لا يطابق مبلغ الطلب.' });

  // Withdrawals in each state.
  const bank = (name: string) => ({ fullName: name, ripNumber: '0079999900' + String(Math.floor(Math.random() * 1e10)).padStart(10, '0'), ripKey: '42', address: 'وهران' });
  const w1 = await call('/me/withdrawals', root.token, { ...bank('مؤسس الشبكة'), amount: 1500 });
  const w2 = await call('/me/withdrawals', tok(branches[0]![0]!), { ...bank('أمين بوزيد'), amount: 1000 });
  await call(`/admin/withdrawals/${w2.id}/approve`, admin, {});
  await call('/me/withdrawals', tok(branches[1]![0]!), { ...bank('يوسف مرابط'), amount: 1000 }).catch(() => null);
  void w1;

  const v = await call('/admin/ledger/verify', admin);
  console.log(`seeded ${users.length} members, ${courses.length} courses, ${products.length} products; ledger mismatches: ${v.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
