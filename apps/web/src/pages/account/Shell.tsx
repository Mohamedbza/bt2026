import { A, useLocation, useNavigate } from '@solidjs/router';
import { createResource, For, Show, type JSX } from 'solid-js';
import { get, logout } from '../../lib/api';
import { t, type TKey } from '../../lib/i18n';
import { da } from '../../lib/fmt';
import { me, earnings, initials } from './me';
import { IBell, IBox, ICourse, IHome, ILogout, INetwork, ISettings, IChart, IWallet } from '../../components/icons';
import { Img } from '../../components/ui';

const LINKS: { href: string; key: TKey; icon: (p: { size?: number }) => JSX.Element }[] = [
  { href: '/account', key: 'nav.account', icon: IHome },
  { href: '/account/orders', key: 'acc.orders', icon: IBox },
  { href: '/account/courses', key: 'acc.library', icon: ICourse },
  { href: '/account/network', key: 'acc.network', icon: INetwork },
  { href: '/account/earnings', key: 'acc.earnings', icon: IChart },
  { href: '/account/withdraw', key: 'acc.withdrawals', icon: IWallet },
  { href: '/account/notifications', key: 'acc.notifications', icon: IBell },
  { href: '/account/profile', key: 'acc.profile', icon: ISettings },
];

export default function Shell(p: { children?: JSX.Element }) {
  const loc = useLocation();
  const nav = useNavigate();
  const [unread] = createResource(() => loc.pathname, () => get<{ unread: number }>('/me/notifications', { pageSize: 1 }).then((r) => r.unread).catch(() => 0));
  const isActive = (href: string) => (href === '/account' ? loc.pathname === '/account' || loc.pathname === '/account/' : loc.pathname.startsWith(href));
  const onOverview = () => isActive('/account');

  return (
    <div class="container" style={{ 'padding-top': '18px' }}>
      <div class="acc-grid">
        <aside class="acc-side" style={{ display: 'grid', gap: '14px' }} classList={{ 'hide-mobile': !onOverview() }}>
          <div class="acc-hero">
            <div class="who">
              <div class="avatar">
                <Show when={me()?.avatarUrl} fallback={initials(me()?.username)}>
                  <Img src={me()!.avatarUrl} alt="" />
                </Show>
              </div>
              <div style={{ 'min-width': 0 }}>
                <strong style={{ 'font-family': 'var(--f-display)', 'font-size': '19px', display: 'block' }}>{me()?.username ?? '…'}</strong>
                <span class="id">
                  {t('acc.id')}: <span class="ltr">{me()?.id}</span>
                  <Show when={me()?.rank}> · {me()!.rank!.name}</Show>
                </span>
              </div>
            </div>
            <div class="bal">
              <div>
                <div class="k">{t('acc.balance')}</div>
                <div class="num">{da(earnings()?.balance ?? me()?.balance ?? 0)}</div>
              </div>
              <A href="/account/withdraw" class="btn btn-buy btn-sm">
                {t('acc.withdraw')}
              </A>
            </div>
          </div>
          <nav class="acc-nav" aria-label={t('nav.account')}>
            <For each={LINKS}>
              {(l) => (
                <A href={l.href} classList={{ active: isActive(l.href) }} end={l.href === '/account'}>
                  <l.icon size={20} />
                  <span style={{ flex: 1 }}>{t(l.key)}</span>
                  <Show when={l.key === 'acc.notifications' && (unread() ?? 0) > 0}>
                    <span class="count-dot" style={{ position: 'static' }}>{unread()}</span>
                  </Show>
                </A>
              )}
            </For>
            <button
              class="btn-text"
              style={{ display: 'flex', gap: '10px', padding: '12px', color: 'var(--ink-2)', 'align-items': 'center', 'font-weight': 500 }}
              onClick={async () => {
                await logout();
                nav('/', { replace: true });
              }}
            >
              <ILogout size={20} /> {t('auth.logout')}
            </button>
          </nav>
        </aside>
        <div style={{ display: 'grid', gap: '16px', 'min-width': 0 }}>
          <Show when={!onOverview()}>
            <A href="/account" class="back-link hide-desktop" style={{ 'padding-top': 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="flip"><path d="m15 18-6-6 6-6" /></svg>
              {t('nav.account')}
            </A>
          </Show>
          {p.children}
        </div>
      </div>
    </div>
  );
}
