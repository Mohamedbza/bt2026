import { createResource, createSignal, For, Show } from 'solid-js';
import { get } from '../../lib/api';
import type { LedgerEntry, Page } from '../../lib/types';
import { t } from '../../lib/i18n';
import { da, date } from '../../lib/fmt';
import { earnings } from './me';
import { Empty, ErrorBox, Loading } from '../../components/ui';
import { Pager } from './Orders';

export default function Earnings() {
  const [page, setPage] = createSignal(1);
  const [r, { refetch }] = createResource(page, (p) => get<Page<LedgerEntry>>('/me/ledger', { page: p, pageSize: 25 }));
  const label = (e: LedgerEntry) => t(`ledger.${e.type}` as never, { level: e.level ?? '' });
  return (
    <>
      <div class="stats">
        <div class="stat">
          <span class="k">{t('acc.totalEarned')}</span>
          <span class="num" style={{ color: 'var(--mint)' }}>{da(earnings()?.totalEarned ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('earn.direct')}</span>
          <span class="num">{da(earnings()?.direct ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('earn.upline')}</span>
          <span class="num">{da(earnings()?.upline ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('acc.withdrawn')}</span>
          <span class="num">{da(earnings()?.withdrawn ?? 0)}</span>
        </div>
      </div>
      <section class="panel">
        <h2>{t('earn.history')}</h2>
        <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
          <Show when={r()} fallback={<Loading rows={6} h={48} />}>
            <Show when={r()!.items.length} fallback={<Empty text={t('earn.empty')} />}>
              <ul class="rows">
                <For each={r()!.items}>
                  {(e) => (
                    <li>
                      <div style={{ display: 'grid', 'min-width': 0 }}>
                        <span class="t">{label(e)}</span>
                        <span class="s">
                          <Show when={e.order}>{e.order!.itemTitle} · </Show>
                          <Show when={!e.order && e.note}>{e.note} · </Show>
                          {date(e.createdAt)}
                        </span>
                      </div>
                      <span class={`num ${e.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                        {e.amount >= 0 ? '+' : '−'}
                        {da(Math.abs(e.amount))}
                      </span>
                    </li>
                  )}
                </For>
              </ul>
              <Pager page={page()} total={r()!.total} size={25} set={setPage} />
            </Show>
          </Show>
        </Show>
      </section>
    </>
  );
}
