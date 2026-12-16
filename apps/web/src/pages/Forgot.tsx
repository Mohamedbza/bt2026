import { useNavigate } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { post } from '../lib/api';
import { t } from '../lib/i18n';
import { FormError } from '../components/ui';

export default function Forgot() {
  const nav = useNavigate();
  const [step, setStep] = createSignal<1 | 2>(1);
  const [identifier, setIdentifier] = createSignal('');
  const [code, setCode] = createSignal('');
  const [pw, setPw] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="container">
      <div class="auth">
        <h1>{t('auth.forgot.title')}</h1>
        <p class="muted">{t('auth.forgot.d')}</p>
        <Show
          when={step() === 2}
          fallback={
            <form class="form" onSubmit={(e) => (e.preventDefault(), run(async () => { await post('/auth/password/forgot', { identifier: identifier().trim() }); setStep(2); }))}>
              <label class="field">
                <span>{t('auth.identifier')}</span>
                <input class="input ltr" required value={identifier()} onInput={(e) => setIdentifier(e.currentTarget.value)} />
              </label>
              <FormError error={error()} />
              <button class="btn btn-navy btn-block" disabled={busy()}>
                {t('auth.sendCode')}
              </button>
            </form>
          }
        >
          <form
            class="form"
            onSubmit={(e) => (
              e.preventDefault(),
              run(async () => {
                await post('/auth/password/reset', { identifier: identifier().trim(), code: code().trim(), newPassword: pw() });
                nav('/login?reset=1', { replace: true });
              })
            )}
          >
            <label class="field">
              <span>{t('auth.code')}</span>
              <input class="input ltr num" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code()} onInput={(e) => setCode(e.currentTarget.value)} style={{ 'letter-spacing': '0.3em', 'font-size': '20px' }} />
            </label>
            <label class="field">
              <span>{t('auth.password.new')}</span>
              <input class="input" type="password" autocomplete="new-password" minLength={8} required value={pw()} onInput={(e) => setPw(e.currentTarget.value)} />
              <small>{t('auth.password.hint')}</small>
            </label>
            <FormError error={error()} />
            <button class="btn btn-navy btn-block" disabled={busy()}>
              {t('auth.reset')}
            </button>
          </form>
        </Show>
      </div>
    </div>
  );
}
