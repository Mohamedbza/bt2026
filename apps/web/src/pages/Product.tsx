import { A, useParams } from '@solidjs/router';
import { createEffect, createResource, createSignal, For, Show } from 'solid-js';
import { get } from '../lib/api';
import type { Product } from '../lib/types';
import { t } from '../lib/i18n';
import { categoryLabel, colorSwatch, productHasDescription, productTitle } from '../lib/fmt';
import { addToCart } from '../lib/cart';
import { ErrorBox, Loading, Price, toast } from '../components/ui';
import { IBack, ITruck } from '../components/icons';
import { BuyInfo } from '../components/PayInfo';

function Options(p: { label: string; values: string[]; value: string; set: (v: string) => void; swatch?: boolean }) {
  return (
    <Show when={p.values.length}>
      <div class="opt">
        <span class="opt-label">{p.label}</span>
        <div class="opt-list" role="group" aria-label={p.label}>
          <For each={p.values}>
            {(v) => {
              const sw = p.swatch ? colorSwatch(v) : null;
              return (
                <button type="button" aria-pressed={p.value === v} onClick={() => p.set(v)} aria-label={sw ? `${p.label} ${v}` : undefined}>
                  <Show when={sw} fallback={v}>
                    <span class="swatch" style={{ background: sw! }} />
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </div>
    </Show>
  );
}

export default function ProductPage() {
  const params = useParams();
  const [p, { refetch }] = createResource(() => params.code, (c) => get<Product>(`/products/${encodeURIComponent(c)}`));
  const [img, setImg] = createSignal(0);
  const [color, setColor] = createSignal('');
  const [size, setSize] = createSignal('');
  const [shoe, setShoe] = createSignal('');
  const [qty, setQty] = createSignal(1);
  const [missing, setMissing] = createSignal('');
  let rail: HTMLDivElement | undefined;

  // Single-option products: preselect. The legacy default "ffffffff" counts as one color.
  createEffect(() => {
    if (p.error) return;
    const x = p();
    if (!x) return;
    setImg(0);
    setColor(x.colors.length === 1 ? x.colors[0]! : '');
    setSize(x.sizes.length === 1 ? x.sizes[0]! : '');
    setShoe(x.shoeSizes.length === 1 ? x.shoeSizes[0]! : '');
    setQty(1);
    document.title = `${productTitle(x)} — Business Titans`;
  });

  const go = (i: number) => {
    setImg(i);
    rail?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };
  const onScroll = () => {
    if (!rail) return;
    const i = Math.round(Math.abs(rail.scrollLeft) / rail.clientWidth);
    if (i !== img()) setImg(i);
  };

  function add() {
    const x = p()!;
    const need = [
      x.colors.length > 1 && !color() && t('product.color'),
      x.sizes.length > 1 && !size() && t('product.size'),
      x.shoeSizes.length > 1 && !shoe() && t('product.shoeSize'),
    ].filter(Boolean)[0];
    if (need) return setMissing(String(need));
    setMissing('');
    addToCart({
      track: 'PRODUCT',
      id: x.id,
      title: productTitle(x),
      image: x.images[0] ?? '',
      price: x.price,
      quantity: qty(),
      color: color() || undefined,
      size: size() || undefined,
      shoeSize: shoe() || undefined,
    });
    toast(t('product.added'), '/cart', t('nav.cart'));
  }

  const out = () => p()?.stock === 0;

  return (
    <div class="container">
      <A href="/shop" class="back-link">
        <IBack size={18} class="flip" /> {t('nav.shop')}
      </A>
      <Show when={!p.error} fallback={<ErrorBox error={p.error} retry={refetch} />}>
        <Show when={p()} fallback={<div class="pd"><Loading rows={1} h={360} /><Loading rows={3} h={48} /></div>}>
          {(x) => (
            <div class="pd">
              <div class="gallery">
                <div class="gallery-main" ref={rail} onScroll={onScroll}>
                  <For each={x().images.length ? x().images : ['']}>
                    {(src, i) => (src ? <img src={src} alt={`${productTitle(x())} ${i() + 1}`} loading={i() === 0 ? 'eager' : 'lazy'} /> : <div class="skel" style={{ flex: '0 0 100%', 'aspect-ratio': '1', animation: 'none' }} />)}
                  </For>
                </div>
                <Show when={x().images.length > 1}>
                  <div class="thumbs">
                    <For each={x().images}>
                      {(src, i) => (
                        <button aria-current={img() === i()} onClick={() => go(i())} aria-label={`${i() + 1}`}>
                          <img src={src} alt="" loading="lazy" />
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="pd-info">
                <div style={{ display: 'grid', gap: '6px' }}>
                  <A href={`/shop?category=${encodeURIComponent(x().category)}`} class="muted" style={{ 'font-size': '14px' }}>
                    {categoryLabel(x().category)}
                  </A>
                  <h1>{productTitle(x())}</h1>
                  <span class="code" hidden={productTitle(x()).includes(x().code.toUpperCase())}>
                    {t('product.code')}: <span class="ltr">{x().code.toUpperCase()}</span>
                  </span>
                </div>
                <Price value={x().price} large />
                <Options label={t('product.color')} values={x().colors} value={color()} set={setColor} swatch />
                <Options label={t('product.size')} values={x().sizes} value={size()} set={setSize} />
                <Options label={t('product.shoeSize')} values={x().shoeSizes} value={shoe()} set={setShoe} />
                <div class="opt">
                  <span class="opt-label">{t('product.qty')}</span>
                  <div class="qty">
                    <button aria-label="-" onClick={() => setQty(Math.max(1, qty() - 1))}>−</button>
                    <span class="num">{qty()}</span>
                    <button aria-label="+" onClick={() => setQty(Math.min(50, qty() + 1))}>+</button>
                  </div>
                </div>
                <Show when={missing()}>
                  <div class="alert alert-error" role="alert">
                    {t('product.pick', { what: missing() })}
                  </div>
                </Show>
                <div class="buybar buybar-sticky">
                  <button class="btn btn-buy" disabled={out()} onClick={add}>
                    {out() ? t('product.outOfStock') : t('product.add')}
                  </button>
                </div>
                <p class="facts">
                  <span>
                    <ITruck size={18} /> {t('product.delivery')}
                  </span>
                </p>
                <Show when={productHasDescription(x())}>
                  <p class="desc">{x().description}</p>
                </Show>
                <BuyInfo track="PRODUCT" />
              </div>
            </div>
          )}
        </Show>
      </Show>
    </div>
  );
}
