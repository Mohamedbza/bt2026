import { useSearchParams } from '@solidjs/router';
import { createEffect, createResource, createSignal, For, on, Show } from 'solid-js';
import { get } from '../lib/api';
import type { Page, Product } from '../lib/types';
import { t } from '../lib/i18n';
import { categoryLabel, n } from '../lib/fmt';
import { ProductCard } from '../components/Cards';
import { Empty, ErrorBox, Loading } from '../components/ui';

const SORTS = ['newest', 'price_asc', 'price_desc', 'rating'] as const;
const PAGE = 24;

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const q = () => String(params.q ?? '');
  const category = () => String(params.category ?? '');
  const sort = () => (SORTS.includes(params.sort as never) ? String(params.sort) : 'newest');

  const [cats] = createResource(() => get<{ category: string; count: number }[]>('/products/categories'));
  const [items, setItems] = createSignal<Product[]>([]);
  const [total, setTotal] = createSignal(0);
  const [page, setPage] = createSignal(1);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<unknown>();

  async function load(p: number) {
    setLoading(true);
    setError(undefined);
    try {
      const r = await get<Page<Product>>('/products', { q: q(), category: category(), sort: sort(), page: p, pageSize: PAGE });
      setItems((cur) => (p === 1 ? r.items : [...cur, ...r.items]));
      setTotal(r.total);
      setPage(p);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }
  createEffect(on([q, category, sort], () => load(1)));

  return (
    <div class="container">
      <div class="page-head">
        <h1 style={{ 'font-size': 'clamp(26px,6vw,38px)' }}>{q() ? `«${q()}»` : category() ? categoryLabel(category()) : t('shop.title')}</h1>
        <p class="muted num" style={{ 'font-family': 'var(--f-body)', direction: 'inherit' }}>
          {t('shop.count', { n: n(total()) })}
        </p>
      </div>
      <div style={{ display: 'grid', gap: '12px', 'margin-bottom': '18px' }}>
        <div class="chips" role="group" aria-label={t('home.categories')}>
          <button class="chip" aria-pressed={!category()} onClick={() => setParams({ category: undefined })}>
            {t('shop.all')}
          </button>
          <For each={(cats() ?? []).filter((c) => c.category !== 'legacy')}>
            {(c) => (
              <button class="chip" aria-pressed={category() === c.category} onClick={() => setParams({ category: c.category })}>
                {categoryLabel(c.category)} <span class="num">{n(c.count)}</span>
              </button>
            )}
          </For>
        </div>
        <div class="chips" role="group" aria-label={t('shop.sort')}>
          <For each={SORTS}>
            {(s) => (
              <button class="chip" style={{ height: '32px', 'font-size': '13px' }} aria-pressed={sort() === s} onClick={() => setParams({ sort: s === 'newest' ? undefined : s })}>
                {t(`sort.${s}`)}
              </button>
            )}
          </For>
        </div>
      </div>

      <Show when={!error() || items().length} fallback={<ErrorBox error={error()} retry={() => load(1)} />}>
        <Show when={!(loading() && page() === 1 && !items().length)} fallback={<Loading rows={4} h={200} />}>
          <Show when={items().length} fallback={<Empty text={t('shop.empty')} />}>
            <div class="grid-products" style={{ opacity: loading() && page() === 1 ? 0.5 : 1 }}>
              <For each={items()}>{(p, i) => <ProductCard p={p} eager={i() < 4} />}</For>
            </div>
          </Show>
        </Show>
        <Show when={items().length < total()}>
          <div class="pager">
            <button class="btn btn-ghost" disabled={loading()} onClick={() => load(page() + 1)}>
              <Show when={loading()} fallback={t('shop.more')}>
                <span class="spinner" />
              </Show>
            </button>
          </div>
        </Show>
      </Show>
    </div>
  );
}
