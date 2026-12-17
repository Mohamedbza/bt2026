import { Icon } from '../components/icons';
import { A, useParams, useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/solid-query';
import { createEffect, createSignal, For, Match, on, Show, Switch } from 'solid-js';
import { Empty, ErrorBox, Field, FormModal, Loading, Money, OrderPill, Pager, RankBadge, Tabs, toast, WithdrawalPill } from '../components/ui';
import { get, patch, post } from '../lib/api';
import { da, date, dateTime, daysLeft, n } from '../lib/fmt';
import { LEDGER, MEMBERSHIP_SOURCE, TIER, TRACK, TRACKS } from '../lib/labels';
import { canWrite, isSuper } from '../lib/session';
import type { LedgerEntry, MemberDetail, NetworkNode, Order, Page, Tier, Track, Withdrawal } from '../lib/types';
import { useRanks } from './Members';

type Tab = 'overview' | 'ledger' | 'network' | 'upline' | 'orders' | 'withdrawals';
type Action = null | 'membership' | 'rank' | 'sponsor' | 'adjust' | 'password' | 'edit' | 'status';

// One key per adjustment form: a double click records the adjustment once.
let adjustKey = crypto.randomUUID();

export default function MemberPage() {
  const params = useParams<{ id: string }>();
  const [sp, setSp] = useSearchParams<{ tab?: Tab }>();
  const tab = () => sp.tab ?? 'overview';
  const [action, setAction] = createSignal<Action>(null);

  const q = createQuery(() => ({ queryKey: ['member', params.id], queryFn: () => get<MemberDetail>(`/admin/users/${params.id}`) }));

  return (
    <Show when={!q.isError} fallback={<ErrorBox error={q.error} retry={() => q.refetch()} />}>
      <Show when={q.data} fallback={<Loading rows={10} />}>
        {(d) => {
          const p = () => d().profile;
          const active = (t: Track) => d().membershipHistory.find((m) => m.track === t && new Date(m.expiresAt) > new Date() && new Date(m.startsAt) <= new Date());
          const latest = (t: Track) =>
            d()
              .membershipHistory.filter((m) => m.track === t)
              .sort((a, b) => +new Date(b.expiresAt) - +new Date(a.expiresAt))[0];
          return (
            <>
              <div class="crumbs" style={{ padding: '0 0 12px', 'border-bottom': 0 }}>
                <A href="/members" class="muted">
                  الأعضاء
                </A>
                <span class="faint">/</span>
                <span>{p().username}</span>
              </div>

              <section class="panel" style={{ 'margin-bottom': '16px' }}>
                <div class="member-head">
                  <div class="avatar">
                    <Show when={p().avatarUrl} fallback={p().username.slice(0, 1)}>
                      <img src={p().avatarUrl!} alt="" />
                    </Show>
                  </div>
                  <div class="stack" style={{ '--gap': '6px' }}>
                    <div class="row">
                      <h1 style={{ 'font-size': '1.4rem' }}>{p().username}</h1>
                      <RankBadge tier={p().rank.tier} name={p().rank.name} manual={p().rankManual} />
                      <Show when={p().status === 'DISABLED'}>
                        <span class="pill bad">موقوف</span>
                      </Show>
                    </div>
                    <div class="row small muted">
                      <span class="ltr">{p().id}</span>
                      <span class="ltr">{p().phone}</span>
                      <Show when={p().email}>
                        <span class="ltr">{p().email}</span>
                      </Show>
                      <span>
                        الراعي:{' '}
                        <Show when={p().sponsor} fallback="لا يوجد">
                          <A href={`/members/${p().sponsor!.id}`}>{p().sponsor!.username}</A>
                        </Show>
                      </span>
                      <span>انضم {date(p().createdAt)}</span>
                    </div>
                  </div>
                  <div class="balance-block">
                    <div class="muted small">الرصيد القابل للسحب</div>
                    <div class="big">
                      <Money v={p().balance} />
                    </div>
                  </div>
                </div>
              </section>

              <div class="member-cols">
                <div class="stack" style={{ '--gap': '14px' }}>
                  <Tabs
                    label="أقسام العضو"
                    value={tab()}
                    onChange={(t) => setSp({ tab: t === 'overview' ? undefined : t })}
                    items={[
                      { value: 'overview', label: 'نظرة عامة' },
                      { value: 'ledger', label: 'الدفتر' },
                      { value: 'network', label: `الشبكة (${n(d().network.total)})` },
                      { value: 'upline', label: 'الرعاة فوقه' },
                      { value: 'orders', label: 'الطلبات' },
                      { value: 'withdrawals', label: 'السحوبات' },
                    ]}
                  />
                  <Switch>
                    <Match when={tab() === 'overview'}>
                      <div class="grid-2" style={{ 'align-items': 'start' }}>
                        <section class="panel panel-pad">
                          <div class="section-title">من أين جاء الرصيد</div>
                          <dl class="kv">
                            <dt>عمولات مباشرة (المستوى 1)</dt>
                            <dd><Money v={d().earnings.direct} /></dd>
                            <dt>عمولات الشبكة (المستوى 2 فأكثر)</dt>
                            <dd><Money v={d().earnings.upline} /></dd>
                            <dt class="faint small">منها من الدورات / المنتجات</dt>
                            <dd class="faint small num">
                              {da(d().earnings.courses.direct + d().earnings.courses.upline)} / {da(d().earnings.products.direct + d().earnings.products.upline)}
                            </dd>
                            <Show when={d().earnings.adjustments}>
                              <dt>تعديلات يدوية ورصيد الترحيل</dt>
                              <dd><Money v={d().earnings.adjustments} sign /></dd>
                            </Show>
                            <dt>سُحب أو محجوز لطلب سحب</dt>
                            <dd><Money v={-d().earnings.withdrawn} sign /></dd>
                            <dt class="sum">الرصيد</dt>
                            <dd class="sum"><Money v={d().earnings.balance} /></dd>
                          </dl>
                        </section>
                        <section class="panel panel-pad stack">
                          <div>
                            <div class="section-title">التفعيل</div>
                            <dl class="kv">
                              <For each={['COURSE', 'PRODUCT'] as Track[]}>
                                {(t) => (
                                  <>
                                    <dt>{TRACKS[t]}</dt>
                                    <dd>
                                      <Show
                                        when={active(t)}
                                        fallback={
                                          <span class="pill off">{latest(t) ? `انتهى ${date(latest(t)!.expiresAt)}` : 'غير مفعّل'}</span>
                                        }
                                      >
                                        {(m) => (
                                          <span class={`pill ${daysLeft(m().expiresAt) <= 7 ? 'wait' : 'ok'}`}>
                                            حتى {date(m().expiresAt)} ({n(daysLeft(m().expiresAt))} يوماً)
                                          </span>
                                        )}
                                      </Show>
                                    </dd>
                                  </>
                                )}
                              </For>
                            </dl>
                          </div>
                          <div>
                            <div class="section-title">الشبكة</div>
                            <dl class="kv">
                              <dt>دعاهم مباشرة</dt>
                              <dd class="num">{n(d().network.direct)}</dd>
                              <dt>كل من تحته</dt>
                              <dd class="num">{n(d().network.total)}</dd>
                              <dt>مفعّلون منهم</dt>
                              <dd class="num">{n(d().network.active)}</dd>
                              <dt>أعمق مستوى</dt>
                              <dd class="num">{n(d().network.depth)}</dd>
                            </dl>
                          </div>
                        </section>
                        <section class="panel" style={{ 'grid-column': '1 / -1' }}>
                          <div class="panel-head">
                            <h3>سجل التفعيل</h3>
                          </div>
                          <Show when={d().membershipHistory.length} fallback={<Empty title="لم يُفعَّل قط">يُفعَّل العضو تلقائياً عند قبول أول طلب يتضمن رسوم التفعيل.</Empty>}>
                            <table class="table">
                              <thead>
                                <tr>
                                  <th>المسار</th>
                                  <th>من</th>
                                  <th>إلى</th>
                                  <th>المصدر</th>
                                  <th>ملاحظة</th>
                                </tr>
                              </thead>
                              <tbody>
                                <For each={d().membershipHistory}>
                                  {(m) => (
                                    <tr>
                                      <td>{TRACKS[m.track]}</td>
                                      <td>{date(m.startsAt)}</td>
                                      <td>{date(m.expiresAt)}</td>
                                      <td>{MEMBERSHIP_SOURCE[m.source] ?? m.source}</td>
                                      <td class="muted small">{m.note ?? ''}</td>
                                    </tr>
                                  )}
                                </For>
                              </tbody>
                            </table>
                          </Show>
                        </section>
                      </div>
                    </Match>
                    <Match when={tab() === 'ledger'}>
                      <LedgerTab id={params.id} />
                    </Match>
                    <Match when={tab() === 'network'}>
                      <NetworkTab id={params.id} name={p().username} />
                    </Match>
                    <Match when={tab() === 'upline'}>
                      <UplineTab id={params.id} />
                    </Match>
                    <Match when={tab() === 'orders'}>
                      <OrdersTab id={params.id} />
                    </Match>
                    <Match when={tab() === 'withdrawals'}>
                      <WithdrawalsTab id={params.id} />
                    </Match>
                  </Switch>
                </div>

                <aside class="panel" aria-label="إجراءات">
                  <div class="panel-head">
                    <h3 class="row" style={{ "--gap": "8px" }}>
                      <Icon name="sliders" size={18} /> إجراءات
                    </h3>
                  </div>
                  <div class="action-list">
                    <button class="act t-mint" disabled={!canWrite()} onClick={() => setAction('membership')}>
                      <span class="act-ic">
                        <Icon name="clock" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>تفعيل يدوي أو تمديد</b>
                        <small>لدفعة نقدية أو تعويض. يُسجَّل في سجل التفعيل.</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class="act t-amber" disabled={!canWrite()} onClick={() => setAction('rank')}>
                      <span class="act-ic">
                        <Icon name="rank" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>تغيير الرتبة</b>
                        <small>{p().rankManual ? 'الرتبة محددة يدوياً حالياً.' : 'تُحسب تلقائياً من مشترياته.'}</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class="act t-navy" disabled={!canWrite()} onClick={() => setAction('sponsor')}>
                      <span class="act-ic">
                        <Icon name="network" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>نقل إلى راعٍ آخر</b>
                        <small>يغيّر من يربح من مشترياته القادمة فقط.</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class="act t-amber" disabled={!isSuper()} onClick={() => setAction('adjust')}>
                      <span class="act-ic">
                        <Icon name="coins" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>تعديل الرصيد</b>
                        <small>{isSuper() ? 'قيد يدوي في الدفتر مع سبب.' : 'للمشرف العام فقط.'}</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class="act t-navy" disabled={!canWrite()} onClick={() => setAction('edit')}>
                      <span class="act-ic">
                        <Icon name="edit" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>تعديل البيانات</b>
                        <small>الاسم، الهاتف، البريد، العنوان.</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class="act t-navy" disabled={!canWrite()} onClick={() => setAction('password')}>
                      <span class="act-ic">
                        <Icon name="key" size={20} />
                      </span>
                      <span class="act-tx">
                        <b>تعيين كلمة مرور جديدة</b>
                        <small>يُسجَّل خروجه من كل الأجهزة.</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                    <button class={`act ${p().status === 'ACTIVE' ? 't-coral' : 't-mint'}`} disabled={!canWrite()} onClick={() => setAction('status')}>
                      <span class="act-ic">
                        <Icon name={p().status === 'ACTIVE' ? 'power' : 'check'} size={20} />
                      </span>
                      <span class="act-tx">
                        <b>{p().status === 'ACTIVE' ? 'إيقاف الحساب' : 'إعادة تفعيل الحساب'}</b>
                        <small>{p().status === 'ACTIVE' ? 'لا يستطيع الدخول ولا يربح عمولات.' : 'يعود للدخول والربح.'}</small>
                      </span>
                      <Icon name="next" size={16} class="act-go" />
                    </button>
                  </div>
                </aside>
              </div>

              <Actions action={action()} close={() => setAction(null)} d={d()} />
            </>
          );
        }}
      </Show>
    </Show>
  );
}

function Actions(props: { action: Action; close: () => void; d: MemberDetail }) {
  const qc = useQueryClient();
  const ranks = useRanks();
  const p = () => props.d.profile;
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['member', p().id] }), qc.invalidateQueries({ queryKey: ['members'] })]);

  const [track, setTrack] = createSignal<Track>('COURSE');
  const [days, setDays] = createSignal(365);
  const [note, setNote] = createSignal('');
  const [rank, setRank] = createSignal<string>('');
  const [sponsor, setSponsor] = createSignal('');
  const [amount, setAmount] = createSignal('');
  const [pw, setPw] = createSignal('');
  const [edit, setEdit] = createSignal({ username: '', phone: '', email: '', shippingAddress: '' });
  const open = (a: Action) => props.action === a;

  // reset fields each time a dialog opens
  const reset = (a: Action) => {
    setNote('');
    setAmount('');
    setPw('');
    if (a === 'rank') setRank(p().rankManual ? p().rankCode : '');
    if (a === 'sponsor') setSponsor(p().sponsorId ?? '');
    if (a === 'edit') setEdit({ username: p().username, phone: p().phone, email: p().email ?? '', shippingAddress: p().shippingAddress ?? '' });
  };
  createEffect(on(() => props.action, reset));

  return (
    <>
      <FormModal
        open={open('membership')}
        onClose={props.close}
        title="تفعيل يدوي"
        description="إن كان العضو مفعّلاً، تُضاف المدة إلى تاريخ الانتهاء الحالي."
        submitLabel="فعّل"
        disabled={note().trim().length < 3}
        onSubmit={async () => {
          await post(`/admin/users/${p().id}/memberships`, { track: track(), days: days(), note: note().trim() });
          await refresh();
          toast(`فُعّل ${p().username} على ${TRACKS[track()]} لمدة ${days()} يوماً.`);
        }}
      >
        <div class="grid-2">
          <Field label="المسار">
            <select class="select" value={track()} onChange={(e) => setTrack(e.currentTarget.value as Track)}>
              <option value="COURSE">{TRACKS.COURSE}</option>
              <option value="PRODUCT">{TRACKS.PRODUCT}</option>
            </select>
          </Field>
          <Field label="المدة بالأيام">
            <input class="input num" type="number" min={1} max={3650} value={days()} onInput={(e) => setDays(Number(e.currentTarget.value))} />
          </Field>
        </div>
        <Field label="السبب" hint="مثال: دفع نقداً في المكتب، إيصال رقم 1234.">
          <input class="input" value={note()} onInput={(e) => setNote(e.currentTarget.value)} />
        </Field>
      </FormModal>

      <FormModal
        open={open('rank')}
        onClose={props.close}
        title="تغيير الرتبة"
        description="الرتبة اليدوية لا تتغير تلقائياً مع المشتريات. اختر «تلقائي» لإعادة الحساب من مشترياته."
        submitLabel="احفظ الرتبة"
        onSubmit={async () => {
          await post(`/admin/users/${p().id}/rank`, { rankCode: rank() || null });
          await refresh();
          toast('حُفظت الرتبة.');
        }}
      >
        <Field label="الرتبة">
          <select class="select" value={rank()} onChange={(e) => setRank(e.currentTarget.value)}>
            <option value="">تلقائي حسب المشتريات</option>
            <For each={ranks.data}>
              {(r) => (
                <option value={r.code}>
                  {r.name} (تربح بنسب {TIER[r.tier]})
                </option>
              )}
            </For>
          </select>
        </Field>
      </FormModal>

      <FormModal
        open={open('sponsor')}
        onClose={props.close}
        title="نقل إلى راعٍ آخر"
        description="العمولات السابقة لا تتغير. من الآن، يربح الراعي الجديد ومن فوقه من مشتريات هذا العضو وشبكته."
        submitLabel="انقل العضو"
        disabled={note().trim().length < 3}
        onSubmit={async () => {
          await post(`/admin/users/${p().id}/sponsor`, { sponsorId: sponsor().trim() || null, reason: note().trim() });
          await refresh();
          toast('نُقل العضو.');
        }}
      >
        <Field label="رمز الراعي الجديد" hint="اتركه فارغاً ليصبح العضو بدون راعٍ.">
          <input class="input ltr" value={sponsor()} onInput={(e) => setSponsor(e.currentTarget.value)} />
        </Field>
        <Field label="السبب">
          <input class="input" value={note()} onInput={(e) => setNote(e.currentTarget.value)} />
        </Field>
      </FormModal>

      <FormModal
        open={open('adjust')}
        onClose={props.close}
        title="تعديل الرصيد"
        description={`الرصيد الحالي ${da(p().balance)}. اكتب مبلغاً موجباً للإضافة أو سالباً للخصم. يظهر القيد في دفتر العضو ولا يمكن حذفه.`}
        submitLabel={Number(amount()) < 0 ? `اخصم ${da(Math.abs(Number(amount())))}` : `أضف ${da(Number(amount()) || 0)}`}
        danger={Number(amount()) < 0}
        disabled={!Number.isInteger(Number(amount())) || Number(amount()) === 0 || note().trim().length < 3}
        onSubmit={async () => {
          await post(`/admin/users/${p().id}/adjustments`, { amount: Number(amount()), reason: note().trim(), idempotencyKey: adjustKey });
          adjustKey = crypto.randomUUID();
          await refresh();
          await qc.invalidateQueries({ queryKey: ['ledger', p().id] });
          toast('سُجّل التعديل في الدفتر.');
        }}
      >
        <Field label="المبلغ بالدينار" hint="أرقام صحيحة فقط، مثل 1500 أو ‎-500">
          <input class="input num ltr" inputMode="numeric" value={amount()} onInput={(e) => setAmount(e.currentTarget.value.replace(/[^\d-]/g, ''))} />
        </Field>
        <Field label="السبب">
          <input class="input" value={note()} onInput={(e) => setNote(e.currentTarget.value)} />
        </Field>
      </FormModal>

      <FormModal
        open={open('password')}
        onClose={props.close}
        title="تعيين كلمة مرور جديدة"
        description="أبلغ العضو بكلمة المرور الجديدة عبر قناة آمنة. سيُسجَّل خروجه من كل أجهزته."
        submitLabel="عيّن كلمة المرور"
        disabled={pw().length < 8}
        onSubmit={async () => {
          await post(`/admin/users/${p().id}/password`, { newPassword: pw() });
          toast('عُيّنت كلمة المرور الجديدة.');
        }}
      >
        <Field label="كلمة المرور الجديدة" hint="8 أحرف على الأقل">
          <input class="input ltr" value={pw()} onInput={(e) => setPw(e.currentTarget.value)} />
        </Field>
      </FormModal>

      <FormModal
        open={open('edit')}
        onClose={props.close}
        title="تعديل بيانات العضو"
        submitLabel="احفظ"
        onSubmit={async () => {
          const v = edit();
          await patch(`/admin/users/${p().id}`, {
            username: v.username,
            phone: v.phone,
            email: v.email.trim() || null,
            shippingAddress: v.shippingAddress.trim() || null,
          });
          await refresh();
          toast('حُفظت البيانات.');
        }}
      >
        <div class="grid-2">
          <Field label="الاسم">
            <input class="input" value={edit().username} onInput={(e) => setEdit({ ...edit(), username: e.currentTarget.value })} />
          </Field>
          <Field label="الهاتف">
            <input class="input ltr" value={edit().phone} onInput={(e) => setEdit({ ...edit(), phone: e.currentTarget.value })} />
          </Field>
        </div>
        <Field label="البريد الإلكتروني">
          <input class="input ltr" type="email" value={edit().email} onInput={(e) => setEdit({ ...edit(), email: e.currentTarget.value })} />
        </Field>
        <Field label="عنوان التوصيل">
          <textarea class="textarea" value={edit().shippingAddress} onInput={(e) => setEdit({ ...edit(), shippingAddress: e.currentTarget.value })} />
        </Field>
      </FormModal>

      <FormModal
        open={open('status')}
        onClose={props.close}
        title={p().status === 'ACTIVE' ? `إيقاف حساب ${p().username}` : `إعادة تفعيل حساب ${p().username}`}
        description={
          p().status === 'ACTIVE'
            ? 'يُسجَّل خروجه فوراً، ولا يستطيع الدخول، ولا يربح عمولات ما دام موقوفاً. رصيده يبقى كما هو.'
            : 'يستطيع الدخول من جديد ويعود للربح من مشتريات شبكته القادمة.'
        }
        submitLabel={p().status === 'ACTIVE' ? 'أوقف الحساب' : 'أعد التفعيل'}
        danger={p().status === 'ACTIVE'}
        onSubmit={async () => {
          const disabling = p().status === 'ACTIVE';
          await patch(`/admin/users/${p().id}`, { status: disabling ? 'DISABLED' : 'ACTIVE' });
          await refresh();
          toast(disabling ? 'أُوقف الحساب.' : 'أُعيد تفعيل الحساب.');
        }}
      >
        <span />
      </FormModal>
    </>
  );
}

function LedgerTab(props: { id: string }) {
  const [page, setPage] = createSignal(1);
  const q = createQuery(() => ({
    queryKey: ['ledger', props.id, page()],
    queryFn: () => get<Page<LedgerEntry>>(`/admin/users/${props.id}/ledger`, { page: page(), pageSize: 30 }),
    placeholderData: keepPreviousData,
  }));
  return (
    <section class="panel">
      <Show when={!q.isError} fallback={<div class="panel-pad"><ErrorBox error={q.error} /></div>}>
        <Show when={q.data} fallback={<Loading />}>
          <Show when={q.data!.items.length} fallback={<Empty title="الدفتر فارغ">ستظهر هنا كل عمولة وسحب وتعديل.</Empty>}>
            <table class="table">
              <thead>
                <tr>
                  <th>القيد</th>
                  <th>التفاصيل</th>
                  <th>التاريخ</th>
                  <th class="end">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                <For each={q.data!.items}>
                  {(e) => (
                    <tr>
                      <td>{LEDGER[e.type] ?? e.type}</td>
                      <td class="small muted">
                        <Show when={e.orderId}>
                          <A href={`/orders?status=ALL&id=${e.orderId}`}>الطلب</A>
                          {e.level ? `، المستوى ${e.level}` : ''}
                          {e.rateBp ? ` (${e.rateBp / 100}%)` : ''}
                        </Show>
                        <Show when={e.withdrawalId}>
                          <A href={`/withdrawals?status=ALL&userId=${props.id}`}>طلب السحب</A>
                        </Show>
                        <Show when={e.note}> {e.note}</Show>
                      </td>
                      <td class="small muted">{dateTime(e.createdAt)}</td>
                      <td class="end">
                        <Money v={e.amount} sign />
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <Pager page={page()} pageSize={30} total={q.data!.total} onPage={setPage} />
          </Show>
        </Show>
      </Show>
    </section>
  );
}

function NetworkTab(props: { id: string; name: string }) {
  const [path, setPath] = createSignal<{ id: string; name: string }[]>([{ id: props.id, name: props.name }]);
  const [page, setPage] = createSignal(1);
  const node = () => path()[path().length - 1]!;
  const q = createQuery(() => ({
    queryKey: ['network', node().id, page()],
    queryFn: () => get<Page<NetworkNode>>(`/admin/users/${node().id}/network`, { page: page(), pageSize: 25 }),
    placeholderData: keepPreviousData,
  }));
  const open = (n: NetworkNode) => {
    setPath([...path(), { id: n.id, name: n.username }]);
    setPage(1);
  };
  return (
    <section class="panel">
      <nav class="crumbs" aria-label="المسار في الشجرة">
        <For each={path()}>
          {(c, i) => (
            <>
              <Show when={i()}>
                <span class="faint">←</span>
              </Show>
              <button
                onClick={() => {
                  setPath(path().slice(0, i() + 1));
                  setPage(1);
                }}
              >
                {c.name}
              </button>
            </>
          )}
        </For>
      </nav>
      <Show when={q.data} fallback={<Loading />}>
        <Show when={q.data!.items.length} fallback={<Empty title={`${node().name} لم يدعُ أحداً بعد`} />}>
          <table class="table">
            <thead>
              <tr>
                <th>العضو</th>
                <th>التفعيل</th>
                <th class="end">دعاهم مباشرة</th>
                <th>انضم</th>
              </tr>
            </thead>
            <tbody>
              <For each={q.data!.items}>
                {(m) => (
                  <tr>
                    <td>
                      <A href={`/members/${m.id}`} class="cell-title" style={{ 'text-decoration': 'none' }}>
                        {m.username}
                      </A>
                      <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                        {m.id}
                      </div>
                    </td>
                    <td>
                      <div class="row" style={{ '--gap': '4px' }}>
                        <Show when={m.courseActive}>
                          <span class="pill ok">دورات</span>
                        </Show>
                        <Show when={m.productActive}>
                          <span class="pill ok">منتجات</span>
                        </Show>
                        <Show when={!m.courseActive && !m.productActive}>
                          <span class="faint small">غير مفعّل</span>
                        </Show>
                      </div>
                    </td>
                    <td class="end">
                      <Show when={m.directCount} fallback={<span class="faint num">0</span>}>
                        <button class="btn btn-sm" onClick={() => open(m)}>
<Icon name="network" />
                          <span class="num">{n(m.directCount)}</span> عرض شبكته
                        </button>
                      </Show>
                    </td>
                    <td class="small muted">{date(m.createdAt)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <Pager page={page()} pageSize={25} total={q.data!.total} onPage={setPage} />
        </Show>
      </Show>
    </section>
  );
}

function UplineTab(props: { id: string }) {
  const q = createQuery(() => ({
    queryKey: ['upline', props.id],
    queryFn: () => get<{ id: string; level: number; tier: Tier; status: string }[]>(`/admin/users/${props.id}/upline`),
  }));
  return (
    <section class="panel">
      <div class="panel-head">
        <p class="muted small">هؤلاء من يربحون من مشتريات هذا العضو، من الراعي المباشر صعوداً، إذا كانوا مفعّلين.</p>
      </div>
      <Show when={q.data} fallback={<Loading />}>
        <Show when={q.data!.length} fallback={<Empty title="لا يوجد راعٍ">هذا العضو في أعلى الشجرة.</Empty>}>
          <table class="table">
            <thead>
              <tr>
                <th>المستوى</th>
                <th>العضو</th>
                <th>تربح بنسب</th>
              </tr>
            </thead>
            <tbody>
              <For each={q.data}>
                {(u) => (
                  <tr>
                    <td class="num">{u.level}</td>
                    <td>
                      <A href={`/members/${u.id}`} class="ltr">
                        {u.id}
                      </A>
                      {u.status === 'DISABLED' ? <span class="pill bad" style={{ 'margin-inline-start': '8px' }}>موقوف</span> : null}
                    </td>
                    <td>
                      <RankBadge tier={u.tier} name={TIER[u.tier]} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Show>
      </Show>
    </section>
  );
}

function OrdersTab(props: { id: string }) {
  const [page, setPage] = createSignal(1);
  const q = createQuery(() => ({
    queryKey: ['orders', 'user', props.id, page()],
    queryFn: () => get<Page<Order>>('/admin/orders', { userId: props.id, page: page(), pageSize: 20 }),
    placeholderData: keepPreviousData,
  }));
  return (
    <section class="panel">
      <Show when={q.data} fallback={<Loading />}>
        <Show when={q.data!.items.length} fallback={<Empty title="لا طلبات" />}>
          <table class="table">
            <thead>
              <tr>
                <th>العنصر</th>
                <th>الحالة</th>
                <th>التاريخ</th>
                <th class="end">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              <For each={q.data!.items}>
                {(o) => (
                  <tr>
                    <td>
                      <A href={`/orders?status=ALL&id=${o.id}`} class="cell-title" style={{ 'text-decoration': 'none' }}>
                        {o.itemTitle}
                      </A>
                      <div class="cell-sub">{TRACK[o.track]}</div>
                    </td>
                    <td>
                      <OrderPill s={o.status} />
                    </td>
                    <td class="small muted">{dateTime(o.createdAt)}</td>
                    <td class="end">
                      <Money v={o.total} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <Pager page={page()} pageSize={20} total={q.data!.total} onPage={setPage} />
        </Show>
      </Show>
    </section>
  );
}

function WithdrawalsTab(props: { id: string }) {
  const q = createQuery(() => ({
    queryKey: ['withdrawals', 'user', props.id],
    queryFn: () => get<Page<Withdrawal>>('/admin/withdrawals', { userId: props.id, pageSize: 50 }),
  }));
  return (
    <section class="panel">
      <Show when={q.data} fallback={<Loading />}>
        <Show when={q.data!.items.length} fallback={<Empty title="لا سحوبات" />}>
          <table class="table">
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الحالة</th>
                <th>الحساب</th>
                <th class="end">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              <For each={q.data!.items}>
                {(w) => (
                  <tr>
                    <td class="small muted">{dateTime(w.createdAt)}</td>
                    <td>
                      <WithdrawalPill s={w.status} />
                      <Show when={w.rejectReason}>
                        <div class="cell-sub">{w.rejectReason}</div>
                      </Show>
                    </td>
                    <td class="small">{w.fullName}</td>
                    <td class="end">
                      <Money v={w.amount} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Show>
      </Show>
    </section>
  );
}
