import { Icon } from '../components/icons';
import { A, useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/solid-query';
import { createSignal, For, Show } from 'solid-js';
import { Copy, Empty, ErrorBox, FormModal, Loading, Money, Pager, Tabs, toast, toastError, WithdrawalPill } from '../components/ui';
import { api, post } from '../lib/api';
import { ago, da, dateTime, groupRip, n } from '../lib/fmt';
import { WITHDRAWAL_STATUS } from '../lib/labels';
import { canWrite } from '../lib/session';
import type { Page, Withdrawal, WithdrawalStatus } from '../lib/types';

const PAGE_SIZE = 30;
const HINT: Record<string, string> = {
  PENDING: 'المبلغ محجوز من رصيد العضو منذ الطلب. وافق إن كانت بيانات الحساب سليمة، أو ارفض ليعود المبلغ إلى رصيده.',
  APPROVED: 'حوّل المبالغ من البنك، ثم علّم كل طلب «تم التحويل». ملف التصدير جاهز لدفعة تحويلات.',
  PAID: 'سحوبات أُغلقت. المبالغ خرجت من المنصة.',
  REJECTED: 'طلبات رُفضت وأُرجعت مبالغها إلى أرصدة الأعضاء.',
};

export default function Withdrawals() {
  const [params, setParams] = useSearchParams<{ status?: string; page?: string; userId?: string }>();
  const status = () => (params.status ?? 'PENDING') as WithdrawalStatus | 'ALL';
  const page = () => Number(params.page ?? 1);
  const qc = useQueryClient();
  const [rejecting, setRejecting] = createSignal<Withdrawal | null>(null);
  const [notPaid, setNotPaid] = createSignal(false);
  const [reason, setReason] = createSignal('');
  const [busy, setBusy] = createSignal<string | null>(null);

  const list = createQuery(() => ({
    queryKey: ['withdrawals', status(), params.userId, page()],
    queryFn: () =>
      api<Page<Withdrawal> & { totalAmount: number }>('/admin/withdrawals', {
        query: { status: status() === 'ALL' ? undefined : status(), userId: params.userId, page: page(), pageSize: PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
  }));

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['withdrawals'] }), qc.invalidateQueries({ queryKey: ['dashboard'] })]);
  const act = async (w: Withdrawal, action: 'approve' | 'paid') => {
    setBusy(w.id);
    try {
      await post(`/admin/withdrawals/${w.id}/${action}`);
      toast(action === 'approve' ? `وُوفق على سحب ${da(w.amount)} لـ ${w.user.username}.` : `سُجّل تحويل ${da(w.amount)} لـ ${w.user.username}.`);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
      await refresh();
    }
  };

  const exportCsv = async () => {
    try {
      const r = await api<Response>('/admin/withdrawals/export.csv', { raw: true });
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `withdrawals-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1>السحوبات</h1>
          <p>{HINT[status()] ?? 'كل طلبات السحب.'}</p>
        </div>
        <Show when={status() === 'APPROVED' && list.data?.total && canWrite()}>
          <button class="btn" onClick={exportCsv}>
<Icon name="download" />
            تصدير ملف التحويلات (CSV)
          </button>
        </Show>
      </div>
      <div class="row spread" style={{ 'margin-bottom': '14px' }}>
        <Tabs
          label="حالة السحب"
          value={status()}
          onChange={(s) => setParams({ status: s === 'PENDING' ? undefined : s, page: undefined })}
          items={[
            { value: 'PENDING', label: WITHDRAWAL_STATUS.PENDING },
            { value: 'APPROVED', label: WITHDRAWAL_STATUS.APPROVED },
            { value: 'PAID', label: WITHDRAWAL_STATUS.PAID },
            { value: 'REJECTED', label: WITHDRAWAL_STATUS.REJECTED },
            { value: 'ALL', label: 'الكل' },
          ]}
        />
        <Show when={list.data}>
          <span class="muted">
            <span class="num">{n(list.data!.total)}</span> طلب، المجموع <b class="num">{da(list.data!.totalAmount)}</b>
            <Show when={params.userId}>
              {' '}
              لعضو واحد (<A href="/withdrawals">إلغاء التصفية</A>)
            </Show>
          </span>
        </Show>
      </div>

      <Show when={!list.isError} fallback={<ErrorBox error={list.error} retry={() => list.refetch()} />}>
        <div class="panel">
          <Show when={list.data} fallback={<Loading rows={8} />}>
            <Show when={list.data!.items.length} fallback={<Empty title={status() === 'PENDING' ? 'لا طلبات سحب جديدة' : 'لا شيء هنا'} />}>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>العضو</th>
                      <th>صاحب الحساب والـ RIP</th>
                      <th>طُلب</th>
                      <th class="end">المبلغ</th>
                      <th>
                        <span class="sr-only">إجراءات</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={list.data!.items}>
                      {(w) => (
                        <tr>
                          <td>
                            <A href={`/members/${w.userId}`} class="cell-title" style={{ 'text-decoration': 'none' }}>
                              {w.user.username}
                            </A>
                            <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                              {w.user.phone}
                            </div>
                            <Show when={status() === 'ALL'}>
                              <WithdrawalPill s={w.status} />
                            </Show>
                          </td>
                          <td>
                            <div>{w.fullName}</div>
                            <div class="row" style={{ '--gap': '4px' }}>
                              <bdi dir="ltr" class="num" style={{ 'letter-spacing': '0.02em' }}>
                                {groupRip(w.ripNumber)}
                              </bdi>
                              <span class="faint">المفتاح</span> <span class="num">{w.ripKey}</span>
                              <Copy text={`${w.ripNumber}${w.ripKey}`} label="نسخ" />
                            </div>
                            <div class="cell-sub">{w.address}</div>
                            <Show when={w.rejectReason}>
                              <div class="cell-sub">سبب الرفض: {w.rejectReason}</div>
                            </Show>
                          </td>
                          <td class="small muted">
                            {ago(w.createdAt)}
                            <div class="faint">{dateTime(w.createdAt)}</div>
                          </td>
                          <td class="end">
                            <Money v={w.amount} />
                          </td>
                          <td class="end">
                            <Show when={canWrite()}>
                              <div class="row" style={{ '--gap': '6px', 'justify-content': 'flex-end', 'flex-wrap': 'nowrap' }}>
                                <Show when={w.status === 'PENDING'}>
                                  <button class="btn btn-ok btn-sm" disabled={busy() === w.id} onClick={() => act(w, 'approve')}>
<Icon name="check" />
                                    وافق
                                  </button>
                                </Show>
                                <Show when={w.status === 'APPROVED'}>
                                  <button class="btn btn-primary btn-sm" disabled={busy() === w.id} onClick={() => act(w, 'paid')}>
<Icon name="bank" />
                                    تم التحويل
                                  </button>
                                </Show>
                                <Show when={w.status === 'PENDING' || w.status === 'APPROVED'}>
                                  <button
                                    class="btn btn-danger btn-sm"
                                    disabled={busy() === w.id}
                                    onClick={() => {
                                      setReason('');
                                      setRejecting(w);
                                    }}
                                  >
<Icon name="x" />
                                    ارفض
                                  </button>
                                </Show>
                              </div>
                            </Show>
                          </td>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </div>
              <Pager page={page()} pageSize={PAGE_SIZE} total={list.data!.total} onPage={(p) => setParams({ page: p })} />
            </Show>
          </Show>
        </div>
      </Show>

      <FormModal
        open={!!rejecting()}
        onClose={() => setRejecting(null)}
        title="رفض طلب السحب"
        description={rejecting() ? `يعود ${da(rejecting()!.amount)} إلى رصيد ${rejecting()!.user.username}، ويصله السبب في إشعار.` : ''}
        submitLabel="ارفض وأرجع المبلغ"
        danger
        disabled={reason().trim().length < 3 || (rejecting()?.status === 'APPROVED' && !notPaid())}
        onSubmit={async () => {
          await post(`/admin/withdrawals/${rejecting()!.id}/reject`, { reason: reason().trim(), ...(rejecting()!.status === 'APPROVED' ? { confirmNotPaid: true } : {}) });
          setNotPaid(false);
          toast('رُفض الطلب وأُرجع المبلغ إلى الرصيد.');
          await refresh();
        }}
      >
        <label class="field">
          <span>السبب</span>
          <input class="input" placeholder="مثال: رقم RIP غير صحيح" value={reason()} onInput={(e) => setReason(e.currentTarget.value)} />
        </label>
        <Show when={rejecting()?.status === 'APPROVED'}>
          <label class="row" style={{ '--gap': '8px', 'align-items': 'flex-start' }}>
            <input type="checkbox" checked={notPaid()} onChange={(e) => setNotPaid(e.currentTarget.checked)} />
            <span>هذا الطلب موافَق عليه وقد يكون في ملف التحويل البنكي. أؤكد أن التحويل لم يُنفَّذ (وإلا سيُدفع المبلغ مرتين).</span>
          </label>
        </Show>
      </FormModal>
    </>
  );
}
