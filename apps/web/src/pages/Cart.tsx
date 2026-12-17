import { A } from '@solidjs/router';
import { createResource, createSignal, For, Show } from 'solid-js';
import { ApiError, get, loggedIn, post, upload } from '../lib/api';
import type { Me, Quote } from '../lib/types';
import { t } from '../lib/i18n';
import { colorSwatch, da } from '../lib/fmt';
import { cart, clearCart, removeLine, setQty, toApiItems } from '../lib/cart';
import { CONTACT, hasPayment, PAYMENT } from '../lib/config';
import { CopyButton, Empty, FormError, Img, Money } from '../components/ui';
import { ICheck, ITrash, IUpload } from '../components/icons';

function PayDetails() {
  return (
    <Show
      when={hasPayment()}
      fallback={
        <div class="alert alert-info">
          {t('checkout.notSet')}
          <Show when={CONTACT.phone}>
            {' '}
            <a class="ltr" href={`tel:${CONTACT.phone}`} style={{ 'font-weight': 600 }}>
              {CONTACT.phone}
            </a>
          </Show>
        </div>
      }
    >
      <div class="pay">
        <Show when={PAYMENT.holder}>
          <div class="pay-row">
            <div>
              <div class="k">{t('checkout.holder')}</div>
              <div class="v" style={{ 'font-family': 'var(--f-body)', 'font-size': '15px' }}>{PAYMENT.holder}</div>
            </div>
          </div>
        </Show>
        <Show when={PAYMENT.ccp}>
          <div class="pay-row">
            <div>
              <div class="k">{t('checkout.ccp')}</div>
              <div class="v ltr">
                {PAYMENT.ccp}
                <Show when={PAYMENT.ccpKey}> · {PAYMENT.ccpKey}</Show>
              </div>
            </div>
            <CopyButton text={PAYMENT.ccpKey ? `${PAYMENT.ccp} ${PAYMENT.ccpKey}` : PAYMENT.ccp} />
          </div>
        </Show>
        <Show when={PAYMENT.baridimobRip}>
          <div class="pay-row">
            <div>
              <div class="k">{t('checkout.baridimob')} (RIP)</div>
              <div class="v ltr">{PAYMENT.baridimobRip}</div>
            </div>
            <CopyButton text={PAYMENT.baridimobRip} />
          </div>
        </Show>
      </div>
    </Show>
  );
}

export default function Cart() {
  const hasProducts = () => cart().some((l) => l.track === 'PRODUCT');
  const [me] = createResource(() => loggedIn() && hasProducts(), () => get<Me>('/me'));
  // Re-quote whenever the cart changes so activation fees and errors are always the server's.
  const [quote] = createResource(
    () => (loggedIn() && cart().length ? JSON.stringify(toApiItems(cart())) : false),
    (items) => post<Quote>('/me/orders/quote', { items: JSON.parse(items as string) }),
  );
  const [file, setFile] = createSignal<File | null>(null);
  const [preview, setPreview] = createSignal('');
  const [address, setAddress] = createSignal<string | null>(null);
  const [sending, setSending] = createSignal(false);
  const [error, setError] = createSignal<unknown>();
  const [done, setDone] = createSignal(false);
  let input: HTMLInputElement | undefined;

  const addr = () => address() ?? me()?.shippingAddress ?? '';
  const localTotal = () => cart().reduce((s, l) => s + l.price * l.quantity, 0);
  const badItem = () => {
    const e = quote.error;
    return e instanceof ApiError ? ((e.data?.itemId as string | undefined) ?? null) : null;
  };

  function pick(f: File | undefined) {
    setError(undefined);
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type)) return setError(new ApiError(400, 'INVALID_FILE_TYPE', ''));
    if (f.size > 10 * 1024 * 1024) return setError(new ApiError(400, 'FILE_TOO_LARGE', ''));
    setFile(f);
    if (preview()) URL.revokeObjectURL(preview());
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : '');
  }

  async function submit(e: Event) {
    e.preventDefault();
    if (!file()) return setError(new ApiError(400, 'INVALID_UPLOAD', ''));
    if (hasProducts() && !addr().trim()) return setError(new ApiError(400, 'SHIPPING_REQUIRED', ''));
    setSending(true);
    setError(undefined);
    try {
      const receiptUrl = await upload(file()!, 'receipt');
      await post('/me/orders', { items: toApiItems(cart()), receiptUrl, shippingAddress: hasProducts() ? addr().trim() : undefined });
      clearCart();
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  }

  return (
    <div class="container">
      <div class="page-head">
        <h1 style={{ 'font-size': 'clamp(26px,6vw,38px)' }}>{t('cart.title')}</h1>
      </div>
      <Show
        when={!done()}
        fallback={
          <div class="panel done">
            <div class="mark">
              <ICheck size={30} />
            </div>
            <h2>{t('checkout.done.t')}</h2>
            <p class="muted">{t('checkout.done.d')}</p>
            <A href="/account/orders" class="btn btn-navy">
              {t('checkout.done.cta')}
            </A>
          </div>
        }
      >
        <Show
          when={cart().length}
          fallback={
            <Empty text={t('cart.empty')}>
              <A href="/shop" class="btn btn-buy">
                {t('cart.empty.cta')}
              </A>
            </Empty>
          }
        >
          <div class="two-col">
            <section class="panel" style={{ 'padding-block': '6px' }}>
              <For each={cart()}>
                {(l) => (
                  <div class="line" style={badItem() === l.id ? { 'box-shadow': 'inset 3px 0 0 var(--coral)' } : {}}>
                    <A href={l.track === 'COURSE' ? `/courses/${l.id}` : l.track === 'RENEWAL' ? '/account' : `/shop`} class="thumb">
                      <Img src={l.image} alt={l.title} />
                    </A>
                    <div class="info">
                      <div class="top">
                        <strong style={{ 'font-weight': 600 }}>{l.title}</strong>
                        <button class="icon-btn" style={{ height: '32px', 'min-width': '32px' }} aria-label={t('cart.remove')} onClick={() => removeLine(l.key)}>
                          <ITrash size={18} />
                        </button>
                      </div>
                      <Show when={l.color || l.size || l.shoeSize}>
                        <span class="opts" style={{ display: 'flex', gap: '10px', 'align-items': 'center' }}>
                          <Show when={l.color}>
                            <Show when={colorSwatch(l.color!)} fallback={<span>{l.color}</span>}>
                              <span class="swatch" style={{ background: colorSwatch(l.color!)!, width: '14px', height: '14px' }} />
                            </Show>
                          </Show>
                          <Show when={l.size}>
                            <span>
                              {t('product.size')} {l.size}
                            </span>
                          </Show>
                          <Show when={l.shoeSize}>
                            <span>
                              {t('product.shoeSize')} {l.shoeSize}
                            </span>
                          </Show>
                        </span>
                      </Show>
                      <div class="bottom">
                        <Show when={l.track === 'PRODUCT'} fallback={<span class="muted" style={{ 'font-size': '13px' }}>{l.track === 'RENEWAL' ? t('acc.memberships') : t('nav.courses')}</span>}>
                          <div class="qty" style={{ height: '36px' }}>
                            <button aria-label="-" onClick={() => setQty(l.key, l.quantity - 1)}>−</button>
                            <span class="num">{l.quantity}</span>
                            <button aria-label="+" onClick={() => setQty(l.key, l.quantity + 1)}>+</button>
                          </div>
                        </Show>
                        <Money v={l.price * l.quantity} />
                      </div>
                    </div>
                  </div>
                )}
              </For>
            </section>

            <aside style={{ display: 'grid', gap: '16px' }}>
              <section class="panel">
                <div class="summary">
                  <div>
                    <span class="muted">{t('cart.subtotal')}</span>
                    <Money v={quote()?.subtotal ?? localTotal()} />
                  </div>
                  <Show when={(quote()?.activationFees ?? 0) > 0}>
                    <div>
                      <span class="muted">{t('cart.activation')}</span>
                      <Money v={quote()!.activationFees} />
                    </div>
                    <p class="muted" style={{ 'font-size': '12.5px' }}>
                      {t('cart.activation.d')}
                    </p>
                  </Show>
                  <div class="total">
                    <span>{t('cart.total')}</span>
                    <Money v={quote()?.total ?? localTotal()} />
                  </div>
                </div>
                <FormError error={quote.error} />
                <Show when={!loggedIn()}>
                  <A href="/login?next=/cart" class="btn btn-buy btn-block">
                    {t('cart.login')}
                  </A>
                </Show>
              </section>

              <Show when={loggedIn() && quote() && !quote.error}>
                <form class="panel form" onSubmit={submit}>
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <h3>{t('checkout.pay')}</h3>
                    <p class="muted" style={{ 'font-size': '14px' }}>
                      {t('checkout.pay.d')}
                    </p>
                  </div>
                  <PayDetails />
                  <div class="field">
                    <span>{t('checkout.receipt')}</span>
                    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" class="sr-only" onChange={(e) => pick(e.currentTarget.files?.[0])} />
                    <button type="button" class="drop" onClick={() => input?.click()}>
                      <Show when={preview()} fallback={<IUpload size={26} />}>
                        <img src={preview()} alt="" />
                      </Show>
                      <span>{file() ? `${file()!.name}` : t('checkout.receipt.pick')}</span>
                      <Show when={file()}>
                        <small class="btn-text">{t('checkout.receipt.change')}</small>
                      </Show>
                    </button>
                  </div>
                  <Show when={hasProducts()}>
                    <label class="field">
                      <span>{t('checkout.address')}</span>
                      <textarea class="textarea" rows="2" placeholder={t('checkout.address.ph')} value={addr()} onInput={(e) => setAddress(e.currentTarget.value)} />
                    </label>
                  </Show>
                  <FormError error={error()} />
                  <button class="btn btn-buy btn-block" disabled={sending()}>
                    <Show when={sending()} fallback={`${t('checkout.submit')} · ${da(quote()!.total)}`}>
                      <span class="spinner" /> {t('checkout.sending')}
                    </Show>
                  </button>
                </form>
              </Show>
            </aside>
          </div>
        </Show>
      </Show>
    </div>
  );
}
