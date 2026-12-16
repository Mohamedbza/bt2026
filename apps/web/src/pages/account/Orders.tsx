import { createResource, createSignal, For, Show } from 'solid-js';
import { get, post } from '../../lib/api';
import type { Order, Page } from '../../lib/types';
import { t } from '../../lib/i18n';
import { date } from '../../lib/fmt';
import { Empty, ErrorBox, FormError, Img, Loading, Money, Status } from '../../components/ui';
import { A } from '@solidjs/router';

export default function Orders() {
  const [page, setPage] = createSignal(1);
  const [r, { refetch }] = createResource(page, (p) => get<Page<Order>>('/me/orders', { page: p, pageSize: 20 }));
  const [confirm, setConfirm] = createSignal<string | null>(null);
  const [error, setError] = createSignal<unknown>();
  async function cancel(id: string) {
    setError(undefined);
    try {
      await post(`/me/orders/${id}/cancel`, {});
      setConfirm(null);
      refetch();
    } catch (e) {
      setError(e);
    }
  }
  return (
    <section class="panel">
      <h2>{t('acc.orders')}</h2>
      <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
        <Show when={r()} fallback={<Loading rows={4} h={72} />}>
          <Show
            when={r()!.items.length}
            fallback={
              <Empty text={t('orders.empty')}>
                <A href="/shop" class="btn btn-buy btn-sm">{t('cart.empty.cta')}</A>
              </Empty>
            }
          >
            <div>
              <For each={r()!.items}>
                {(o) => (
                  <div class="line">
                    <div class="thumb">
                      <Img src={o.course?.imageUrl ?? o.product?.images[0]} alt={o.itemTitle} />
                    </div>
                    <div class="info">
                      <div class="top">
                        <strong style={{ 'font-weight': 600 }}>
                          {o.itemTitle}
                          <Show when={o.quantity > 1}>
                            <span class="muted num"> × {o.quantity}</span>
                          </Show>
                        </strong>
                        <Status s={o.status} />
                      </div>
                      <span class="opts">{date(o.createdAt)}</span>
                      <Show when={o.status === 'REJECTED' && o.rejectReason}>
                        <span class="opts" style={{ color: 'var(--coral)' }}>
                          {t('orders.reason')}: {o.rejectReason}
                        </span>
                      </Show>
                      <div class="bottom">
                        <Show when={o.status === 'PENDING'} fallback={<span />}>
                          <Show
                            when={confirm() === o.id}
                            fallback={
                              <button class="btn-text" style={{ color: 'var(--coral)', 'font-size': '13.5px' }} onClick={() => setConfirm(o.id)}>
                                {t('orders.cancel')}
                              </button>
                            }
                          >
                            <button class="btn btn-sm" style={{ background: 'var(--coral)', color: '#fff' }} onClick={() => cancel(o.id)}>
                              {t('orders.cancel.confirm')}
                            </button>
                          </Show>
                        </Show>
                        <Money v={o.total} />
                      </div>
                    </div>
                  </div>
                )}
              </For>
            </div>
            <FormError error={error()} />
            <Pager page={page()} total={r()!.total} size={20} set={setPage} />
          </Show>
        </Show>
      </Show>
    </section>
  );
}

export function Pager(p: { page: number; total: number; size: number; set: (n: number) => void }) {
  const last = () => Math.max(1, Math.ceil(p.total / p.size));
  return (
    <Show when={last() > 1}>
      <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
        <button class="btn btn-ghost btn-sm" disabled={p.page <= 1} onClick={() => p.set(p.page - 1)}>
          {t('common.prev')}
        </button>
        <span class="num muted">
          {p.page} / {last()}
        </span>
        <button class="btn btn-ghost btn-sm" disabled={p.page >= last()} onClick={() => p.set(p.page + 1)}>
          {t('common.next')}
        </button>
      </div>
    </Show>
  );
}
