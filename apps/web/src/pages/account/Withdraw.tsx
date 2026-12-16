import { createResource, createSignal, For, Show } from 'solid-js';
import { get, post } from '../../lib/api';
import type { Page, Withdrawal } from '../../lib/types';
import { t } from '../../lib/i18n';
import { da, date } from '../../lib/fmt';
import { earnings, me, refetchEarnings, refetchMe } from './me';
import { Empty, fieldError, FormError, Loading, Status } from '../../components/ui';

const MIN = Number(import.meta.env.VITE_MIN_WITHDRAWAL ?? 1000);

export default function Withdraw() {
  const [list, { refetch }] = createResource(() => get<Page<Withdrawal>>('/me/withdrawals', { pageSize: 50 }));
  const [f, setF] = createSignal({ amount: '', fullName: '', ripNumber: '', ripKey: '', address: '' });
  const set = (k: keyof ReturnType<typeof f>) => (e: { currentTarget: HTMLInputElement }) => setF({ ...f(), [k]: e.currentTarget.value });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();
  const [ok, setOk] = createSignal(false);
  const balance = () => earnings()?.balance ?? me()?.balance ?? 0;
  const pending = () => list()?.items.some((w) => w.status === 'PENDING');

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    setOk(false);
    try {
      const v = f();
      await post('/me/withdrawals', {
        amount: Math.floor(Number(v.amount)),
        fullName: v.fullName.trim(),
        ripNumber: v.ripNumber.replace(/\s/g, ''),
        ripKey: v.ripKey.trim(),
        address: v.address.trim(),
      });
      setOk(true);
      setF({ ...f(), amount: '' });
      refetch();
      refetchEarnings();
      refetchMe();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  const fe = (k: string) => fieldError(error(), k);

  return (
    <>
      <form class="panel form" onSubmit={submit}>
        <div class="panel-head">
          <h2>{t('wd.title')}</h2>
        </div>
        <div class="pay-row">
          <div>
            <div class="k">{t('wd.available')}</div>
            <div class="v num" style={{ 'font-size': '26px', color: 'var(--mint)' }}>{da(balance())}</div>
          </div>
        </div>
        <Show when={!pending()} fallback={<div class="alert alert-info">{t('err.WITHDRAWAL_PENDING')}</div>}>
          <label class="field">
            <span>{t('wd.amount')}</span>
            <input class="input num" type="number" inputmode="numeric" min={MIN} max={balance()} step="1" required value={f().amount} onInput={set('amount')} />
            <small>{t('wd.min', { n: da(MIN) })}</small>
          </label>
          <label class="field">
            <span>{t('wd.fullName')}</span>
            <input class="input" required minLength={3} autocomplete="name" value={f().fullName} onInput={set('fullName')} />
          </label>
          <div style={{ display: 'grid', 'grid-template-columns': 'minmax(0,1fr) 90px', gap: '10px' }}>
            <label class="field">
              <span>{t('wd.rip')}</span>
              <input class="input ltr num" inputmode="numeric" required pattern="[0-9 ]{10,24}" value={f().ripNumber} onInput={set('ripNumber')} aria-invalid={!!fe('ripNumber')} />
            </label>
            <label class="field">
              <span>{t('wd.ripKey')}</span>
              <input class="input ltr num" inputmode="numeric" required pattern="\d{2}" maxLength={2} value={f().ripKey} onInput={set('ripKey')} aria-invalid={!!fe('ripKey')} />
            </label>
          </div>
          <label class="field">
            <span>{t('wd.address')}</span>
            <input class="input" required minLength={3} autocomplete="street-address" value={f().address} onInput={set('address')} />
          </label>
          <FormError error={error()} />
          <Show when={ok()}>
            <div class="alert alert-ok" role="status">{t('wd.sent')}</div>
          </Show>
          <button class="btn btn-buy btn-block" disabled={busy() || balance() < MIN}>
            {t('wd.submit')}
          </button>
        </Show>
      </form>

      <section class="panel">
        <h3>{t('wd.history')}</h3>
        <Show when={list()} fallback={<Loading rows={2} h={48} />}>
          <Show when={list()!.items.length} fallback={<Empty text={t('wd.empty')} />}>
            <ul class="rows">
              <For each={list()!.items}>
                {(w) => (
                  <li>
                    <div style={{ display: 'grid' }}>
                      <span class="t num" style={{ 'font-size': '17px' }}>{da(w.amount)}</span>
                      <span class="s">
                        <span class="ltr">{w.ripNumberMasked}</span> · {date(w.createdAt)}
                      </span>
                      <Show when={w.rejectReason}>
                        <span class="s" style={{ color: 'var(--coral)' }}>{w.rejectReason}</span>
                      </Show>
                    </div>
                    <Status s={w.status} />
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </section>
    </>
  );
}
