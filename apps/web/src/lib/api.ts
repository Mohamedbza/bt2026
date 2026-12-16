import { createSignal } from 'solid-js';
import type { Me } from './types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/v1';
const KEY = 'bt.web.session';

export interface Session {
  user: Pick<Me, 'id' | 'username'>;
  accessToken: string;
  refreshToken: string;
}

function load(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}
const [session, setSessionSignal] = createSignal<Session | null>(load());
export { session };
export const loggedIn = () => !!session();

export function setSession(v: Session | null) {
  setSessionSignal(v);
  if (v) localStorage.setItem(KEY, JSON.stringify(v));
  else localStorage.removeItem(KEY);
}
window.addEventListener('storage', (e) => e.key === KEY && setSessionSignal(load()));

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public issues?: { path: (string | number)[]; message: string }[],
    public data?: Record<string, unknown>,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const rt = session()?.refreshToken;
  if (!rt) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!r.ok) {
        setSession(null);
        return false;
      }
      const t = await r.json();
      const s = session();
      if (s) setSession({ ...s, accessToken: t.accessToken, refreshToken: t.refreshToken });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null));
    }
  })();
  return refreshing;
}

function url(path: string, query?: Query) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return `${BASE}${path}${s ? `?${s}` : ''}`;
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; query?: Query } = {},
  retried = false,
): Promise<T> {
  const token = session()?.accessToken;
  let res: Response;
  try {
    res = await fetch(url(path, opts.query), {
      method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error');
  }
  if (res.status === 401 && token && !retried && (await refresh())) return api<T>(path, opts, true);
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    if (res.status === 401 && token) setSession(null);
    const code = res.status === 429 ? 'RATE_LIMITED' : (e.code ?? `HTTP_${res.status}`);
    throw new ApiError(res.status, code, e.message ?? res.statusText, e.issues, e);
  }
  if (res.status === 204 || res.status === 202) return undefined as T;
  return res.json() as Promise<T>;
}

export const get = <T>(path: string, query?: Query) => api<T>(path, { query });
export const post = <T>(path: string, body: unknown = {}) => api<T>(path, { method: 'POST', body });
export const patch = <T>(path: string, body: unknown) => api<T>(path, { method: 'PATCH', body });

interface AuthResponse {
  user: Me;
  accessToken: string;
  refreshToken: string;
}
function startSession(r: AuthResponse) {
  setSession({ user: { id: r.user.id, username: r.user.username }, accessToken: r.accessToken, refreshToken: r.refreshToken });
  return r.user;
}
export const login = async (phone: string, password: string) => startSession(await post<AuthResponse>('/auth/login', { phone, password }));
export const register = async (b: { username: string; phone: string; email?: string; password: string; sponsorCode: string }) =>
  startSession(await post<AuthResponse>('/auth/register', b));
export async function logout() {
  const rt = session()?.refreshToken;
  setSession(null);
  if (rt) await post('/auth/logout', { refreshToken: rt }).catch(() => {});
}

/** Direct upload to R2 with a presigned PUT. Returns the stored URL. */
export async function upload(file: File, purpose: 'receipt' | 'avatar') {
  const s = await post<{ uploadUrl: string; headers: Record<string, string>; url: string }>('/uploads/sign', {
    purpose,
    contentType: file.type,
    size: file.size,
  });
  let r: Response;
  try {
    r = await fetch(s.uploadUrl, { method: 'PUT', headers: s.headers, body: file });
  } catch {
    throw new ApiError(0, 'UPLOAD_FAILED', 'Upload failed');
  }
  if (!r.ok) throw new ApiError(r.status, 'UPLOAD_FAILED', 'Upload failed');
  return s.url;
}
