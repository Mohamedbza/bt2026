import { createEffect, createSignal, Show } from 'solid-js';
import { ApiError, patch, post, session, setSession, upload } from '../../lib/api';
import type { Me } from '../../lib/types';
import { t } from '../../lib/i18n';
import { me, setMe, initials } from './me';
import { FormError, Img, toast } from '../../components/ui';

export default function Profile() {
  const [f, setF] = createSignal({ username: '', email: '', shippingAddress: '', currentPassword: '' });
  createEffect(() => {
    const m = me();
    if (m) setF({ username: m.username, email: m.email ?? '', shippingAddress: m.shippingAddress ?? '', currentPassword: '' });
  });
  const set = (k: keyof ReturnType<typeof f>) => (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => setF({ ...f(), [k]: e.currentTarget.value });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();
  const [avatarBusy, setAvatarBusy] = createSignal(false);
  const [pw, setPw] = createSignal({ currentPassword: '', newPassword: '' });
  const [pwErr, setPwErr] = createSignal<unknown>();
  const [pwBusy, setPwBusy] = createSignal(false);
  let file: HTMLInputElement | undefined;
  const emailChanged = () => (f().email.trim().toLowerCase() || null) !== (me()?.email ?? null);

  async function save(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const v = f();
      const email = v.email.trim().toLowerCase() || null;
      const r = await patch<Me>('/me', {
        username: v.username.trim(),
        email,
        shippingAddress: v.shippingAddress.trim() || null,
        ...(emailChanged() ? { currentPassword: v.currentPassword } : {}),
      });
      setF({ ...f(), currentPassword: '' });
      setMe({ ...me()!, ...r });
      toast(t('profile.saved'));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function avatar(fl: File | undefined) {
    if (!fl) return;
    setError(undefined);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(fl.type)) return setError(new ApiError(400, 'INVALID_FILE_TYPE', ''));
    setAvatarBusy(true);
    try {
      const url = await upload(fl, 'avatar');
      const r = await patch<Me>('/me', { avatarUrl: url });
      setMe({ ...me()!, ...r });
      toast(t('profile.saved'));
    } catch (err) {
      setError(err);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function changePw(e: Event) {
    e.preventDefault();
    setPwBusy(true);
    setPwErr(undefined);
    try {
      // Other devices are signed out; this one continues with the new session.
      const tk = await post<{ accessToken: string; refreshToken: string }>('/auth/password/change', pw());
      const cur = session();
      if (cur) setSession({ ...cur, accessToken: tk.accessToken, refreshToken: tk.refreshToken });
      setPw({ currentPassword: '', newPassword: '' });
      toast(t('profile.password.done'));
    } catch (err) {
      setPwErr(err);
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <>
      <form class="panel form" onSubmit={save}>
        <h2>{t('acc.profile')}</h2>
        <div style={{ display: 'flex', gap: '14px', 'align-items': 'center' }}>
          <div class="avatar" style={{ width: '64px', height: '64px', background: 'var(--navy)' }}>
            <Show when={me()?.avatarUrl} fallback={initials(me()?.username)}>
              <Img src={me()!.avatarUrl} alt="" />
            </Show>
          </div>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" onChange={(e) => avatar(e.currentTarget.files?.[0])} />
          <button type="button" class="btn btn-ghost btn-sm" disabled={avatarBusy()} onClick={() => file?.click()}>
            <Show when={avatarBusy()} fallback={t('profile.avatar')}>
              <span class="spinner" />
            </Show>
          </button>
        </div>
        <label class="field">
          <span>{t('auth.username')}</span>
          <input class="input" required minLength={2} value={f().username} onInput={set('username')} />
        </label>
        <label class="field">
          <span>{t('auth.phone')}</span>
          <input class="input ltr" value={me()?.phone ?? ''} disabled />
        </label>
        <label class="field">
          <span>{t('auth.email')}</span>
          <input class="input ltr" type="email" value={f().email} onInput={set('email')} />
        </label>
        <Show when={emailChanged()}>
          <label class="field">
            <span>{t('profile.email.password')}</span>
            <input class="input" type="password" autocomplete="current-password" required value={f().currentPassword} onInput={set('currentPassword')} />
          </label>
        </Show>
        <label class="field">
          <span>{t('profile.address')}</span>
          <textarea class="textarea" rows="2" placeholder={t('checkout.address.ph')} value={f().shippingAddress} onInput={set('shippingAddress')} />
        </label>
        <FormError error={error()} />
        <button class="btn btn-navy" style={{ 'justify-self': 'start' }} disabled={busy()}>
          {t('profile.save')}
        </button>
      </form>

      <form class="panel form" onSubmit={changePw}>
        <h3>{t('profile.password')}</h3>
        <label class="field">
          <span>{t('auth.password.current')}</span>
          <input class="input" type="password" autocomplete="current-password" required value={pw().currentPassword} onInput={(e) => setPw({ ...pw(), currentPassword: e.currentTarget.value })} />
        </label>
        <label class="field">
          <span>{t('auth.password.new')}</span>
          <input class="input" type="password" autocomplete="new-password" minLength={8} required value={pw().newPassword} onInput={(e) => setPw({ ...pw(), newPassword: e.currentTarget.value })} />
          <small>{t('auth.password.hint')}</small>
        </label>
        <FormError error={pwErr()} />
        <button class="btn btn-ghost" style={{ 'justify-self': 'start' }} disabled={pwBusy()}>
          {t('profile.password')}
        </button>
      </form>
    </>
  );
}
