import { Icon } from '../components/icons';
import { useNavigate, useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/solid-query';
import { createSignal, For, Show } from 'solid-js';
import { Empty, ErrorBox, Field, FormModal, Loading, Money, Pager, RankBadge, Search, toast } from '../components/ui';
import { get, post } from '../lib/api';
import { date, n } from '../lib/fmt';
import { canWrite } from '../lib/session';
import type { Member, Page, Rank } from '../lib/types';

const PAGE_SIZE = 25;
export const useRanks = () => createQuery(() => ({ queryKey: ['ranks'], queryFn: () => get<Rank[]>('/admin/ranks'), staleTime: 300_000 }));

export default function Members() {
  const [params, setParams] = useSearchParams<{ q?: string; rankCode?: string; status?: string; page?: string; new?: string }>();
  const page = () => Number(params.page ?? 1);
  const nav = useNavigate();
  const ranks = useRanks();
  const [creating, setCreating] = createSignal(!!params.new);
  if (params.new) setParams({ new: undefined }, { replace: true });

  const list = createQuery(() => ({
    queryKey: ['members', params.q, params.rankCode, params.status, page()],
    queryFn: () => get<Page<Member>>('/admin/users', { q: params.q, rankCode: params.rankCode, status: params.status, page: page(), pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  }));

  return (
    <>
      <div class="page-head">
        <div>
          <h1>الأعضاء</h1>
          <p>
            <Show when={list.data} fallback="…">
              {n(list.data!.total)} عضو{params.q || params.rankCode || params.status ? ' بهذه المعايير' : ''}
            </Show>
          </p>
        </div>
        <div class="row">
          <Search value={params.q ?? ''} onInput={(q) => setParams({ q: q || undefined, page: undefined })} placeholder="الاسم، الهاتف، البريد أو رمز العضو" />
          <select class="select" style={{ width: 'auto' }} value={params.rankCode ?? ''} onChange={(e) => setParams({ rankCode: e.currentTarget.value || undefined, page: undefined })} aria-label="الرتبة">
            <option value="">كل الرتب</option>
            <For each={ranks.data}>{(r) => <option value={r.code}>{r.name}</option>}</For>
          </select>
          <select class="select" style={{ width: 'auto' }} value={params.status ?? ''} onChange={(e) => setParams({ status: e.currentTarget.value || undefined, page: undefined })} aria-label="الحالة">
            <option value="">نشطون وموقوفون</option>
            <option value="ACTIVE">النشطون</option>
            <option value="DISABLED">الموقوفون</option>
          </select>
          <Show when={canWrite()}>
            <button class="btn btn-primary" onClick={() => setCreating(true)}>
<Icon name="userPlus" />
              إضافة عضو
            </button>
          </Show>
        </div>
      </div>

      <Show when={!list.isError} fallback={<ErrorBox error={list.error} retry={() => list.refetch()} />}>
        <div class="panel">
          <Show when={list.data} fallback={<Loading rows={10} />}>
            <Show when={list.data!.items.length} fallback={<Empty title="لا يوجد أعضاء بهذه المعايير">جرّب جزءاً من الاسم أو آخر أرقام الهاتف.</Empty>}>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>العضو</th>
                      <th>الهاتف</th>
                      <th>الرتبة</th>
                      <th>التفعيل</th>
                      <th class="end">المدعوون مباشرة</th>
                      <th class="end">الرصيد</th>
                      <th>انضم</th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={list.data!.items}>
                      {(m) => (
                        <tr class="link" onClick={() => nav(`/members/${m.id}`)}>
                          <td>
                            <a href={`/members/${m.id}`} class="cell-title" style={{ 'text-decoration': 'none' }} onClick={(e) => e.preventDefault()}>
                              {m.username}
                            </a>
                            <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                              {m.id}
                              {m.status === 'DISABLED' ? ' (موقوف)' : ''}
                            </div>
                          </td>
                          <td class="ltr num" style={{ 'text-align': 'right' }}>
                            {m.phone}
                          </td>
                          <td>
                            <RankBadge tier={m.rank.tier} name={m.rank.name} manual={m.rankManual} />
                          </td>
                          <td>
                            <div class="row" style={{ '--gap': '4px' }}>
                              <For each={m.memberships} fallback={<span class="faint small">غير مفعّل</span>}>
                                {(ms) => <span class="pill ok">{ms.track === 'COURSE' ? 'دورات' : 'منتجات'}</span>}
                              </For>
                            </div>
                          </td>
                          <td class="end num">{n(m._count?.downline)}</td>
                          <td class="end">
                            <Money v={m.balance} />
                          </td>
                          <td class="muted small">{date(m.createdAt)}</td>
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
      <CreateMember open={creating()} onClose={() => setCreating(false)} onCreated={(id) => nav(`/members/${id}`)} />
    </>
  );
}

function CreateMember(props: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = createSignal({ username: '', phone: '', email: '', password: '', sponsorCode: '' });
  const set = (k: keyof ReturnType<typeof f>) => (e: { currentTarget: HTMLInputElement }) => setF({ ...f(), [k]: e.currentTarget.value });
  return (
    <FormModal
      open={props.open}
      onClose={props.onClose}
      title="إضافة عضو"
      description="للأعضاء الذين لا يستطيعون التسجيل من التطبيق. يدخل العضو برقم هاتفه وكلمة المرور التي تحددها هنا."
      submitLabel="أنشئ الحساب"
      onSubmit={async () => {
        const v = f();
        const u = await post<{ id: string }>('/admin/users', {
          username: v.username,
          phone: v.phone,
          email: v.email || undefined,
          password: v.password,
          sponsorCode: v.sponsorCode.trim() || null,
        });
        await qc.invalidateQueries({ queryKey: ['members'] });
        toast(`أُنشئ الحساب ${u.id}.`);
        props.onCreated(u.id);
      }}
    >
      <div class="grid-2">
        <Field label="الاسم">
          <input class="input" required minLength={2} value={f().username} onInput={set('username')} />
        </Field>
        <Field label="رقم الهاتف" hint="مثال: 0555123456">
          <input class="input ltr" required inputMode="tel" value={f().phone} onInput={set('phone')} />
        </Field>
        <Field label="البريد الإلكتروني (اختياري)">
          <input class="input ltr" type="email" value={f().email} onInput={set('email')} />
        </Field>
        <Field label="كلمة المرور" hint="8 أحرف على الأقل">
          <input class="input ltr" required minLength={8} value={f().password} onInput={set('password')} />
        </Field>
      </div>
      <Field label="رمز الراعي" hint="اتركه فارغاً إن لم يكن للعضو راعٍ.">
        <input class="input ltr" value={f().sponsorCode} onInput={set('sponsorCode')} />
      </Field>
    </FormModal>
  );
}
