import { createQuery, useQueryClient } from '@tanstack/solid-query';
import { createSignal, Show } from 'solid-js';
import { Icon } from '../components/icons';
import { ErrorBox, Field, Loading, toast, toastError } from '../components/ui';
import { get, post } from '../lib/api';
import { setSession } from '../lib/session';

interface Me {
  id: string;
  username: string;
  totpEnabled: boolean;
}

/** Two-step login for the signed-in admin (authenticator app codes). */
export default function Security() {
  const qc = useQueryClient();
  const me = createQuery(() => ({ queryKey: ['admin-me'], queryFn: () => get<Me>('/admin/me') }));
  const [setup, setSetup] = createSignal<{ secret: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const start = () =>
    run(async () => {
      setSetup(await post<{ secret: string; otpauthUrl: string }>('/admin/auth/2fa/setup'));
    });
  const enable = (e: Event) => {
    e.preventDefault();
    return run(async () => {
      const t = await post<{ accessToken: string; refreshToken: string }>('/admin/auth/2fa/enable', { code: code().trim() });
      // Older sessions were ended; keep this tab signed in with the new one.
      setSession((s) => (s ? { ...s, accessToken: t.accessToken, refreshToken: t.refreshToken } : s));
      setSetup(null);
      setCode('');
      toast('تم تفعيل الدخول بخطوتين. ستحتاج رمز التطبيق في كل دخول.');
      await qc.invalidateQueries({ queryKey: ['admin-me'] });
    });
  };
  const disable = (e: Event) => {
    e.preventDefault();
    return run(async () => {
      await post('/admin/auth/2fa/disable', { password: password(), code: code().trim() });
      setPassword('');
      setCode('');
      toast('أُوقف الدخول بخطوتين.');
      await qc.invalidateQueries({ queryKey: ['admin-me'] });
    });
  };

  const grouped = (s: string) => s.replace(/(.{4})/g, '$1 ').trim();

  return (
    <>
      <div class="page-head">
        <div>
          <h1>أمان حسابي</h1>
          <p>الدخول بخطوتين يطلب، بعد كلمة المرور، رمزاً من تطبيق على هاتفك. من يعرف كلمة مرورك وحدها لن يستطيع الدخول.</p>
        </div>
      </div>
      <section class="panel panel-pad" style={{ 'max-width': '640px' }}>
        <Show when={!me.isError} fallback={<ErrorBox error={me.error} />}>
          <Show when={me.data} fallback={<Loading />}>
            {(m) => (
              <Show
                when={!m().totpEnabled}
                fallback={
                  <form class="stack" style={{ '--gap': '14px' }} onSubmit={disable}>
                    <div class="notice ok">
                      <Icon name="shield" /> الدخول بخطوتين مفعّل على هذا الحساب.
                    </div>
                    <p class="muted small">لإيقافه أدخل كلمة المرور ورمزاً حالياً من التطبيق. إن فقدت هاتفك، اطلب من المشرف العام إعادة ضبطه.</p>
                    <div class="grid-2">
                      <Field label="كلمة المرور">
                        <input class="input ltr" type="password" required autocomplete="current-password" value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
                      </Field>
                      <Field label="رمز التطبيق">
                        <input class="input ltr num" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code()} onInput={(e) => setCode(e.currentTarget.value)} />
                      </Field>
                    </div>
                    <button class="btn btn-warn" disabled={busy()}>إيقاف الدخول بخطوتين</button>
                  </form>
                }
              >
                <Show
                  when={setup()}
                  fallback={
                    <div class="stack" style={{ '--gap': '14px' }}>
                      <p>تحتاج تطبيق مصادقة على هاتفك، مثل Google Authenticator أو Microsoft Authenticator.</p>
                      <button class="btn btn-primary" disabled={busy()} onClick={start}>
                        <Icon name="key" /> ابدأ التفعيل
                      </button>
                    </div>
                  }
                >
                  {(s) => (
                    <form class="stack" style={{ '--gap': '14px' }} onSubmit={enable}>
                      <p>1. في التطبيق اختر «إضافة حساب» ثم «إدخال مفتاح»، وانسخ هذا المفتاح (أو افتح الرابط من الهاتف):</p>
                      <code class="ltr" style={{ 'font-size': '18px', 'letter-spacing': '1px', 'user-select': 'all' }}>{grouped(s().secret)}</code>
                      <a class="small ltr" href={s().otpauthUrl}>فتح في تطبيق المصادقة</a>
                      <p>2. أدخل الرمز المكوّن من 6 أرقام الذي يظهر في التطبيق:</p>
                      <Field label="رمز التطبيق">
                        <input class="input ltr num" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code()} onInput={(e) => setCode(e.currentTarget.value)} />
                      </Field>
                      <button class="btn btn-primary" disabled={busy()}>تأكيد وتفعيل</button>
                    </form>
                  )}
                </Show>
              </Show>
            )}
          </Show>
        </Show>
      </section>
    </>
  );
}
