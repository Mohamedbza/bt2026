import { A } from '@solidjs/router';
import { For, Show } from 'solid-js';
import BarChart from '../components/BarChart';
import { useDashboard } from '../components/Shell';
import { ErrorBox, Loading, Money } from '../components/ui';
import { da, n } from '../lib/fmt';
import { TRACKS } from '../lib/labels';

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
      <div class="page-head">
        <div>
          <h1>لوحة القيادة</h1>
          <p>ما ينتظرك اليوم، ثم حال المنصة.</p>
        </div>
      </div>
      <Show when={!q.isError} fallback={<ErrorBox error={q.error} retry={() => q.refetch()} />}>
        <Show when={q.data} fallback={<Loading rows={8} />}>
          {(d) => {
            const pending = () => d().pendingOrders.reduce((s, p) => ({ count: s.count + p.count, total: s.total + p.total }), { count: 0, total: 0 });
            const revenue = () => d().revenue.reduce((s, r) => s + r.total, 0);
            const rows = () => d().monthly as unknown as Record<string, number | string>[];
            return (
              <>
                <div class="work">
                  <A href="/orders" class={pending().count ? 'has' : ''}>
                    <span class="muted">طلبات تنتظر المراجعة</span>
                    <span class="big num">{n(pending().count)}</span>
                    <span class="small muted">
                      <Show when={pending().count} fallback="لا شيء ينتظر. كل الإيصالات مراجعة.">
                        بقيمة {da(pending().total)}{' '}
                        (<For each={d().pendingOrders}>{(p, i) => <>{i() ? '، ' : ''}{TRACKS[p.track]} {n(p.count)}</>}</For>)
                      </Show>
                    </span>
                  </A>
                  <A href="/withdrawals" class={d().withdrawals.pending.count ? 'has' : ''}>
                    <span class="muted">طلبات سحب جديدة</span>
                    <span class="big num">{n(d().withdrawals.pending.count)}</span>
                    <span class="small muted">{d().withdrawals.pending.count ? `مجموعها ${da(d().withdrawals.pending.amount)}` : 'لا طلبات جديدة.'}</span>
                  </A>
                  <A href="/withdrawals?status=APPROVED" class={d().withdrawals.approvedUnpaid.count ? 'has' : ''}>
                    <span class="muted">موافق عليها وتنتظر التحويل البنكي</span>
                    <span class="big num">{n(d().withdrawals.approvedUnpaid.count)}</span>
                    <span class="small muted">
                      {d().withdrawals.approvedUnpaid.count ? `حوّل ${da(d().withdrawals.approvedUnpaid.amount)} ثم علّمها كمدفوعة` : 'لا تحويلات معلقة.'}
                    </span>
                  </A>
                </div>

                <dl class="figures">
                  <div>
                    <dt>الأعضاء</dt>
                    <dd>
                      <span class="num">{n(d().members.total)}</span>
                      <small>
                        <bdi dir="ltr" class="num">+{n(d().members.new30d)}</bdi> خلال 30 يوماً
                      </small>
                    </dd>
                  </div>
                  <div>
                    <dt>مفعّلون على الدورات / المنتجات</dt>
                    <dd class="num ltr" style={{ 'text-align': 'right' }}>
                      {n(d().members.activeCourse)} / {n(d().members.activeProduct)}
                    </dd>
                  </div>
                  <div>
                    <dt>إجمالي الطلبات المقبولة</dt>
                    <dd>
                      <Money v={revenue()} />
                    </dd>
                  </div>
                  <div>
                    <dt>العمولات الموزعة / المسحوبة</dt>
                    <dd>
                      <Money v={d().commissionsPaid} />
                      <small>
                        حُوّل منها <span class="num">{da(d().withdrawals.paid.amount)}</span>
                      </small>
                    </dd>
                  </div>
                </dl>

                <div class="dash-cols">
                  <section class="panel">
                    <div class="panel-head">
                      <h2>آخر 12 شهراً</h2>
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
                      <h2>الأكثر ربحاً خلال 30 يوماً</h2>
                    </div>
                    <Show when={d().topEarners30d.length} fallback={<div class="empty">لم تُوزَّع عمولات خلال الشهر الأخير.</div>}>
                      <table class="table keep">
                        <tbody>
                          <For each={d().topEarners30d}>
                            {(u, i) => (
                              <tr>
                                <td class="faint num" style={{ width: '32px' }}>
                                  {i() + 1}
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
