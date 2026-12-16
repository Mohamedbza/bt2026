import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { get } from '../../lib/api';
import type { Track } from '../../lib/types';
import { t } from '../../lib/i18n';
import { da, date, n } from '../../lib/fmt';
import { me, earnings, inviteLink } from './me';
import { CopyButton, Loading } from '../../components/ui';
import { IShare } from '../../components/icons';

export default function Overview() {
  const [stats] = createResource(() => get<{ direct: number; total: number; active: number; depth: number }>('/me/network/stats'));
  const share = async () => {
    const url = inviteLink(me()!.id);
    if (navigator.share) await navigator.share({ title: 'Business Titans', url }).catch(() => {});
    else await navigator.clipboard.writeText(url).catch(() => {});
  };
  return (
    <>
      <h1 class="hide-mobile" style={{ 'font-size': '28px' }}>
        {t('acc.hello', { name: me()?.username ?? '' })}
      </h1>
      <Show when={me()} fallback={<Loading rows={3} h={90} />}>
        <section class="panel">
          <h3>{t('acc.memberships')}</h3>
          <div class="mship">
            <For each={['COURSE', 'PRODUCT'] as Track[]}>
              {(tr) => {
                const m = () => me()!.memberships[tr];
                return (
                  <div>
                    <strong>{t(`acc.track.${tr}`)}</strong>
                    <span class={m().active ? 'on' : 'off'}>{m().active ? t('acc.active.until', { date: date(m().expiresAt) }) : t('acc.inactive')}</span>
                  </div>
                );
              }}
            </For>
          </div>
        </section>

        <section class="panel">
          <div style={{ display: 'grid', gap: '4px' }}>
            <h3>{t('acc.invite')}</h3>
            <p class="muted" style={{ 'font-size': '14px' }}>
              {t('acc.invite.d')}
            </p>
          </div>
          <div class="invite">
            <code>{inviteLink(me()!.id)}</code>
            <CopyButton text={inviteLink(me()!.id)} />
            <button class="btn btn-navy btn-sm hide-desktop" onClick={share} aria-label={t('acc.share')}>
              <IShare size={16} />
            </button>
          </div>
        </section>
      </Show>

      <div class="stats">
        <div class="stat">
          <span class="k">{t('acc.totalEarned')}</span>
          <span class="num" style={{ color: 'var(--mint)' }}>{da(earnings()?.totalEarned ?? 0)}</span>
        </div>
        <div class="stat">
          <span class="k">{t('acc.withdrawn')}</span>
          <span class="num">{da(earnings()?.withdrawn ?? 0)}</span>
        </div>
        <A href="/account/network" class="stat">
          <span class="k">{t('network.stats.direct')}</span>
          <span class="num">{n(stats()?.direct ?? 0)}</span>
        </A>
        <A href="/account/network" class="stat">
          <span class="k">{t('network.stats.total')}</span>
          <span class="num">{n(stats()?.total ?? 0)}</span>
        </A>
      </div>
    </>
  );
}
