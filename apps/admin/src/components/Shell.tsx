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
        <div class="brand">
          <div class="brand-mark ltr">BT</div>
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
        <button class="btn btn-sm menu-toggle" style={{ 'margin-bottom': '12px' }} onClick={() => setOpen(!open())} aria-expanded={open()}>
          القائمة
        </button>
        <Suspense fallback={<Loading rows={6} />}>{props.children}</Suspense>
      </main>
    </div>
  );
}
