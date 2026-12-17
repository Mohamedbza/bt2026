import type { Admin } from './types';
import { session, setSession, clearSession } from './session';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public issues?: { path: (string | number)[]; message: string }[],
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;
interface Opts {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** return the raw Response (downloads) */
  raw?: boolean;
}

let refreshing: Promise<boolean> | null = null;

async function refresh(): Promise<boolean> {
  const rt = session()?.refreshToken;
  if (!rt) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/admin/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!r.ok) {
        clearSession();
        return false;
      }
      const t = await r.json();
      setSession((s) => (s ? { ...s, accessToken: t.accessToken, refreshToken: t.refreshToken } : s));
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

export async function api<T = unknown>(path: string, opts: Opts = {}, retried = false): Promise<T> {
  const token = session()?.accessToken;
  const res = await fetch(url(path, opts.query), {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  if (res.status === 401 && token && !retried && (await refresh())) return api<T>(path, opts, true);
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    if (res.status === 401) clearSession();
    throw new ApiError(res.status, e.code ?? `HTTP_${res.status}`, e.message ?? res.statusText, e.issues);
  }
  if (opts.raw) return res as T;
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const get = <T>(path: string, query?: Query) => api<T>(path, { query });
export const post = <T>(path: string, body: unknown = {}) => api<T>(path, { method: 'POST', body });
export const patch = <T>(path: string, body: unknown) => api<T>(path, { method: 'PATCH', body });
export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' });

export async function login(username: string, password: string, otp?: string) {
  const r = await api<{ admin: Admin; accessToken: string; refreshToken: string }>('/admin/auth/login', {
    method: 'POST',
    body: { username, password, ...(otp ? { otp } : {}) },
  });
  setSession({ admin: r.admin, accessToken: r.accessToken, refreshToken: r.refreshToken });
}

export async function logout() {
  const rt = session()?.refreshToken;
  if (rt) await api('/admin/auth/logout', { method: 'POST', body: { refreshToken: rt } }).catch(() => {});
  clearSession();
}

const MAX_UPLOAD = 10 * 1024 * 1024;

/** Direct upload to Cloudflare R2 with a presigned PUT from the API. Returns the file's public URL. */
export async function upload(file: File, purpose: 'product' | 'course' | 'avatar') {
  if (file.size > MAX_UPLOAD) throw new ApiError(400, 'FILE_TOO_LARGE', 'الملف أكبر من 10 ميغابايت');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new ApiError(400, 'INVALID_FILE_TYPE', 'الصيغ المقبولة: JPG، PNG، WEBP');
  }
  const s = await post<{ uploadUrl: string; headers: Record<string, string>; url: string }>('/admin/uploads/sign', {
    purpose,
    contentType: file.type,
    size: file.size,
  });
  const r = await fetch(s.uploadUrl, { method: 'PUT', headers: s.headers, body: file });
  if (!r.ok) throw new ApiError(r.status, 'UPLOAD_FAILED', 'فشل رفع الملف');
  return s.url;
}


