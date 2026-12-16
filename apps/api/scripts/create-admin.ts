/**
 * Create (or reset) a super admin.
 *   pnpm --filter @bt/api admin:create -- <username> <email> <password>
 */
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/common/password';

async function main() {
  const [username, email, password] = process.argv.slice(2).filter((a) => a !== '--');
  if (!username || !email || !password || password.length < 12) {
    console.error('usage: create-admin <username> <email> <password(min 12 chars)>');
    process.exit(1);
  }
  const prisma = new PrismaClient();
  const passwordHash = await hashPassword(password);
  const a = await prisma.admin.upsert({
    where: { username },
    create: { username, email: email.toLowerCase(), passwordHash, role: 'SUPER_ADMIN' },
    update: { passwordHash, role: 'SUPER_ADMIN', active: true },
  });
  console.log(`super admin ready: ${a.username} (${a.id})`);
  await prisma.$disconnect();
}
void main();
