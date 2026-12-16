import { A, useNavigate, useSearchParams } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { login } from '../lib/api';
import { t } from '../lib/i18n';
import { FormError } from '../components/ui';

export const safeNext = (n: unknown) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/account');

export default function Login() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [phone, setPhone] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await login(phone().trim(), password());
      nav(safeNext(params.next), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="container">
      <form class="auth" onSubmit={submit}>
        <h1>{t('auth.login')}</h1>
        <Show when={params.reset}>
          <div class="alert alert-ok">{t('auth.reset.done')}</div>
        </Show>
        <div class="form">
          <label class="field">
            <span>{t('auth.phone')}</span>
            <input class="input ltr" type="tel" inputmode="tel" autocomplete="tel" required value={phone()} onInput={(e) => setPhone(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>{t('auth.password')}</span>
            <input class="input" type="password" autocomplete="current-password" required value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
          </label>
          <A href="/forgot" class="btn-text" style={{ 'justify-self': 'start', 'font-size': '14px' }}>
            {t('auth.forgot')}
          </A>
          <FormError error={error()} />
          <button class="btn btn-navy btn-block" disabled={busy()}>
            <Show when={busy()} fallback={t('auth.login')}>
              <span class="spinner" />
            </Show>
          </button>
        </div>
        <p class="switch">
          {t('auth.noAccount')} <A href={`/register${params.next ? `?next=${encodeURIComponent(String(params.next))}` : ''}`}>{t('auth.register')}</A>
        </p>
      </form>
    </div>
  );
}
