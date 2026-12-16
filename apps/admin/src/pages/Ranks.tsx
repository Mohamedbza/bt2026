import { Icon } from '../components/icons';
import { useQueryClient } from '@tanstack/solid-query';
import { createSignal, For, Show } from 'solid-js';
import { ErrorBox, Field, FormModal, Loading, RankBadge, toast, toastError } from '../components/ui';
import { del, patch, post } from '../lib/api';
import { n } from '../lib/fmt';
import { TIER } from '../lib/labels';
import { isSuper } from '../lib/session';
import type { Rank, Tier } from '../lib/types';
import { useRanks } from './Members';

// Read-only view of the plan, so admins see the numbers the engine uses.
const L1: Record<Exclude<Tier, 'FREE'>, Record<Exclude<Tier, 'FREE'>, number>> = {
  BRONZE: { BRONZE: 25, SILVER: 20, GOLD: 15 },
  SILVER: { BRONZE: 25, SILVER: 25, GOLD: 20 },
  GOLD: { BRONZE: 25, SILVER: 25, GOLD: 25 },
};
const UPLINE = [9, 7, 5, 4, 3, 2, 2, 1, 1];
const PAID: Exclude<Tier, 'FREE'>[] = ['BRONZE', 'SILVER', 'GOLD'];

export default function Ranks() {
  const q = useRanks();
  const qc = useQueryClient();
  const [editing, setEditing] = createSignal<Rank | 'new' | null>(null);
  const [f, setF] = createSignal({ code: '', name: '', tier: 'GOLD' as Tier, sortOrder: '40' });
  const open = (r: Rank | 'new') => {
    setF(r === 'new' ? { code: '', name: '', tier: 'GOLD', sortOrder: String(Math.max(40, ...(q.data ?? []).map((x) => x.sortOrder + 10))) } : { code: r.code, name: r.name, tier: r.tier, sortOrder: String(r.sortOrder) });
    setEditing(r);
  };
  const remove = async (r: Rank) => {
    try {
      await del(`/admin/ranks/${r.code}`);
      toast('حُذفت الرتبة.');
      await qc.invalidateQueries({ queryKey: ['ranks'] });
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1>الرتب وخطة العمولات</h1>
          <p>كل رتبة تربح بنسب إحدى الفئات الأربع. الرتب المخصصة يمنحها المشرف يدوياً.</p>
        </div>
        <Show when={isSuper()}>
          <button class="btn btn-primary" onClick={() => open('new')}>
<Icon name="plus" />
            رتبة جديدة
          </button>
        </Show>
      </div>

      <div class="dash-cols" style={{ 'align-items': 'start' }}>
        <section class="panel">
          <Show when={!q.isError} fallback={<div class="panel-pad"><ErrorBox error={q.error} /></div>}>
            <Show when={q.data} fallback={<Loading />}>
              <table class="table">
                <thead>
                  <tr>
                    <th>الرتبة</th>
                    <th>تربح بنسب</th>
                    <th>كيف تُمنح</th>
                    <th class="end">الأعضاء</th>
                    <th>
                      <span class="sr-only">إجراءات</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <For each={q.data}>
                    {(r) => (
                      <tr>
                        <td>
                          <RankBadge tier={r.tier} name={r.name} />
                          <Show when={!r.builtIn}>
                            <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                              {r.code}
                            </div>
                          </Show>
                        </td>
                        <td>{TIER[r.tier]}</td>
                        <td class="small muted">
                          {r.code === 'FREE' && 'عند التسجيل، لا يربح'}
                          {r.code === 'BRONZE' && 'أول طلب مقبول'}
                          {r.code === 'SILVER' && 'مشتريات دورات من 10,000 دج'}
                          {r.code === 'GOLD' && 'مشتريات دورات من 30,000 دج'}
                          {!r.builtIn && 'يدوياً من صفحة العضو'}
                        </td>
                        <td class="end num">{n(r.members)}</td>
                        <td class="end">
                          <Show when={isSuper() && !r.builtIn}>
                            <div class="row" style={{ '--gap': '4px', 'justify-content': 'flex-end' }}>
                              <button class="btn btn-sm" onClick={() => open(r)}>
<Icon name="edit" />
                                تعديل
                              </button>
                              <button class="btn btn-danger btn-sm" disabled={r.members > 0} title={r.members ? 'انقل أعضاءها أولاً' : undefined} onClick={() => remove(r)}>
<Icon name="trash" />
                                حذف
                              </button>
                            </div>
                          </Show>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </Show>
          </Show>
        </section>

        <section class="panel panel-pad stack" style={{ '--gap': '16px' }}>
          <div>
            <h3>المستوى 1: الراعي المباشر</h3>
            <p class="muted small">النسبة حسب رتبة الراعي (الصف) ورتبة المشتري (العمود).</p>
          </div>
          <table class="table">
            <thead>
              <tr>
                <th>الراعي \ المشتري</th>
                <For each={PAID}>{(b) => <th class="end">{TIER[b]}</th>}</For>
              </tr>
            </thead>
            <tbody>
              <For each={PAID}>
                {(s) => (
                  <tr>
                    <td>{TIER[s]}</td>
                    <For each={PAID}>{(b) => <td class="end num">{L1[s][b]}%</td>}</For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <div>
            <h3>المستويات 2 فأكثر</h3>
            <p class="muted small">المستوى 11 وما بعده: 1% لكل مستوى، بلا حد.</p>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>المستوى</th>
                  <For each={UPLINE}>{(_, i) => <th class="end num">{i() + 2}</th>}</For>
                  <th class="end">11+</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>النسبة</td>
                  <For each={UPLINE}>{(r) => <td class="end num">{r}%</td>}</For>
                  <td class="end num">1%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="small muted">النسب تُطبق على سعر الطلب فقط، بدون رسوم التفعيل. لا يربح إلا المفعّل على المسار نفسه وغير المجاني.</p>
        </section>
      </div>

      <FormModal
        open={!!editing()}
        onClose={() => setEditing(null)}
        title={editing() === 'new' ? 'رتبة جديدة' : 'تعديل الرتبة'}
        description="الرتبة المخصصة تحمل اسماً خاصاً وتربح بنسب الفئة التي تختارها."
        submitLabel="احفظ"
        onSubmit={async () => {
          const v = f();
          const body = { name: v.name, tier: v.tier, sortOrder: Number(v.sortOrder) };
          if (editing() === 'new') await post('/admin/ranks', { code: v.code.trim().toUpperCase(), ...body });
          else await patch(`/admin/ranks/${(editing() as Rank).code}`, body);
          await qc.invalidateQueries({ queryKey: ['ranks'] });
          toast('حُفظت الرتبة.');
        }}
      >
        <div class="grid-2">
          <Field label="الاسم الظاهر">
            <input class="input" required value={f().name} onInput={(e) => setF({ ...f(), name: e.currentTarget.value })} placeholder="مثال: ماسي" />
          </Field>
          <Field label="الرمز" hint="أحرف لاتينية كبيرة، لا يتغير بعد الإنشاء.">
            <input class="input ltr" required disabled={editing() !== 'new'} value={f().code} onInput={(e) => setF({ ...f(), code: e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} placeholder="DIAMOND" />
          </Field>
          <Field label="تربح بنسب">
            <select class="select" value={f().tier} onChange={(e) => setF({ ...f(), tier: e.currentTarget.value as Tier })}>
              <For each={['BRONZE', 'SILVER', 'GOLD', 'FREE'] as Tier[]}>{(t) => <option value={t}>{TIER[t]}</option>}</For>
            </select>
          </Field>
          <Field label="الترتيب" hint="رقم أكبر = أعلى في القوائم (31 فأكثر).">
            <input class="input num" type="number" min={31} value={f().sortOrder} onInput={(e) => setF({ ...f(), sortOrder: e.currentTarget.value })} />
          </Field>
        </div>
      </FormModal>
    </>
  );
}
