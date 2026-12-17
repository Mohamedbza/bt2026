import { Icon } from '../components/icons';
import { createQuery, useQueryClient } from '@tanstack/solid-query';
import { createSignal, For, Show } from 'solid-js';
import { Empty, ErrorBox, Field, FormModal, Loading, toast, toastError } from '../components/ui';
import { get, patch, post } from '../lib/api';
import { dateTime } from '../lib/fmt';
import { ROLE } from '../lib/labels';
import { isSuper, session } from '../lib/session';
import type { Admin, Role } from '../lib/types';

const ROLE_HINT: Record<Role, string> = {
  SUPER_ADMIN: 'كل شيء، بما فيه تعديل الأرصدة والمشرفين والرتب.',
  ADMIN: 'مراجعة الطلبات والسحوبات وإدارة الأعضاء والمتجر.',
  VIEWER: 'اطلاع فقط، دون أي تعديل.',
};

export default function Admins() {
  const qc = useQueryClient();
  const q = createQuery(() => ({ queryKey: ['admins'], queryFn: () => get<Admin[]>('/admin/admins'), enabled: isSuper() }));
  const [creating, setCreating] = createSignal(false);
  const [pwFor, setPwFor] = createSignal<Admin | null>(null);
  const [f, setF] = createSignal({ username: '', email: '', password: '', role: 'ADMIN' as Role });
  const [pw, setPw] = createSignal('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['admins'] });
  const update = async (a: Admin, body: Partial<{ role: Role; active: boolean; resetTwoFactor: true }>, msg: string) => {
    try {
      await patch(`/admin/admins/${a.id}`, body);
      toast(msg);
      await refresh();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Show when={isSuper()} fallback={<Empty title="هذه الصفحة للمشرف العام فقط" />}>
      <div class="page-head">
        <div>
          <h1>المشرفون</h1>
          <p>من يستطيع الدخول إلى لوحة الإدارة، وماذا يستطيع أن يفعل.</p>
        </div>
        <button
          class="btn btn-primary"
          onClick={() => {
            setF({ username: '', email: '', password: '', role: 'ADMIN' });
            setCreating(true);
          }}
        >
<Icon name="userPlus" />
          إضافة مشرف
        </button>
      </div>
      <section class="panel">
        <Show when={!q.isError} fallback={<div class="panel-pad"><ErrorBox error={q.error} /></div>}>
          <Show when={q.data} fallback={<Loading />}>
            <table class="table">
              <thead>
                <tr>
                  <th>المشرف</th>
                  <th>الصلاحية</th>
                  <th>آخر دخول</th>
                  <th>
                    <span class="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <For each={q.data}>
                  {(a) => {
                    const me = () => a.id === session()?.admin.id;
                    return (
                      <tr>
                        <td>
                          <div class="cell-title">
                            {a.username}
                            {me() ? ' (أنت)' : ''}
                          </div>
                          <div class="cell-sub ltr" style={{ 'text-align': 'right' }}>
                            {a.email}
                          </div>
                          <div class="cell-sub">
                            {a.totpEnabled ? 'الدخول بخطوتين: مفعّل' : 'الدخول بخطوتين: غير مفعّل'}
                            {a.lockedUntil && new Date(a.lockedUntil) > new Date() ? ' · مقفل مؤقتاً' : ''}
                          </div>
                        </td>
                        <td>
                          <select
                            class="select"
                            style={{ width: 'auto' }}
                            value={a.role}
                            disabled={me()}
                            aria-label={`صلاحية ${a.username}`}
                            onChange={(e) => update(a, { role: e.currentTarget.value as Role }, 'غُيّرت الصلاحية.')}
                          >
                            <For each={Object.keys(ROLE) as Role[]}>{(r) => <option value={r}>{ROLE[r]}</option>}</For>
                          </select>
                          <div class="cell-sub">{ROLE_HINT[a.role]}</div>
                        </td>
                        <td class="small muted">{a.active ? dateTime(a.lastLoginAt) : <span class="pill off">موقوف</span>}</td>
                        <td class="end">
                          <div class="row" style={{ '--gap': '4px', 'justify-content': 'flex-end' }}>
                            <button
                              class="btn btn-sm"
                              onClick={() => {
                                setPw('');
                                setPwFor(a);
                              }}
                            >
<Icon name="key" />
                              كلمة مرور جديدة
                            </button>
                            <Show when={!me() && a.totpEnabled}>
                              <button class="btn btn-sm" onClick={() => update(a, { resetTwoFactor: true }, 'أُعيد ضبط الدخول بخطوتين؛ سيفعّله المشرف من جديد.')}>
<Icon name="shield" />
                                إعادة ضبط الخطوتين
                              </button>
                            </Show>
                            <Show when={!me()}>
                              <button class="btn btn-warn btn-sm" style={{ color: a.active ? 'var(--red)' : undefined }} onClick={() => update(a, { active: !a.active }, a.active ? 'أُوقف المشرف وسُجّل خروجه.' : 'أُعيد تفعيل المشرف.')}>
<Icon name="power" />
                                {a.active ? 'إيقاف' : 'إعادة تفعيل'}
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    );
                  }}
                </For>
              </tbody>
            </table>
          </Show>
        </Show>
      </section>

      <FormModal
        open={creating()}
        onClose={() => setCreating(false)}
        title="إضافة مشرف"
        description="سلّم بيانات الدخول للمشرف شخصياً."
        submitLabel="أضف المشرف"
        onSubmit={async () => {
          await post('/admin/admins', f());
          await refresh();
          toast('أُضيف المشرف.');
        }}
      >
        <div class="grid-2">
          <Field label="اسم المستخدم">
            <input class="input ltr" required minLength={3} value={f().username} onInput={(e) => setF({ ...f(), username: e.currentTarget.value })} />
          </Field>
          <Field label="البريد الإلكتروني">
            <input class="input ltr" type="email" required value={f().email} onInput={(e) => setF({ ...f(), email: e.currentTarget.value })} />
          </Field>
        </div>
        <Field label="كلمة المرور" hint="8 أحرف على الأقل">
          <input class="input ltr" required minLength={8} value={f().password} onInput={(e) => setF({ ...f(), password: e.currentTarget.value })} />
        </Field>
        <Field label="الصلاحية" hint={ROLE_HINT[f().role]}>
          <select class="select" value={f().role} onChange={(e) => setF({ ...f(), role: e.currentTarget.value as Role })}>
            <For each={Object.keys(ROLE) as Role[]}>{(r) => <option value={r}>{ROLE[r]}</option>}</For>
          </select>
        </Field>
      </FormModal>

      <FormModal
        open={!!pwFor()}
        onClose={() => setPwFor(null)}
        title={`كلمة مرور جديدة لـ ${pwFor()?.username ?? ''}`}
        description="يُسجَّل خروجه من كل الأجهزة."
        submitLabel="عيّن كلمة المرور"
        disabled={pw().length < 8}
        onSubmit={async () => {
          await patch(`/admin/admins/${pwFor()!.id}`, { password: pw() });
          toast('عُيّنت كلمة المرور.');
        }}
      >
        <Field label="كلمة المرور الجديدة">
          <input class="input ltr" minLength={8} value={pw()} onInput={(e) => setPw(e.currentTarget.value)} />
        </Field>
      </FormModal>
    </Show>
  );
}
