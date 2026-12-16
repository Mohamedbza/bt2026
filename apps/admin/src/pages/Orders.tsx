import { Icon } from '../components/icons';
import { colorName, swatch } from '../lib/colors';
import { A, useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/solid-query';
import { createEffect, createSignal, For, Match, onCleanup, Show, Switch } from 'solid-js';
import Ladder from '../components/Ladder';
import { Empty, ErrorBox, FormModal, Lightbox, Loading, Money, OrderPill, Pager, RankBadge, Search, Tabs, toast, toastError } from '../components/ui';
import { get, post } from '../lib/api';
import { ago, da, dateTime, n } from '../lib/fmt';
import { ORDER_STATUS, TIER, TRACK, TRACKS } from '../lib/labels';
import { canWrite } from '../lib/session';
import type { Order, OrderStatus, Page, Preview, Tier, Track, UplineMember } from '../lib/types';

type Detail = Order & {
  user: { id: string; username: string; phone: string; rankCode: string; sponsorId: string | null };
  ledger: { userId: string; amount: number; level: number | null; rateBp: number | null; type: string; user: { username: string; rankCode: string } }[];
  checkoutSiblings: { id: string; itemTitle: string; total: number; status: OrderStatus }[];
};

const REJECT_REASONS = [
  'الإيصال غير واضح أو مقصوص.',
  'المبلغ في الإيصال لا يطابق مبلغ الطلب.',
  'لم يصل التحويل إلى حساب المنصة.',
  'هذا الإيصال استُعمل في طلب سابق.',
];
const PAGE_SIZE = 30;

/** Desktop shows the queue and the open order side by side; phones show one at a time. */
const wideQuery = window.matchMedia('(min-width: 1024px)');
const [wide, setWide] = createSignal(wideQuery.matches);
wideQuery.addEventListener('change', (e) => setWide(e.matches));

/** Ignore shortcuts while typing, in dialogs, or with modifier keys. */
const typing = (e: KeyboardEvent) =>
  e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof Element && !!e.target.closest('input, textarea, select, dialog'));

export default function Orders() {
  const [params, setParams] = useSearchParams<{ status?: string; track?: string; q?: string; page?: string; id?: string }>();
  const status = () => (params.status ?? 'PENDING') as OrderStatus | 'ALL';
  const page = () => Number(params.page ?? 1);
  const qc = useQueryClient();

  const list = createQuery(() => ({
    queryKey: ['orders', status(), params.track, params.q, page()],
    queryFn: () =>
      get<Page<Order & { user: { id: string; username: string; phone: string; rankCode: string } }>>('/admin/orders', {
        status: status() === 'ALL' ? undefined : status(),
        track: params.track,
        q: params.q,
        page: page(),
        pageSize: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
    refetchInterval: status() === 'PENDING' ? 30_000 : false,
  }));

  const items = () => list.data?.items ?? [];
  const selectedId = () => params.id ?? (wide() ? items()[0]?.id : undefined);
  // on phones each opened order is a history entry, so the system back button returns to the list
  const select = (id: string | undefined) => setParams({ id }, { replace: wide() || !id });

  // keyboard: J / ↓ next, K / ↑ previous, R reject
  const [rejecting, setRejecting] = createSignal(false);
  const move = (d: number) => {
    const i = items().findIndex((o) => o.id === selectedId());
    const next = items()[Math.max(0, Math.min(items().length - 1, i + d))];
    if (next) {
      select(next.id);
      document.querySelector(`[data-order="${next.id}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (typing(e)) return;
    if (e.key === 'j' || e.key === 'ArrowDown') (e.preventDefault(), move(1));
    if (e.key === 'k' || e.key === 'ArrowUp') (e.preventDefault(), move(-1));
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));

  /** After a decision, go to the next order in the queue (the decided one leaves the PENDING list). */
  const afterDecision = async (id: string) => {
    const i = items().findIndex((o) => o.id === id);
    const next = items()[i + 1] ?? items()[i - 1];
    await Promise.all([qc.invalidateQueries({ queryKey: ['orders'] }), qc.invalidateQueries({ queryKey: ['order', id] }), qc.invalidateQueries({ queryKey: ['dashboard'] })]);
    select(status() === 'PENDING' ? next?.id : id);
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1>الطلبات</h1>
          <p>قارن الإيصال بالمبلغ، راجع من سيربح، ثم قرّر. الأقدم أولاً.</p>
        </div>
        <div class="row">
          <Search value={params.q ?? ''} onInput={(q) => setParams({ q: q || undefined, page: undefined, id: undefined })} placeholder="اسم، هاتف، رمز العضو أو المنتج" />
          <select class="select" style={{ width: 'auto' }} value={params.track ?? ''} onChange={(e) => setParams({ track: e.currentTarget.value || undefined, page: undefined, id: undefined })} aria-label="المسار">
            <option value="">الدورات والمنتجات</option>
            <option value="COURSE">{TRACKS.COURSE}</option>
            <option value="PRODUCT">{TRACKS.PRODUCT}</option>
          </select>
        </div>
      </div>

      <div style={{ 'margin-bottom': '14px' }}>
        <Tabs
          label="حالة الطلب"
          value={status()}
          onChange={(s) => setParams({ status: s === 'PENDING' ? undefined : s, page: undefined, id: undefined })}
          items={[
            { value: 'PENDING', label: ORDER_STATUS.PENDING },
            { value: 'APPROVED', label: ORDER_STATUS.APPROVED },
            { value: 'REJECTED', label: ORDER_STATUS.REJECTED },
            { value: 'CANCELLED', label: ORDER_STATUS.CANCELLED },
            { value: 'ALL', label: 'الكل' },
          ]}
        />
      </div>

      <Show when={!list.isError} fallback={<ErrorBox error={list.error} retry={() => list.refetch()} />}>
        <Show when={list.data} fallback={<Loading rows={8} />}>
          <Show
            when={items().length}
            fallback={
              <div class="panel">
                <Empty title={status() === 'PENDING' && !params.q ? 'لا طلبات تنتظر المراجعة' : 'لا توجد طلبات بهذه المعايير'}>
                  {status() === 'PENDING' && !params.q ? 'ستظهر الطلبات الجديدة هنا تلقائياً.' : 'غيّر البحث أو الحالة.'}
                </Empty>
              </div>
            }
          >
            <div class="triage">
              <Show when={wide() || !selectedId()}>
              <div class="panel">
                <nav class="queue" aria-label="قائمة الطلبات">
                  <For each={items()}>
                    {(o) => (
                      <button data-order={o.id} aria-current={o.id === selectedId()} onClick={() => select(o.id)}>
                        <span class="q-title">{o.user.username}</span>
                        <Money v={o.total} />
                        <span class="q-sub">
                          <span>
                            {TRACK[o.track]}: {o.itemTitle}
                            {o.quantity > 1 ? ` ×${o.quantity}` : ''}
                          </span>
                          <span class="faint">{status() === 'ALL' ? ORDER_STATUS[o.status] : ago(o.createdAt)}</span>
                        </span>
                      </button>
                    )}
                  </For>
                </nav>
                <Pager page={page()} pageSize={PAGE_SIZE} total={list.data!.total} onPage={(p) => setParams({ page: p, id: undefined })} />
                <p class="faint small kbd-hint" style={{ padding: '10px 16px' }}>
                  تنقّل بالأسهم أو <kbd>J</kbd> <kbd>K</kbd>
                </p>
              </div>
              </Show>
              <Show when={selectedId()} keyed>
                {(id) => (
                  <div>
                    <button type="button" class="btn btn-ghost btn-sm back" onClick={() => history.length > 1 && params.id ? history.back() : select(undefined)}>
                      → كل الطلبات ({n(list.data!.total)})
                    </button>
                    <OrderView id={id} onDecided={afterDecision} rejecting={rejecting()} setRejecting={setRejecting} />
                  </div>
                )}
              </Show>
            </div>
          </Show>
        </Show>
      </Show>
    </>
  );
}

function OrderView(props: { id: string; onDecided: (id: string) => Promise<void>; rejecting: boolean; setRejecting: (v: boolean) => void }) {
  const detail = createQuery(() => ({ queryKey: ['order', props.id], queryFn: () => get<Detail>(`/admin/orders/${props.id}`) }));
  const pending = () => detail.data?.status === 'PENDING';
  const preview = createQuery(() => ({
    queryKey: ['order', props.id, 'preview'],
    queryFn: () => get<Preview>(`/admin/orders/${props.id}/preview`),
    enabled: pending(),
    staleTime: 0,
  }));
  const [zoom, setZoom] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [reason, setReason] = createSignal('');

  const onKey = (e: KeyboardEvent) => {
    if (typing(e)) return;
    if (e.key === 'r' && pending() && canWrite()) (e.preventDefault(), props.setRejecting(true));
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));
  createEffect(() => props.rejecting && setReason(''));

  const approve = async () => {
    setBusy(true);
    try {
      const r = await post<{ totalCommissions: number }>(`/admin/orders/${props.id}/approve`);
      toast(`تمت الموافقة. وُزِّعت ${da(r.totalCommissions)} عمولات.`);
      await props.onDecided(props.id);
    } catch (e) {
      toastError(e);
      await props.onDecided(props.id);
    } finally {
      setBusy(false);
    }
  };

  const ledgerRungs = (): UplineMember[] =>
    (detail.data?.ledger ?? []).map((l) => ({ userId: l.userId, username: l.user.username, rankCode: l.user.rankCode, level: l.level ?? 0, amount: l.amount, rateBp: l.rateBp ?? 0, reason: null }));

  return (
    <article class="panel" aria-live="polite">
      <Show when={!detail.isError} fallback={<div class="panel-pad"><ErrorBox error={detail.error} retry={() => detail.refetch()} /></div>}>
        <Show when={detail.data} fallback={<Loading rows={10} />}>
          {(o) => {
            const checkoutTotal = () => o().total + o().checkoutSiblings.reduce((s, x) => s + x.total, 0);
            return (
              <>
                <header class="order-head">
                  <div class="stack" style={{ '--gap': '6px' }}>
                    <div class="row">
                      <OrderPill s={o().status} />
                      <span class="pill plain">{TRACK[o().track]}</span>
                    </div>
                    <h2>
                      {o().itemTitle}
                      {o().quantity > 1 ? ` ×${o().quantity}` : ''}
                    </h2>
                    <div class="row small muted">
                      <A href={`/members/${o().user.id}`} class="cell-title" style={{ color: 'var(--ink)' }}>
                        {o().user.username}
                      </A>
                      <span class="ltr">{o().user.id}</span>
                      <span class="ltr">{o().user.phone}</span>
                    </div>
                  </div>
                  <dl class="bill">
                    <dt>
                      السعر{o().quantity > 1 ? ` (${n(o().quantity)} × ${da(o().unitPrice)})` : ''}
                    </dt>
                    <dd>{da(o().unitPrice * o().quantity)}</dd>
                    <Show when={o().activationFee}>
                      <dt>رسوم التفعيل (سنة)</dt>
                      <dd>{da(o().activationFee)}</dd>
                    </Show>
                    <dt class="total">المطلوب في الإيصال</dt>
                    <dd class="total">{da(o().total)}</dd>
                  </dl>
                </header>

                <Show when={o().checkoutSiblings.length}>
                  <div class="notice info" style={{ margin: '16px 22px 0' }}>
                    هذا الإيصال يغطي سلة من {o().checkoutSiblings.length + 1} طلبات بمجموع <b class="num">{da(checkoutTotal())}</b>. قارن الإيصال بهذا المجموع:
                    <ul style={{ margin: '6px 0 0', 'padding-inline-start': '20px' }}>
                      <For each={o().checkoutSiblings}>
                        {(s) => (
                          <li>
                            <A href={`/orders?status=ALL&id=${s.id}`}>{s.itemTitle}</A>: {da(s.total)} ({ORDER_STATUS[s.status]})
                          </li>
                        )}
                      </For>
                    </ul>
                  </div>
                </Show>

                <div class="order-body">
                  <div class="receipt">
                    <div class="section-title">إيصال الدفع</div>
                    <Show
                      when={!/\.pdf($|\?)/i.test(o().receiptUrl)}
                      fallback={
                        <a class="btn" href={o().receiptUrl} target="_blank" rel="noopener">
                          فتح الإيصال (PDF)
                        </a>
                      }
                    >
                      <button class="receipt-frame" onClick={() => setZoom(o().receiptUrl)} aria-label="تكبير الإيصال">
                        <img src={o().receiptUrl} alt="إيصال الدفع" loading="lazy" />
                      </button>
                    </Show>
                    <dl class="facts">
                      <dt>أُرسل</dt>
                      <dd>
                        {dateTime(o().createdAt)} <span class="faint">({ago(o().createdAt)})</span>
                      </dd>
                      <dt>الراعي</dt>
                      <dd>
                        <Show when={o().user.sponsorId} fallback="بدون راعٍ">
                          <A href={`/members/${o().user.sponsorId}`} class="ltr">
                            {o().user.sponsorId}
                          </A>
                        </Show>
                      </dd>
                      <Show when={o().color || o().size || o().shoeSize}>
                        <dt>الخيارات</dt>
                        <dd class="row" style={{ '--gap': '10px' }}>
                          <Show when={o().color}>
                            <span class="row" style={{ '--gap': '6px' }}>
                              <i class="dot" style={{ background: swatch(o().color!) ?? 'transparent' }} />
                              <bdi>{colorName(o().color!)}</bdi>
                            </span>
                          </Show>
                          <Show when={o().size}>
                            <span>المقاس {o().size}</span>
                          </Show>
                          <Show when={o().shoeSize}>
                            <span>مقاس الحذاء {o().shoeSize}</span>
                          </Show>
                        </dd>
                      </Show>
                      <Show when={o().shippingAddress}>
                        <dt>عنوان التوصيل</dt>
                        <dd>{o().shippingAddress}</dd>
                      </Show>
                      <Show when={o().reviewedAt}>
                        <dt>رُوجع</dt>
                        <dd>{dateTime(o().reviewedAt)}</dd>
                      </Show>
                      <Show when={o().rejectReason}>
                        <dt>سبب الرفض</dt>
                        <dd>{o().rejectReason}</dd>
                      </Show>
                    </dl>
                  </div>

                  <Switch>
                    <Match when={pending()}>
                      <Show when={!preview.isError} fallback={<div class="panel-pad"><ErrorBox error={preview.error} retry={() => preview.refetch()} /></div>}>
                        <Show when={preview.data} fallback={<Loading rows={8} />}>
                          {(p) => (
                            <div>
                              <div class="stack" style={{ padding: '20px 22px 0', '--gap': '8px' }}>
                                <Show when={p().warning}>
                                  <div class="notice" role="alert">
                                    المشتري غير مفعّل على مسار {TRACKS[o().track]}، وهذا الطلب لا يتضمن رسوم التفعيل: لن يُفعَّل حسابه بهذه الموافقة.
                                  </div>
                                </Show>
                                <Show when={p().grantsMembership}>
                                  <div class="notice info">يتضمن رسوم التفعيل: سيُفعَّل المشتري على مسار {TRACKS[o().track]} لمدة سنة.</div>
                                </Show>
                                <Show when={p().rankChange}>
                                  <div class="notice info row" style={{ '--gap': '6px' }}>
                                    سيرتقي المشتري إلى رتبة <RankBadge tier={p().rankChange as Tier} name={TIER[p().rankChange as Tier]} />
                                  </div>
                                </Show>
                              </div>
                              <Ladder title="من سيربح عند الموافقة" rungs={p().upline} base={o().unitPrice * o().quantity} />
                            </div>
                          )}
                        </Show>
                      </Show>
                    </Match>
                    <Match when={o().status === 'APPROVED'}>
                      <Ladder title="العمولات المدفوعة" rungs={ledgerRungs()} base={o().unitPrice * o().quantity} note="القيود كما سُجلت في الدفتر لحظة الموافقة." />
                    </Match>
                    <Match when={true}>
                      <div class="ladder">
                        <p class="muted">لم تتحرك أي أموال في هذا الطلب.</p>
                      </div>
                    </Match>
                  </Switch>
                </div>

                <Show when={pending() && canWrite()}>
                  <div class="actions-bar">
                    <button class="btn btn-ok-solid btn-lg" disabled={busy() || !preview.data} onClick={approve}>
<Icon name="check" />
                      {busy() ? 'جارٍ التنفيذ…' : preview.data ? `وافق ووزّع ${da(preview.data.totalCommissions)}` : 'وافق'}
                    </button>
                    <button class="btn btn-danger btn-lg" disabled={busy()} onClick={() => props.setRejecting(true)}>
<Icon name="x" />
                      ارفض <kbd>R</kbd>
                    </button>
                    <span class="faint small grow note" style={{ 'text-align': 'end' }}>
                      الموافقة نهائية: تُقيَّد العمولات في أرصدة الأعضاء فوراً.
                    </span>
                  </div>
                </Show>

                <FormModal
                  open={props.rejecting}
                  onClose={() => props.setRejecting(false)}
                  title="رفض الطلب"
                  description={`سيصل السبب إلى ${o().user.username} في إشعار. لن تتحرك أي أموال.`}
                  submitLabel="ارفض وأرسل السبب"
                  danger
                  disabled={reason().trim().length < 3}
                  onSubmit={async () => {
                    await post(`/admin/orders/${props.id}/reject`, { reason: reason().trim() });
                    toast('رُفض الطلب وأُبلغ العضو.');
                    await props.onDecided(props.id);
                  }}
                >
                  <div class="stack" style={{ '--gap': '6px' }}>
                    <For each={REJECT_REASONS}>
                      {(r) => (
                        <label class="check">
                          <input type="radio" name="reason" checked={reason() === r} onChange={() => setReason(r)} />
                          {r}
                        </label>
                      )}
                    </For>
                  </div>
                  <label class="field">
                    <span>أو اكتب السبب</span>
                    <textarea class="textarea" value={reason()} onInput={(e) => setReason(e.currentTarget.value)} maxLength={500} />
                  </label>
                </FormModal>
                <Lightbox src={zoom()} onClose={() => setZoom(null)} />
              </>
            );
          }}
        </Show>
      </Show>
    </article>
  );
}
