import { A, useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData } from '@tanstack/solid-query';
import { For, Show } from 'solid-js';
import { Empty, ErrorBox, Loading, Pager } from '../components/ui';
import { get } from '../lib/api';
import { dateTime } from '../lib/fmt';
import type { AuditEntry, Page } from '../lib/types';

const ACTIONS: Record<string, string> = {
  'order.approve': 'قبول طلب',
  'order.reject': 'رفض طلب',
  'withdrawal.approved': 'قبول سحب',
  'withdrawal.paid': 'تسجيل تحويل',
  'withdrawal.rejected': 'رفض سحب',
  'user.create': 'إنشاء عضو',
  'user.update': 'تعديل عضو',
  'user.sponsor': 'نقل راعٍ',
  'user.rank': 'تغيير رتبة',
  'user.membership': 'تفعيل يدوي',
  'user.adjust': 'تعديل رصيد',
  'user.password_reset': 'كلمة مرور عضو',
  'course.create': 'إضافة دورة',
  'course.update': 'تعديل دورة',
  'course.delete': 'حذف دورة',
  'course.unpublish': 'إخفاء دورة',
  'product.create': 'إضافة منتج',
  'product.update': 'تعديل منتج',
  'product.delete': 'حذف منتج',
  'product.unpublish': 'إخفاء منتج',
  'rank.create': 'إضافة رتبة',
  'rank.update': 'تعديل رتبة',
  'rank.delete': 'حذف رتبة',
  'admin.create': 'إضافة مشرف',
  'admin.update': 'تعديل مشرف',
  'notification.send': 'إرسال إشعار',
};
const ENTITIES: Record<string, string> = { Order: 'الطلبات', Withdrawal: 'السحوبات', User: 'الأعضاء', Course: 'الدورات', Product: 'المنتجات', RankDefinition: 'الرتب', Admin: 'المشرفون', Notification: 'الإشعارات' };

function link(e: AuditEntry) {
  if (e.entity === 'User') return `/members/${e.entityId}`;
  if (e.entity === 'Order') return `/orders?status=ALL&id=${e.entityId}`;
  return null;
}

export default function Audit() {
  const [params, setParams] = useSearchParams<{ entity?: string; page?: string }>();
  const page = () => Number(params.page ?? 1);
  const q = createQuery(() => ({
    queryKey: ['audit', params.entity, page()],
    queryFn: () => get<Page<AuditEntry>>('/admin/audit', { entity: params.entity, page: page(), pageSize: 40 }),
    placeholderData: keepPreviousData,
  }));
  return (
    <>
      <div class="page-head">
        <div>
          <h1>سجل العمليات</h1>
          <p>كل إجراء قام به مشرف، بقيمته قبل وبعد. لا يمكن تعديله أو حذفه.</p>
        </div>
        <select class="select" style={{ width: 'auto' }} value={params.entity ?? ''} onChange={(e) => setParams({ entity: e.currentTarget.value || undefined, page: undefined })} aria-label="النوع">
          <option value="">كل الأنواع</option>
          <For each={Object.entries(ENTITIES)}>{([k, v]) => <option value={k}>{v}</option>}</For>
        </select>
      </div>
      <Show when={!q.isError} fallback={<ErrorBox error={q.error} retry={() => q.refetch()} />}>
        <section class="panel">
          <Show when={q.data} fallback={<Loading rows={10} />}>
            <Show when={q.data!.items.length} fallback={<Empty title="لا عمليات مسجلة بعد" />}>
              <table class="table">
                <thead>
                  <tr>
                    <th>متى</th>
                    <th>من</th>
                    <th>ماذا</th>
                    <th>التفاصيل</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={q.data!.items}>
                    {(e) => (
                      <tr>
                        <td class="small muted" style={{ 'white-space': 'nowrap' }}>
                          {dateTime(e.createdAt)}
                        </td>
                        <td>{e.admin?.username ?? <span class="faint">النظام</span>}</td>
                        <td>
                          {ACTIONS[e.action] ?? e.action}
                          <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                            <Show when={link(e)} fallback={e.entityId}>
                              <A href={link(e)!}>{e.entityId}</A>
                            </Show>
                          </div>
                        </td>
                        <td>
                          <Show when={e.before || e.after}>
                            <details>
                              <summary class="small muted" style={{ cursor: 'pointer' }}>
                                قبل / بعد
                              </summary>
                              <div class="grid-2" style={{ 'margin-top': '6px' }}>
                                <pre class="json">{JSON.stringify(e.before, null, 1) ?? '—'}</pre>
                                <pre class="json">{JSON.stringify(e.after, null, 1) ?? '—'}</pre>
                              </div>
                            </details>
                          </Show>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
              <Pager page={page()} pageSize={40} total={q.data!.total} onPage={(p) => setParams({ page: p })} />
            </Show>
          </Show>
        </section>
      </Show>
    </>
  );
}
