import { createSignal } from 'solid-js';
import type { Admin } from './types';

interface Session {
  admin: Admin;
  accessToken: string;
  refreshToken: string;
}
const KEY = 'bt.admin.session';

function load(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

const [session, set] = createSignal<Session | null>(load());

export { session };
export function setSession(v: Session | null | ((s: Session | null) => Session | null)) {
  const next = typeof v === 'function' ? v(session()) : v;
  set(next);
  if (next) localStorage.setItem(KEY, JSON.stringify(next));
  else localStorage.removeItem(KEY);
}
export const clearSession = () => setSession(null);

export const role = () => session()?.admin.role;
/** SUPER_ADMIN and ADMIN can act; VIEWER only reads. */
export const canWrite = () => role() === 'SUPER_ADMIN' || role() === 'ADMIN';
export const isSuper = () => role() === 'SUPER_ADMIN';

// keep tabs in sync (logout in one tab logs out all)
window.addEventListener('storage', (e) => {
  if (e.key === KEY) set(load());
});
