import { A, useLocation, type RouteSectionProps } from '@solidjs/router';
import { createQuery, useQueryClient } from '@tanstack/solid-query';
import { createEffect, createSignal, For, Show, Suspense } from 'solid-js';
import { get, logout } from '../lib/api';
import { ROLE } from '../lib/labels';
import { isSuper, session } from '../lib/session';
import type { Dashboard } from '../lib/types';
import Login from '../pages/Login';
import { Loading, Toasts } from './ui';
import { Icon, type IconName } from './icons';

export const useDashboard = () =>
  createQuery(() => ({
    queryKey: ['dashboard'],
    queryFn: () => get<Dashboard>('/admin/dashboard'),
    enabled: !!session(),
    refetchInterval: 60_000,
  }));

export default function Shell(props: RouteSectionProps) {
  return (
    <>
      <Show when={session()} fallback={<Login />}>
        <Layout>{props.children}</Layout>
      </Show>
      <Toasts />
    </>
  );
}

function Layout(props: { children: any }) {
  const dash = useDashboard();
  const qc = useQueryClient();
  const loc = useLocation();
  const [open, setOpen] = createSignal(false);
  createEffect(() => (loc.pathname, setOpen(false)));

  const pendingOrders = () => dash.data?.pendingOrders.reduce((s, p) => s + p.count, 0) ?? 0;
  const openWithdrawals = () => (dash.data ? dash.data.withdrawals.pending.count + dash.data.withdrawals.approvedUnpaid.count : 0);

  type NavLink = { href: string; label: string; icon: string; count?: number; end?: boolean };
  const groups = (): { label: string; links: NavLink[] }[] => [
    {
      label: 'العمل اليومي',
      links: [
        { href: '/', label: 'لوحة القيادة', end: true, icon: 'home' },
        { href: '/orders', label: 'الطلبات', count: pendingOrders(), icon: 'orders' },
        { href: '/withdrawals', label: 'السحوبات', count: openWithdrawals(), icon: 'cash' },
      ],
    },
    { label: 'الشبكة', links: [{ href: '/members', label: 'الأعضاء', icon: 'people' }, { href: '/ranks', label: 'الرتب', icon: 'rank' }] },
    { label: 'المتجر', links: [{ href: '/catalog', label: 'الدورات والمنتجات', icon: 'store' }] },
    {
      label: 'الإدارة',
      links: [
        { href: '/notifications', label: 'إرسال إشعار', icon: 'bell' },
        { href: '/audit', label: 'سجل العمليات', icon: 'audit' },
        ...(isSuper() ? [{ href: '/admins', label: 'المشرفون', icon: 'shield' }] : []),
        { href: '/security', label: 'أمان حسابي', icon: 'key' },
      ],
    },
  ];

  const current = () => {
    for (const g of groups())
      for (const l of g.links) if (l.end ? loc.pathname === l.href : loc.pathname.startsWith(l.href) && l.href !== '/') return { ...l, group: g.label };
    return { ...groups()[0]!.links[0]!, group: groups()[0]!.label };
  };
  const today = new Intl.DateTimeFormat('ar-DZ', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <div class="app">
      <aside class={`sidebar ${open() ? 'open' : ''}`} aria-label="القائمة الرئيسية">
        <button type="button" class="btn btn-ghost sidebar-close" onClick={() => setOpen(false)} aria-label="إغلاق القائمة">
          <Icon name="x" />
        </button>
        <div class="brand">
          <div class="brand-mark"><img src="/logo-white.png" alt="" width="38" height="38" /></div>
          <div>
            <b>Business Titans</b>
            <span>لوحة الإدارة</span>
          </div>
        </div>
        <nav class="nav">
          <For each={groups()}>
            {(g) => (
              <>
                <div class="nav-group">{g.label}</div>
                <For each={g.links}>
                  {(l: { href: string; label: string; count?: number; end?: boolean; icon: string }) => (
                    <A href={l.href} end={l.end} activeClass="active">
                      <span class="nav-ic">
                        <Icon name={l.icon as IconName} size={19} />
                      </span>
                      <span class="grow">{l.label}</span>
                      <Show when={l.count}>
                        <span class="count num" aria-label={`${l.count} بانتظارك`}>
                          {l.count}
                        </span>
                      </Show>
                    </A>
                  )}
                </For>
              </>
            )}
          </For>
        </nav>
        <div class="whoami">
          <div class="row" style={{ '--gap': '10px', 'flex-wrap': 'nowrap' }}>
            <span class="who-av">{session()!.admin.username.slice(0, 1).toUpperCase()}</span>
            <div style={{ 'min-width': 0 }}>
              <b>{session()!.admin.username}</b>
              <div class="muted small">{ROLE[session()!.admin.role]}</div>
            </div>
          </div>
          <button
            class="btn btn-sm btn-block"
            onClick={async () => {
              await logout();
              qc.clear();
            }}
          >
            <Icon name="logout" /> تسجيل الخروج
          </button>
        </div>
      </aside>
      <main class="main">
        <header class="topbar">
          <div class="crumb">
            <span class="crumb-ic">
              <Icon name={current().icon as IconName} size={18} />
            </span>
            <span class="muted small">{current().group}</span>
            <Icon name="next" size={14} class="faint" />
            <b>{current().label}</b>
          </div>
          <div class="row" style={{ '--gap': '8px' }}>
            <Show when={pendingOrders()}>
              <A href="/orders" class="top-chip warn">
                <Icon name="orders" size={16} /> <span class="num">{pendingOrders()}</span> طلب للمراجعة
              </A>
            </Show>
            <Show when={openWithdrawals()}>
              <A href="/withdrawals" class="top-chip warn">
                <Icon name="cash" size={16} /> <span class="num">{openWithdrawals()}</span> سحب
              </A>
            </Show>
            <span class="top-chip hide-sm">
              <Icon name="clock" size={16} /> {today}
            </span>
          </div>
        </header>
        <Suspense fallback={<Loading rows={6} />}>{props.children}</Suspense>
      </main>
      <nav class="bottomnav" aria-label="التنقل السريع">
        <A href="/" end activeClass="active">
          <Icon name="home" size={22} />
          الرئيسية
        </A>
        <A href="/orders" activeClass="active">
          <Icon name="orders" size={22} />
          الطلبات
          <Show when={pendingOrders()}>
            <span class="badge num">{pendingOrders()}</span>
          </Show>
        </A>
        <A href="/withdrawals" activeClass="active">
          <Icon name="cash" size={22} />
          السحوبات
          <Show when={openWithdrawals()}>
            <span class="badge num">{openWithdrawals()}</span>
          </Show>
        </A>
        <A href="/members" activeClass="active">
          <Icon name="people" size={22} />
          الأعضاء
        </A>
        <button type="button" class={open() ? 'active' : ''} onClick={() => setOpen(true)} aria-expanded={open()}>
          <Icon name="menu" size={22} />
          المزيد
        </button>
      </nav>
    </div>
  );
}
