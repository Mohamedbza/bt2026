import { Icon, type IconName } from './icons';
import { createEffect, createSignal, For, JSX, onCleanup, Show, splitProps } from 'solid-js';
import { Portal } from 'solid-js/web';
import { n } from '../lib/fmt';
import { errorText, ORDER_STATUS, WITHDRAWAL_STATUS } from '../lib/labels';
import type { OrderStatus, Tier, WithdrawalStatus } from '../lib/types';

/* ---------- toasts ---------- */
type Toast = { id: number; text: string; kind: 'ok' | 'error' };
const [toasts, setToasts] = createSignal<Toast[]>([]);
let seq = 0;
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const id = ++seq;
  setToasts((t) => [...t, { id, text, kind }]);
  setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
}
export const toastError = (e: unknown) => toast(errorText(e), 'error');
export function Toasts() {
  return (
    <div class="toasts" role="status" aria-live="polite">
      <For each={toasts()}>{(t) => <div class={`toast ${t.kind}`}>{t.text}</div>}</For>
    </div>
  );
}

/* ---------- dialog ---------- */
export function Modal(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: JSX.Element;
  children: JSX.Element;
  footer?: JSX.Element;
  wide?: boolean;
}) {
  let el!: HTMLDialogElement;
  createEffect(() => {
    if (props.open && !el.open) el.showModal();
    if (!props.open && el.open) el.close();
  });
  return (
    <Portal>
      <dialog ref={el} class={`modal ${props.wide ? 'wide' : ''}`} onClose={() => props.onClose()} onCancel={(e) => (e.preventDefault(), props.onClose())}>
        <Show when={props.open}>
          <div class="modal-head">
            <h2>{props.title}</h2>
            <Show when={props.description}>
              <p>{props.description}</p>
            </Show>
          </div>
          <div class="modal-body">{props.children}</div>
          <Show when={props.footer}>
            <div class="modal-foot">{props.footer}</div>
          </Show>
        </Show>
      </dialog>
    </Portal>
  );
}

/** A modal form with one submit action. Handles pending + error state. */
export function FormModal(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: JSX.Element;
  submitLabel: string;
  danger?: boolean;
  wide?: boolean;
  disabled?: boolean;
  onSubmit: () => Promise<unknown>;
  children: JSX.Element;
}) {
  const [busy, setBusy] = createSignal(false);
  const [err, setErr] = createSignal<string | null>(null);
  createEffect(() => props.open && setErr(null));
  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await props.onSubmit();
      props.onClose();
    } catch (x) {
      setErr(errorText(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={props.open} onClose={props.onClose} title={props.title} description={props.description} wide={props.wide}>
      <form class="stack" style={{ '--gap': '14px' }} onSubmit={submit}>
        {props.children}
        <Show when={err()}>
          <div class="notice error" role="alert">
            {err()}
          </div>
        </Show>
        <div class="row" style={{ 'padding-top': '4px' }}>
          <button class={`btn ${props.danger ? 'btn-danger-solid' : 'btn-primary'}`} disabled={busy() || props.disabled}>
            {busy() ? 'جارٍ التنفيذ…' : props.submitLabel}
          </button>
          <button type="button" class="btn btn-ghost" onClick={props.onClose}>
<Icon name="x" />
            إلغاء
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- small pieces ---------- */
export function Field(props: { label: string; hint?: JSX.Element; children: JSX.Element }) {
  return (
    <label class="field">
      <span>{props.label}</span>
      {props.children}
      <Show when={props.hint}>
        <small>{props.hint}</small>
      </Show>
    </label>
  );
}

export function Money(props: { v: number | null | undefined; sign?: boolean; class?: string }) {
  const v = () => props.v ?? 0;
  return (
    <span class={`money num ${props.sign ? (v() > 0 ? 'in' : v() < 0 ? 'out' : '') : ''} ${props.class ?? ''}`}>
      <bdi dir="ltr">
        {props.sign && v() > 0 ? '+' : ''}
        {props.sign && v() < 0 ? '−' : ''}
        {n(Math.abs(v()))}
      </bdi>{' '}
      دج
    </span>
  );
}

export function RankBadge(props: { tier: Tier; name?: string; manual?: boolean }) {
  return (
    <span class={`rank ${props.tier}`} title={props.manual ? 'رتبة حددها مشرف' : undefined}>
      {props.name ?? props.tier}
      {props.manual ? ' ✎' : ''}
    </span>
  );
}

const ORDER_PILL = { PENDING: 'wait', APPROVED: 'ok', REJECTED: 'bad', CANCELLED: 'off' } as const;
export const OrderPill = (p: { s: OrderStatus }) => <span class={`pill ${ORDER_PILL[p.s]}`}>{ORDER_STATUS[p.s]}</span>;
const W_PILL = { PENDING: 'wait', APPROVED: 'wait', PAID: 'ok', REJECTED: 'bad' } as const;
export const WithdrawalPill = (p: { s: WithdrawalStatus }) => <span class={`pill ${W_PILL[p.s]}`}>{WITHDRAWAL_STATUS[p.s]}</span>;

export function Tabs<T extends string>(props: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div class="tabs" role="tablist" aria-label={props.label}>
      <For each={props.items}>
        {(t) => (
          <button role="tab" type="button" aria-selected={props.value === t.value} onClick={() => props.onChange(t.value)}>
            {t.label}
            <Show when={t.count}>
              <span class="count num">{n(t.count)}</span>
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}

export function Search(props: { value: string; onInput: (v: string) => void; placeholder: string }) {
  let t: ReturnType<typeof setTimeout>;
  onCleanup(() => clearTimeout(t));
  return (
    <label class="search">
      <span class="sr-only">{props.placeholder}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        class="input"
        type="search"
        value={props.value}
        placeholder={props.placeholder}
        onInput={(e) => {
          clearTimeout(t);
          const v = e.currentTarget.value;
          t = setTimeout(() => props.onInput(v), 250);
        }}
      />
    </label>
  );
}

export function Pager(props: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = () => Math.max(1, Math.ceil(props.total / props.pageSize));
  return (
    <Show when={props.total > props.pageSize}>
      <div class="pager">
        <span>
          <span class="num">{n((props.page - 1) * props.pageSize + 1)}</span>–<span class="num">{n(Math.min(props.page * props.pageSize, props.total))}</span> من{' '}
          <span class="num">{n(props.total)}</span>
        </span>
        <div class="row" style={{ '--gap': '6px' }}>
          <button class="btn btn-sm" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
<Icon name="prev" />
            السابق
          </button>
          <span class="num ltr">
            {props.page} / {pages()}
          </span>
          <button class="btn btn-sm" disabled={props.page >= pages()} onClick={() => props.onPage(props.page + 1)}>
<Icon name="next" />
            التالي
          </button>
        </div>
      </div>
    </Show>
  );
}

export function Empty(props: { title: string; icon?: IconName; children?: JSX.Element }) {
  return (
    <div class="empty">
      <span class="empty-ic">
        <Icon name={props.icon ?? 'check'} size={24} />
      </span>
      <b>{props.title}</b>
      {props.children}
    </div>
  );
}

export function Loading(props: { rows?: number }) {
  return (
    <div class="stack panel-pad" aria-busy="true" aria-label="جارٍ التحميل">
      <For each={Array.from({ length: props.rows ?? 4 })}>{() => <div class="skeleton" style={{ height: '18px' }} />}</For>
    </div>
  );
}

export function ErrorBox(props: { error: unknown; retry?: () => void }) {
  return (
    <div class="notice error row spread" role="alert">
      <span>{errorText(props.error)}</span>
      <Show when={props.retry}>
        <button class="btn btn-sm" onClick={() => props.retry!()}>
<Icon name="refresh" />
          إعادة المحاولة
        </button>
      </Show>
    </div>
  );
}

export function Lightbox(props: { src: string | null; onClose: () => void }) {
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
  createEffect(() => {
    if (props.src) window.addEventListener('keydown', onKey);
    else window.removeEventListener('keydown', onKey);
  });
  onCleanup(() => window.removeEventListener('keydown', onKey));
  return (
    <Show when={props.src}>
      <Portal>
        <div class="lightbox" onClick={() => props.onClose()} role="dialog" aria-label="الإيصال بالحجم الكامل">
          <img src={props.src!} alt="" />
        </div>
      </Portal>
    </Show>
  );
}

export function Copy(props: { text: string; label?: string }) {
  const [done, setDone] = createSignal(false);
  return (
    <button
      type="button"
      class="btn btn-ghost btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(props.text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
<Icon name="copy" />
      {done() ? 'نُسخ ✓' : (props.label ?? 'نسخ')}
    </button>
  );
}

export function Input(p: JSX.InputHTMLAttributes<HTMLInputElement>) {
  const [local, rest] = splitProps(p, ['class']);
  return <input class={`input ${local.class ?? ''}`} {...rest} />;
}
