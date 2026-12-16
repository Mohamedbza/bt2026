import { A, useLocation, type RouteSectionProps } from '@solidjs/router';
import { createQuery, useQueryClient } from '@tanstack/solid-query';
import { createEffect, createSignal, For, Show, Suspense } from 'solid-js';
import { get, logout } from '../lib/api';
import { ROLE } from '../lib/labels';
import { isSuper, session } from '../lib/session';
import type { Dashboard } from '../lib/types';
import Login from '../pages/Login';
import { Loading, Toasts } from './ui';

export const useDashboard = () =>
  createQuery(() => ({
    queryKey: ['dashboard'],
    queryFn: () => get<Dashboard>('/admin/dashboard'),
    enabled: !!session(),
    refetchInterval: 60_000,
  }));

const I = (d: string) => () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const IconHome = I('M3 11.5 12 4l9 7.5M5 10v10h14V10');
const IconOrders = I('M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6');
const IconCash = I('M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6 10v4M18 10v4');
const IconPeople = I('M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.2a6.5 6.5 0 0 1 3.5 5.8');
const IconMore = I('M4 7h16M4 12h16M4 17h16');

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

  const groups = () => [
    {
      label: 'العمل اليومي',
      links: [
        { href: '/', label: 'لوحة القيادة', end: true },
        { href: '/orders', label: 'الطلبات', count: pendingOrders() },
        { href: '/withdrawals', label: 'السحوبات', count: openWithdrawals() },
      ],
    },
    { label: 'الشبكة', links: [{ href: '/members', label: 'الأعضاء' }, { href: '/ranks', label: 'الرتب' }] },
    { label: 'المتجر', links: [{ href: '/catalog', label: 'الدورات والمنتجات' }] },
    {
      label: 'الإدارة',
      links: [
        { href: '/notifications', label: 'إرسال إشعار' },
        { href: '/audit', label: 'سجل العمليات' },
        ...(isSuper() ? [{ href: '/admins', label: 'المشرفون' }] : []),
      ],
    },
  ];

  return (
    <div class="app">
      <aside class={`sidebar ${open() ? 'open' : ''}`} aria-label="القائمة الرئيسية">
        <button type="button" class="btn btn-ghost sidebar-close" onClick={() => setOpen(false)} aria-label="إغلاق القائمة">
          ✕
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
                  {(l: { href: string; label: string; count?: number; end?: boolean }) => (
                    <A href={l.href} end={l.end} activeClass="active">
                      <span>{l.label}</span>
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
        <div class="whoami stack" style={{ '--gap': '6px' }}>
          <div>
            <b>{session()!.admin.username}</b>
            <div class="muted small">{ROLE[session()!.admin.role]}</div>
          </div>
          <button
            class="btn btn-sm"
            onClick={async () => {
              await logout();
              qc.clear();
            }}
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>
      <main class="main">
        <Suspense fallback={<Loading rows={6} />}>{props.children}</Suspense>
      </main>
      <nav class="bottomnav" aria-label="التنقل السريع">
        <A href="/" end activeClass="active">
          <IconHome />
          الرئيسية
        </A>
        <A href="/orders" activeClass="active">
          <IconOrders />
          الطلبات
          <Show when={pendingOrders()}>
            <span class="badge num">{pendingOrders()}</span>
          </Show>
        </A>
        <A href="/withdrawals" activeClass="active">
          <IconCash />
          السحوبات
          <Show when={openWithdrawals()}>
            <span class="badge num">{openWithdrawals()}</span>
          </Show>
        </A>
        <A href="/members" activeClass="active">
          <IconPeople />
          الأعضاء
        </A>
        <button type="button" class={open() ? 'active' : ''} onClick={() => setOpen(true)} aria-expanded={open()}>
          <IconMore />
          المزيد
        </button>
      </nav>
    </div>
  );
}
