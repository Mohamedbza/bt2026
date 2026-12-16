import { A } from '@solidjs/router';
import { For, Show } from 'solid-js';
import BarChart from '../components/BarChart';
import { useDashboard } from '../components/Shell';
import { ErrorBox, Loading, Money } from '../components/ui';
import { da, n } from '../lib/fmt';
import { TRACKS } from '../lib/labels';
import { canWrite, session } from '../lib/session';
import { Icon, type IconName } from '../components/icons';
import type { JSX } from 'solid-js';

function Todo(p: { href: string; icon: IconName; title: string; count: number; detail: JSX.Element; cta: string }) {
  return (
    <A href={p.href} class="todo-card" classList={{ has: p.count > 0 }}>
      <div class="todo-top">
        <span class="todo-ic">
          <Icon name={p.icon} size={22} />
        </span>
        <span class="todo-count num">{n(p.count)}</span>
      </div>
      <b>{p.title}</b>
      <span class="small muted">{p.detail}</span>
      <Show when={p.count > 0} fallback={<span class="todo-ok"><Icon name="check" size={16} /> لا شيء عاجل</span>}>
        <span class="btn btn-sm btn-primary todo-cta">
          {p.cta} <Icon name="next" size={16} />
        </span>
      </Show>
    </A>
  );
}

function Kpi(p: { icon: IconName; tone: 'navy' | 'mint' | 'amber'; label: string; value: JSX.Element; sub: JSX.Element }) {
  return (
    <div class={`kpi t-${p.tone}`}>
      <span class="kpi-ic">
        <Icon name={p.icon} size={22} />
      </span>
      <div style={{ 'min-width': 0 }}>
        <div class="small muted">{p.label}</div>
        <div class="kpi-v num">{p.value}</div>
        <div class="small faint">{p.sub}</div>
      </div>
    </div>
  );
}

const month = new Intl.DateTimeFormat('ar-DZ', { month: 'short' });
const monthLong = new Intl.DateTimeFormat('ar-DZ', { month: 'long', year: 'numeric' });
const SERIES = [
  { key: 'revenue', label: 'الإيرادات', color: 'var(--chart-a)' },
  { key: 'commissions', label: 'العمولات', color: 'var(--chart-b)' },
];

export default function Dashboard() {
  const q = useDashboard();
  return (
    <>
      <section class="welcome">
        <div>
          <h1>مرحبًا، {session()?.admin.username}</h1>
          <p>ابدأ بما ينتظرك، ثم تابع أرقام المنصة.</p>
        </div>
        <Show when={canWrite()}>
          <div class="quick">
            <A href="/catalog?kind=products&new=1" class="qa">
              <span class="qa-ic"><Icon name="box" size={20} /></span>
              <span>منتج جديد</span>
            </A>
            <A href="/catalog?kind=courses&new=1" class="qa">
              <span class="qa-ic"><Icon name="course" size={20} /></span>
              <span>دورة جديدة</span>
            </A>
            <A href="/members?new=1" class="qa">
              <span class="qa-ic"><Icon name="userPlus" size={20} /></span>
              <span>عضو جديد</span>
            </A>
            <A href="/notifications" class="qa">
              <span class="qa-ic"><Icon name="bell" size={20} /></span>
              <span>إرسال إشعار</span>
            </A>
          </div>
        </Show>
      </section>
      <Show when={!q.isError} fallback={<ErrorBox error={q.error} retry={() => q.refetch()} />}>
        <Show when={q.data} fallback={<Loading rows={8} />}>
          {(d) => {
            const pending = () => d().pendingOrders.reduce((s, p) => ({ count: s.count + p.count, total: s.total + p.total }), { count: 0, total: 0 });
            const revenue = () => d().revenue.reduce((s, r) => s + r.total, 0);
            const rows = () => d().monthly as unknown as Record<string, number | string>[];
            return (
              <>
                <h2 class="block-title">
                  <Icon name="clock" /> ينتظرك الآن
                </h2>
                <div class="todo">
                  <Todo
                    href="/orders"
                    icon="orders"
                    title="طلبات تنتظر المراجعة"
                    count={pending().count}
                    cta="راجع الطلبات"
                    detail={
                      pending().count ? (
                        <>
                          بقيمة {da(pending().total)} (<For each={d().pendingOrders}>{(p, i) => <>{i() ? '، ' : ''}{TRACKS[p.track]} {n(p.count)}</>}</For>)
                        </>
                      ) : (
                        'كل الإيصالات مراجعة.'
                      )
                    }
                  />
                  <Todo
                    href="/withdrawals"
                    icon="wallet"
                    title="طلبات سحب جديدة"
                    count={d().withdrawals.pending.count}
                    cta="راجع السحوبات"
                    detail={d().withdrawals.pending.count ? `مجموعها ${da(d().withdrawals.pending.amount)}` : 'لا طلبات جديدة.'}
                  />
                  <Todo
                    href="/withdrawals?status=APPROVED"
                    icon="bank"
                    title="تحويلات بنكية معلقة"
                    count={d().withdrawals.approvedUnpaid.count}
                    cta="نفّذ التحويلات"
                    detail={d().withdrawals.approvedUnpaid.count ? `حوّل ${da(d().withdrawals.approvedUnpaid.amount)} ثم علّمها كمدفوعة` : 'لا تحويلات معلقة.'}
                  />
                </div>

                <h2 class="block-title">
                  <Icon name="chart" /> حال المنصة
                </h2>
                <div class="kpis">
                  <Kpi icon="people" tone="navy" label="الأعضاء" value={n(d().members.total)} sub={<><bdi dir="ltr" class="num">+{n(d().members.new30d)}</bdi> خلال 30 يومًا</>} />
                  <Kpi
                    icon="check"
                    tone="mint"
                    label="الأعضاء المفعّلون"
                    value={n(d().members.activeCourse)}
                    sub={<>دورات · <span class="num">{n(d().members.activeProduct)}</span> منتجات</>}
                  />
                  <Kpi icon="coins" tone="amber" label="إجمالي الطلبات المقبولة" value={da(revenue())} sub={<><span class="num">{n(d().revenue.reduce((s, r) => s + r.orders, 0))}</span> طلبًا</>} />
                  <Kpi icon="network" tone="navy" label="العمولات الموزعة" value={da(d().commissionsPaid)} sub={<>حُوّل منها <span class="num">{da(d().withdrawals.paid.amount)}</span></>} />
                </div>

                <div class="dash-cols">
                  <section class="panel">
                    <div class="panel-head">
                      <h2>
                        <Icon name="chart" /> آخر 12 شهرًا
                      </h2>
                      <div class="legend">
                        <For each={SERIES}>
                          {(s) => (
                            <span>
                              <i style={{ background: s.color }} />
                              {s.label}
                            </span>
                          )}
                        </For>
                      </div>
                    </div>
                    <div class="panel-pad">
                      <BarChart rows={rows()} x="month" xLabel={(m) => month.format(new Date(`${m}-01T00:00:00`))} series={SERIES} />
                      <Show when={d().monthly.at(-1)}>
                        {(m) => (
                          <div class="month-sum">
                            <div>
                              <span class="small muted">طلبات هذا الشهر</span>
                              <b class="num">{n(m().orders)}</b>
                            </div>
                            <div>
                              <span class="small muted">إيرادات هذا الشهر</span>
                              <b class="num">{da(m().revenue)}</b>
                            </div>
                            <div>
                              <span class="small muted">عمولات هذا الشهر</span>
                              <b class="num">{da(m().commissions)}</b>
                            </div>
                          </div>
                        )}
                      </Show>
                      <details style={{ 'margin-top': '12px' }}>
                        <summary class="muted small" style={{ cursor: 'pointer' }}>
                          عرض الأرقام كجدول
                        </summary>
                        <div class="table-wrap">
                          <table class="table keep">
                            <thead>
                              <tr>
                                <th>الشهر</th>
                                <th class="end">الطلبات</th>
                                <th class="end">الإيرادات</th>
                                <th class="end">العمولات</th>
                              </tr>
                            </thead>
                            <tbody>
                              <For each={[...d().monthly].reverse()}>
                                {(m) => (
                                  <tr>
                                    <td>{monthLong.format(new Date(`${m.month}-01T00:00:00`))}</td>
                                    <td class="end num">{n(m.orders)}</td>
                                    <td class="end">
                                      <Money v={m.revenue} />
                                    </td>
                                    <td class="end">
                                      <Money v={m.commissions} />
                                    </td>
                                  </tr>
                                )}
                              </For>
                            </tbody>
                          </table>
                        </div>
                      </details>
                    </div>
                  </section>

                  <section class="panel">
                    <div class="panel-head">
                      <h2>
                        <Icon name="trophy" /> الأكثر ربحًا خلال 30 يومًا
                      </h2>
                    </div>
                    <Show when={d().topEarners30d.length} fallback={<div class="empty">لم تُوزَّع عمولات خلال الشهر الأخير.</div>}>
                      <table class="table keep">
                        <tbody>
                          <For each={d().topEarners30d}>
                            {(u, i) => (
                              <tr>
                                <td style={{ width: '44px' }}>
                                  <span class={`medal m${Math.min(i() + 1, 4)}`}>{i() + 1}</span>
                                </td>
                                <td>
                                  <A href={`/members/${u.id}`} class="cell-title" style={{ 'text-decoration': 'none' }}>
                                    {u.username}
                                  </A>
                                  <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                                    {u.id}
                                  </div>
                                </td>
                                <td class="end">
                                  <Money v={u.earned} />
                                </td>
                              </tr>
                            )}
                          </For>
                        </tbody>
                      </table>
                    </Show>
                  </section>
                </div>
              </>
            );
          }}
        </Show>
      </Show>
    </>
  );
}
