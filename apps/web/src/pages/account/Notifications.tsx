import { createResource, createSignal, For, Show } from 'solid-js';
import { get, post } from '../../lib/api';
import type { Notification, Page } from '../../lib/types';
import { t } from '../../lib/i18n';
import { date } from '../../lib/fmt';
import { Empty, ErrorBox, Loading } from '../../components/ui';
import { Pager } from './Orders';

export default function Notifications() {
  const [page, setPage] = createSignal(1);
  const [r, { refetch, mutate }] = createResource(page, (p) => get<Page<Notification> & { unread: number }>('/me/notifications', { page: p, pageSize: 30 }));
  async function readAll() {
    await post('/me/notifications/read', {}).catch(() => {});
    const cur = r();
    if (cur) mutate({ ...cur, unread: 0, items: cur.items.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })) });
  }
  return (
    <section class="panel">
      <div class="panel-head">
        <h2>{t('acc.notifications')}</h2>
        <Show when={(r()?.unread ?? 0) > 0}>
          <button class="btn-text" style={{ 'font-size': '14px' }} onClick={readAll}>
            {t('notif.readAll')}
          </button>
        </Show>
      </div>
      <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
        <Show when={r()} fallback={<Loading rows={5} h={56} />}>
          <Show when={r()!.items.length} fallback={<Empty text={t('notif.empty')} />}>
            <div>
              <For each={r()!.items}>
                {(x) => (
                  <div class="notif" classList={{ unread: !x.readAt }}>
                    <strong class="t" style={{ 'font-weight': 600 }}>{x.title}</strong>
                    <span class="muted">{x.message}</span>
                    <span class="muted" style={{ 'font-size': '12px' }}>{date(x.createdAt)}</span>
                  </div>
                )}
              </For>
            </div>
            <Pager page={page()} total={r()!.total} size={30} set={setPage} />
          </Show>
        </Show>
      </Show>
    </section>
  );
}
