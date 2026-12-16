import { createResource, createSignal, For, Show } from 'solid-js';
import { get } from '../../lib/api';
import type { NetworkNode, Page } from '../../lib/types';
import { t } from '../../lib/i18n';
import { date, n } from '../../lib/fmt';
import { me, initials, inviteLink } from './me';
import { CopyButton, Empty, ErrorBox, Loading } from '../../components/ui';
import { IChevron, ISearch } from '../../components/icons';
import { Pager } from './Orders';

export default function Network() {
  const [stats] = createResource(() => get<{ direct: number; total: number; active: number; depth: number }>('/me/network/stats'));
  // Breadcrumb trail of nodes the member drilled into.
  const [trail, setTrail] = createSignal<{ id: string; username: string }[]>([]);
  const [q, setQ] = createSignal('');
  const [term, setTerm] = createSignal('');
  const [page, setPage] = createSignal(1);
  const node = () => trail().at(-1)?.id;
  const [r, { refetch }] = createResource(
    () => ({ node: node(), q: term(), page: page() }),
    (k) => get<Page<NetworkNode>>(k.node ? `/me/network/${encodeURIComponent(k.node)}` : '/me/network', { q: k.q, page: k.page, pageSize: 30 }),
  );
  const open = (x: NetworkNode) => x.directCount > 0 && (setTrail([...trail(), { id: x.id, username: x.username }]), setPage(1), setTerm(''), setQ(''));
  const up = (i: number) => (setTrail(trail().slice(0, i)), setPage(1));

  return (
    <>
      <div class="stats">
        <div class="stat">
          <span class="k">{t('network.stats.direct')}</span>
          <span class="num">{n(stats()?.direct ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('network.stats.total')}</span>
          <span class="num">{n(stats()?.total ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('network.stats.active')}</span>
          <span class="num" style={{ color: 'var(--mint)' }}>{n(stats()?.active ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('network.stats.depth')}</span>
          <span class="num">{n(stats()?.depth ?? 0)}</span>
        </div>
      </div>
      <section class="panel">
        <div class="panel-head" style={{ 'flex-wrap': 'wrap' }}>
          <nav style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap', 'align-items': 'center', 'font-size': '14px' }} aria-label="breadcrumb">
            <button class="btn-text" onClick={() => up(0)} style={{ color: trail().length ? 'var(--navy)' : 'var(--ink)' }}>
              {t('acc.network')}
            </button>
            <For each={trail()}>
              {(x, i) => (
                <>
                  <IChevron size={14} class="flip" />
                  <button class="btn-text" onClick={() => up(i() + 1)} style={{ color: i() === trail().length - 1 ? 'var(--ink)' : 'var(--navy)' }}>
                    {x.username}
                  </button>
                </>
              )}
            </For>
          </nav>
          <form class="search" style={{ 'max-width': '260px', flex: '1 1 200px' }} onSubmit={(e) => (e.preventDefault(), setPage(1), setTerm(q().trim()))}>
            <ISearch size={16} />
            <input type="search" placeholder={t('network.search')} value={q()} onInput={(e) => setQ(e.currentTarget.value)} />
          </form>
        </div>
        <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
          <Show when={r()} fallback={<Loading rows={5} h={52} />}>
            <Show
              when={r()!.items.length}
              fallback={
                <Empty text={t('network.empty')}>
                  <Show when={me() && !trail().length && !term()}>
                    <CopyButton text={inviteLink(me()!.id)} label={t('acc.invite')} />
                  </Show>
                </Empty>
              }
            >
              <div>
                <For each={r()!.items}>
                  {(x) => (
                    <button
                      class="node"
                      style={{ width: '100%', background: 'none', border: 0, 'border-bottom': '1px solid var(--line)', 'text-align': 'start', cursor: x.directCount ? 'pointer' : 'default' }}
                      onClick={() => open(x)}
                    >
                      <span class="avatar">{initials(x.username)}</span>
                      <span style={{ display: 'grid', 'min-width': 0 }}>
                        <strong style={{ 'font-weight': 600, overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' }}>{x.username}</strong>
                        <span class="muted" style={{ 'font-size': '12.5px' }}>
                          <span class="ltr">{x.id}</span> · {date(x.createdAt)}
                          <Show when={x.directCount > 0}> · {t('network.children', { n: x.directCount })}</Show>
                        </span>
                      </span>
                      <span style={{ display: 'flex', gap: '10px', 'align-items': 'center' }}>
                        <span class="dots" title={`${t('acc.track.COURSE')} / ${t('acc.track.PRODUCT')}`}>
                          <i classList={{ on: x.courseActive }} />
                          <i classList={{ on: x.productActive }} />
                        </span>
                        <Show when={x.directCount > 0}>
                          <IChevron size={18} class="flip" />
                        </Show>
                      </span>
                    </button>
                  )}
                </For>
              </div>
              <Pager page={page()} total={r()!.total} size={30} set={setPage} />
            </Show>
          </Show>
        </Show>
      </section>
    </>
  );
}
