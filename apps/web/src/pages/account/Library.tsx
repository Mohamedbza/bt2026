import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { get } from '../../lib/api';
import type { LibraryCourse, Page } from '../../lib/types';
import { t } from '../../lib/i18n';
import { date } from '../../lib/fmt';
import { Empty, ErrorBox, Img, Loading } from '../../components/ui';

/** Course access is a link (contentUrl) set by the admin; videos stay on the original host. */
export default function Library() {
  const [r, { refetch }] = createResource(() => get<Page<LibraryCourse>>('/me/library', { pageSize: 100 }));
  return (
    <section class="panel">
      <h2>{t('acc.library')}</h2>
      <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
        <Show when={r()} fallback={<Loading rows={3} h={120} />}>
          <Show
            when={r()!.items.length}
            fallback={
              <Empty text={t('library.empty')}>
                <A href="/courses" class="btn btn-buy btn-sm">{t('nav.courses')}</A>
              </Empty>
            }
          >
            <div class="grid-courses" style={{ 'grid-template-columns': 'minmax(0,1fr)' }}>
              <For each={r()!.items}>
                {(c) => (
                  <div class="ccard" style={{ border: 0, padding: '6px 0', 'border-bottom': '1px solid var(--line)', 'border-radius': 0 }}>
                    <div class="img">
                      <Img src={c.imageUrl} alt={c.title} />
                    </div>
                    <div class="body">
                      <h3>{c.title}</h3>
                      <span class="by">{t('library.purchased', { date: date(c.purchasedAt) })}</span>
                      <Show when={c.contentUrl}>
                        <a href={c.contentUrl} target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm" style={{ 'justify-self': 'start' }}>
                          {t('library.open')}
                        </a>
                      </Show>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </Show>
      </Show>
    </section>
  );
}
