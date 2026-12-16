import { createSignal, For, Show, type JSX } from 'solid-js';
import { A } from '@solidjs/router';
import { t, errText } from '../lib/i18n';
import { da, n } from '../lib/fmt';
import { ApiError } from '../lib/api';
import { ICopy, ICheck } from './icons';

/** Lazy image with a fixed box so the layout never jumps. */
export function Img(p: { src?: string | null; alt: string; eager?: boolean; sizes?: string }) {
  const [broken, setBroken] = createSignal(false);
  return (
    <Show when={p.src && !broken()} fallback={<div class="skel" style={{ width: '100%', height: '100%', animation: 'none' }} />}>
      <img
        src={p.src!}
        alt={p.alt}
        loading={p.eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchpriority={p.eager ? 'high' : 'auto'}
        onError={() => setBroken(true)}
      />
    </Show>
  );
}

export function Price(p: { value: number; large?: boolean }) {
  return (
    <span class={`tag num${p.large ? ' tag-lg' : ''}`}>
      {n(p.value)} <small>{t('common.da')}</small>
    </span>
  );
}

export function Status(p: { s: string }) {
  return <span class={`badge b-${p.s}`}>{t(`status.${p.s}` as never)}</span>;
}

export function Loading(p: { rows?: number; h?: number }) {
  return (
    <div style={{ display: 'grid', gap: '10px' }} aria-busy="true" aria-label={t('common.loading')}>
      <For each={Array.from({ length: p.rows ?? 3 })}>{() => <div class="skel" style={{ height: `${p.h ?? 64}px` }} />}</For>
    </div>
  );
}

export function ErrorBox(p: { error: unknown; retry?: () => void }) {
  const code = () => (p.error instanceof ApiError ? p.error.code : undefined);
  return (
    <div class="empty">
      <p>{code() && code() !== 'NETWORK' && !code()!.startsWith('HTTP_') ? errText(code()) : t('common.error')}</p>
      <Show when={p.retry}>
        <button class="btn btn-ghost btn-sm" onClick={() => p.retry!()}>
          {t('common.retry')}
        </button>
      </Show>
    </div>
  );
}

export function Empty(p: { text: string; children?: JSX.Element }) {
  return (
    <div class="empty">
      <p>{p.text}</p>
      {p.children}
    </div>
  );
}

export function FormError(p: { error: unknown }) {
  const msg = () => {
    const e = p.error;
    if (!e) return '';
    if (e instanceof ApiError) return errText(e.code);
    return t('err.default');
  };
  return (
    <Show when={p.error}>
      <div class="alert alert-error" role="alert">
        {msg()}
      </div>
    </Show>
  );
}

/** Field-level message from a VALIDATION_ERROR response. */
export const fieldError = (e: unknown, field: string) =>
  e instanceof ApiError ? e.issues?.find((i) => i.path[0] === field)?.message : undefined;

export function CopyButton(p: { text: string; label?: string }) {
  const [ok, setOk] = createSignal(false);
  return (
    <button
      type="button"
      class="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(p.text);
          setOk(true);
          setTimeout(() => setOk(false), 1600);
        } catch {}
      }}
    >
      <Show when={ok()} fallback={<ICopy size={16} />}>
        <ICheck size={16} />
      </Show>
      {ok() ? t('copied') : (p.label ?? t('copy'))}
    </button>
  );
}

const [toastMsg, setToastMsg] = createSignal<{ text: string; href?: string; cta?: string } | null>(null);
let toastTimer: number | undefined;
export function toast(text: string, href?: string, cta?: string) {
  setToastMsg({ text, href, cta });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => setToastMsg(null), 3200);
}
export function Toaster() {
  return (
    <Show when={toastMsg()}>
      {(m) => (
        <div class="toast" role="status">
          <span>{m().text}</span>
          <Show when={m().href}>
            <A href={m().href!} onClick={() => setToastMsg(null)}>
              {m().cta}
            </A>
          </Show>
        </div>
      )}
    </Show>
  );
}

export const Money = (p: { v: number; class?: string }) => <span class={`num ${p.class ?? ''}`}>{da(p.v)}</span>;
