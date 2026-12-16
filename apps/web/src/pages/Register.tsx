import { A, useNavigate, useSearchParams } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { register } from '../lib/api';
import { t } from '../lib/i18n';
import { fieldError, FormError } from '../components/ui';
import { safeNext } from './Login';

const REF_KEY = 'bt.ref';

export default function Register() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  // A ?ref= link is remembered so the sponsor survives browsing before sign-up.
  if (params.ref) localStorage.setItem(REF_KEY, String(params.ref));
  const [f, setF] = createSignal({
    username: '',
    phone: '',
    email: '',
    password: '',
    sponsorCode: String(params.ref ?? localStorage.getItem(REF_KEY) ?? ''),
  });
  const set = (k: keyof ReturnType<typeof f>) => (e: { currentTarget: HTMLInputElement }) => setF({ ...f(), [k]: e.currentTarget.value });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const v = f();
      await register({ username: v.username.trim(), phone: v.phone.trim(), email: v.email.trim() || undefined, password: v.password, sponsorCode: v.sponsorCode.trim() });
      localStorage.removeItem(REF_KEY);
      nav(safeNext(params.next), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  const fe = (k: string) => fieldError(error(), k);

  return (
    <div class="container">
      <form class="auth" onSubmit={submit}>
        <h1>{t('auth.register')}</h1>
        <div class="form">
          <label class="field">
            <span>{t('auth.sponsor')}</span>
            <input class="input ltr" required autocapitalize="off" autocomplete="off" value={f().sponsorCode} onInput={set('sponsorCode')} aria-invalid={!!fe('sponsorCode')} />
            <small>{t('auth.sponsor.hint')}</small>
          </label>
          <label class="field">
            <span>{t('auth.username')}</span>
            <input class="input" required minLength={2} autocomplete="name" value={f().username} onInput={set('username')} aria-invalid={!!fe('username')} />
          </label>
          <label class="field">
            <span>{t('auth.phone')}</span>
            <input class="input ltr" type="tel" inputmode="tel" autocomplete="tel" required value={f().phone} onInput={set('phone')} aria-invalid={!!fe('phone')} />
            <Show when={fe('phone')}>
              <span class="err">{fe('phone')}</span>
            </Show>
          </label>
          <label class="field">
            <span>{t('auth.email')}</span>
            <input class="input ltr" type="email" autocomplete="email" value={f().email} onInput={set('email')} aria-invalid={!!fe('email')} />
          </label>
          <label class="field">
            <span>{t('auth.password')}</span>
            <input class="input" type="password" autocomplete="new-password" required minLength={8} value={f().password} onInput={set('password')} aria-invalid={!!fe('password')} />
            <small>{t('auth.password.hint')}</small>
          </label>
          <FormError error={error()} />
          <button class="btn btn-navy btn-block" disabled={busy()}>
            <Show when={busy()} fallback={t('auth.register')}>
              <span class="spinner" />
            </Show>
          </button>
        </div>
        <p class="switch">
          {t('auth.haveAccount')} <A href="/login">{t('auth.login')}</A>
        </p>
      </form>
    </div>
  );
}
