import { createSignal, For, Show } from 'solid-js';
import { ApiError, login } from '../lib/api';
import { errorText } from '../lib/labels';

// Level-2…10 rates of the plan, drawn as a ladder on the side panel.
const RATES = [25, 9, 7, 5, 4, 3, 2, 2, 1, 1];

export default function Login() {
  const [username, setUsername] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [otp, setOtp] = createSignal('');
  const [needOtp, setNeedOtp] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [err, setErr] = createSignal<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(username().trim(), password(), needOtp() ? otp().trim() : undefined);
    } catch (x) {
      if (x instanceof ApiError && x.code === 'OTP_REQUIRED') {
        setNeedOtp(true);
        return;
      }
      setErr(errorText(x));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="login">
      <div class="login-form">
        <form class="stack" style={{ '--gap': '16px' }} onSubmit={submit}>
          <div class="brand" style={{ padding: 0, 'margin-bottom': '12px' }}>
            <div class="brand-mark"><img src="/logo.png" alt="" width="38" height="38" /></div>
            <div>
              <b>Business Titans</b>
              <span>لوحة الإدارة</span>
            </div>
          </div>
          <h1>تسجيل الدخول</h1>
          <label class="field">
            <span>اسم المستخدم</span>
            <input class="input ltr" autocomplete="username" required value={username()} onInput={(e) => setUsername(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>كلمة المرور</span>
            <input class="input ltr" type="password" autocomplete="current-password" required value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
          </label>
          <Show when={needOtp()}>
            <label class="field">
              <span>رمز تطبيق المصادقة</span>
              <input class="input ltr num" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxLength={6} required autofocus value={otp()} onInput={(e) => setOtp(e.currentTarget.value)} />
            </label>
          </Show>
          <Show when={err()}>
            <div class="notice error" role="alert">
              {err()}
            </div>
          </Show>
          <button class="btn btn-primary btn-lg" disabled={busy()}>
            {busy() ? 'جارٍ الدخول…' : 'دخول'}
          </button>
          <p class="muted small">الحسابات يُنشئها المشرف العام. إن نسيت كلمة المرور فاطلب منه إعادة تعيينها.</p>
        </form>
      </div>
      <div class="login-side" aria-hidden="true">
        <div class="login-ladder">
          <For each={RATES}>{(r) => <i style={{ width: `${(r / 25) * 100}%` }} />}</For>
        </div>
        <h2>كل عمولة تُحسب مرة واحدة، من سعر الطلب نفسه، وتُسجَّل في الدفتر.</h2>
        <p>راجع الإيصال، اطّلع على من سيربح وكم قبل الموافقة، ثم وافق. لا يتغير أي رصيد إلا بقيد في الدفتر.</p>
      </div>
    </div>
  );
}
