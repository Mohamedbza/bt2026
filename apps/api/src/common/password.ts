import * as argon2 from 'argon2';
import * as bcrypt from 'bcryptjs';

export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

/** Verifies argon2 (new) or bcrypt (migrated legacy) hashes. needsRehash → caller upgrades to argon2. */
export async function verifyPassword(hash: string, plain: string): Promise<{ ok: boolean; needsRehash: boolean }> {
  if (hash.startsWith('$argon2')) return { ok: await argon2.verify(hash, plain), needsRehash: false };
  if (/^\$2[aby]\$/.test(hash)) {
    const ok = await bcrypt.compare(plain, hash);
    return { ok, needsRehash: ok };
  }
  return { ok: false, needsRehash: false };
}

/** Constant-ish time dummy verify so unknown accounts take as long as known ones. */
const DUMMY = '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRzb21lc2FsdA$0Fq8y7m6Yp5o2CqYyqkqkqkqkqkqkqkqkqkqkqkqkqk';
export const dummyVerify = (plain: string) => argon2.verify(DUMMY, plain).catch(() => false);
