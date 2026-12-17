import { A, useSearchParams } from '@solidjs/router';
import { createEffect, createResource, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { get, loggedIn } from '../lib/api';
import type { Page, Product } from '../lib/types';
import { t } from '../lib/i18n';
import { categoryLabel, n } from '../lib/fmt';
import { LADDER_BP } from '../lib/rules';
import { ProductCard } from '../components/Cards';
import { Empty, ErrorBox, Loading } from '../components/ui';
import { IBall, IBottle, IChair, IGrid, IHanger, INetwork, IPhone, IShop, ITruck, IWallet, IWasher, IWatch } from '../components/icons';

const SORTS = ['newest', 'price_asc', 'price_desc', 'rating'] as const;
const PAGE = 24;
/** The earn card sits after this many products (two rows of six on desktop). */
const EARN_AT = 12;

type Icon = (p: { size?: number; class?: string }) => JSX.Element;
/** Same icons and order rule as the mobile app's home header. */
const CATEGORY_ICONS: Record<string, Icon> = {
  womenswear: IShop,
  manswear: IHanger,
  accessories: IWatch,
  books: IBottle,
  furniture: IChair,
  electromenager: IWasher,
  electronics: IPhone,
  sports: IBall,
};
type Cat = { category: string; count: number };

/** Categories that have products, busiest first (as in the app); the built-in list until the server answers. */
let catsCache: Promise<Cat[]> | undefined;
function loadCats(): Promise<Cat[]> {
  catsCache ??= get<Cat[]>('/products/categories')
    .then((cs) => cs.filter((c) => c.count > 0 && c.category !== 'legacy').sort((a, b) => b.count - a.count))
    .catch((e) => {
      catsCache = undefined;
      throw e;
    });
  return catsCache;
}
const FALLBACK_CATS: Cat[] = Object.keys(CATEGORY_ICONS).map((category) => ({ category, count: 0 }));

/** Stagger for entrances: quick at first, capped so long lists never wait. */
const stagger = (i: number, step = 40, cap = 12) => ({ 'animation-delay': `${Math.min(i, cap) * step}ms` });

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const q = () => String(params.q ?? '');
  const category = () => String(params.category ?? '');
  const sort = () => (SORTS.includes(params.sort as never) ? String(params.sort) : 'newest');
  const filtered = () => !!(q() || category());

  const [cats] = createResource(loadCats);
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

  const pick = (c: string | null) => setParams({ category: c && category() !== c ? c : undefined, q: undefined });

  return (
    <>
      <section
        aria-labelledby="store-t"
        class={`cut-band relative isolate overflow-hidden bg-night text-white ${
          filtered()
            ? '[--edge:22px] pt-5 pb-[calc(var(--edge)+16px)] lg:[--edge:30px] lg:pt-7 lg:pb-[calc(var(--edge)+22px)]'
            : '[--edge:36px] pt-7 pb-[calc(var(--edge)+18px)] lg:[--edge:52px] lg:pt-12 lg:pb-[calc(var(--edge)+28px)]'
        }`}
      >
        {/* the logo's lightning cut, as a lit plane behind the copy */}
        <div aria-hidden="true" class="skew-cut absolute -inset-y-[10%] start-[38%] -z-10 w-[30%] bg-gradient-to-b from-[#4062be]/40 to-navy/0 motion-safe:animate-soft-fade" />
        <div class="container grid gap-6 lg:gap-9">
          <Show
            when={filtered()}
            fallback={
              <div class="grid gap-3.5 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-12 motion-safe:animate-soft-rise">
                <div class="grid gap-3">
                  <h1 id="store-t" class="max-w-[16ch] text-balance font-display text-[clamp(30px,6.4vw,54px)] leading-[1.08] font-extrabold lang-fr:max-w-[20ch]">
                    {t('store.title')}
                  </h1>
                  <p class="max-w-[50ch] text-[15.5px] text-mist lg:text-[17px]">{t('store.lead')}</p>
                </div>
                <ul class="grid gap-2 text-sm text-[#dfe6f5] lg:justify-self-end">
                  <Fact icon={ITruck} text={t('store.fact.delivery')} />
                  <Fact icon={IWallet} text={t('store.fact.pay')} />
                  <Fact icon={INetwork} text={t('store.fact.earn')} />
                </ul>
              </div>
            }
          >
            <h1 id="store-t" class="font-display text-[clamp(26px,6vw,40px)] leading-tight font-extrabold motion-safe:animate-soft-rise">
              {q() ? `«${q()}»` : categoryLabel(category())}
            </h1>
          </Show>

          {/* category buttons, as in the app's home header */}
          <div role="group" aria-label={t('store.shelf')} class="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-3 pt-1 pb-1 lg:mx-0 lg:justify-between lg:px-0">
            <CatButton slug="all" icon={IGrid} label={t('shop.all')} pressed={!category()} onClick={() => pick(null)} i={0} />
            <For each={cats() ?? FALLBACK_CATS}>
              {(c, i) => (
                <CatButton
                  slug={c.category}
                  icon={CATEGORY_ICONS[c.category] ?? IGrid}
                  label={categoryLabel(c.category)}
                  pressed={category() === c.category}
                  onClick={() => pick(c.category)}
                  i={i() + 1}
                />
              )}
            </For>
          </div>
        </div>
      </section>

      <div class="container">
        <div class="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 pt-5 pb-4">
          <div class="flex items-baseline gap-3">
            <h2 class="font-display text-[clamp(20px,4vw,26px)] font-extrabold">{filtered() ? t('store.results') : t('shop.title')}</h2>
            <span class="text-sm text-ink-2">{t('shop.count', { n: n(total()) })}</span>
            <Show when={filtered()}>
              <button class="text-sm font-semibold text-navy hover:underline" onClick={() => setParams({ category: undefined, q: undefined })}>
                {t('shop.all')}
              </button>
            </Show>
          </div>
          <div role="group" aria-label={t('shop.sort')} class="no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-[#e6eaf3] p-[3px]">
            <For each={SORTS}>
              {(s) => (
                <button
                  aria-pressed={sort() === s}
                  onClick={() => setParams({ sort: s === 'newest' ? undefined : s })}
                  class="h-8 flex-none rounded-full px-3.5 text-[13px] font-medium text-ink-2 transition-[background-color,color,box-shadow] duration-300 hover:text-ink aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm"
                >
                  {t(`sort.${s}`)}
                </button>
              )}
            </For>
          </div>
        </div>

        <Show when={!error() || items().length} fallback={<ErrorBox error={error()} retry={() => load(1)} />}>
          <Show when={!(loading() && page() === 1 && !items().length)} fallback={<Loading rows={4} h={160} />}>
            <Show when={items().length} fallback={<Empty text={t('shop.empty')} />}>
              <div
                class="grid grid-flow-row-dense grid-cols-2 gap-x-3 gap-y-5 transition-opacity duration-300 xs:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 lg:gap-y-6 xl:grid-cols-6"
                classList={{ 'opacity-40': loading() && page() === 1 }}
              >
                <For each={items()}>
                  {(p, i) => (
                    <>
                      <Show when={i() === EARN_AT && !filtered() && !loggedIn()}>
                        <EarnCard />
                      </Show>
                      <ProductCard p={p} eager={i() < 6} style={stagger(i() % PAGE, 35)} />
                    </>
                  )}
                </For>
              </div>
            </Show>
          </Show>
          <Show when={items().length < total()}>
            <div class="flex justify-center pt-8">
              <button class="btn btn-ghost min-w-44" disabled={loading()} onClick={() => load(page() + 1)}>
                <Show when={loading()} fallback={t('shop.more')}>
                  <span class="spinner" />
                </Show>
              </button>
            </div>
          </Show>
        </Show>
      </div>
    </>
  );
}

function Fact(p: { icon: Icon; text: string }) {
  return (
    <li class="flex items-center gap-2.5">
      <p.icon size={18} class="flex-none text-amber" />
      {p.text}
    </li>
  );
}

/** 3D illustrations for the category buttons (generated for the store, public/categories/*.webp). */
const CATEGORY_ART = new Set(['all', ...Object.keys(CATEGORY_ICONS)]);

/** The app's category button: a 60px rounded square with the picture, the label under it.
 *  Uses the 3D illustration when there is one, the line icon otherwise or while it loads. */
function CatButton(p: { slug: string; icon: Icon; label: string; pressed: boolean; onClick: () => void; i: number }) {
  const [art, setArt] = createSignal<'loading' | 'ok' | 'none'>(CATEGORY_ART.has(p.slug) ? 'loading' : 'none');
  let el: HTMLButtonElement | undefined;
  // keep the chosen category visible in the phone's scrolling row
  createEffect(() => {
    if (!p.pressed || !el) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  });
  return (
    <button
      ref={el}
      aria-pressed={p.pressed}
      onClick={() => p.onClick()}
      style={stagger(p.i, 45)}
      class="group flex w-[78px] flex-none flex-col items-center gap-1.5 rounded-2xl pb-1 text-center focus-visible:outline-amber motion-safe:animate-soft-pop lg:w-[92px]"
    >
      <span class="relative grid size-[60px] place-items-center rounded-[15px] bg-white text-navy shadow-[0_6px_18px_-10px_rgba(0,0,0,0.6)] transition-[background-color,color,translate,box-shadow] duration-500 ease-out-soft group-hover:-translate-y-1 group-hover:shadow-[0_12px_22px_-12px_rgba(0,0,0,0.7)] group-aria-pressed:bg-amber group-aria-pressed:text-amber-ink motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 lg:size-16">
        <Show when={art() !== 'ok'}>
          <p.icon size={26} class={art() === 'loading' ? 'opacity-40' : ''} />
        </Show>
        <Show when={art() !== 'none'}>
          <img
            src={`/categories/${p.slug}.webp`}
            alt=""
            width="128"
            height="128"
            decoding="async"
            onLoad={() => setArt('ok')}
            onError={() => setArt('none')}
            class="absolute inset-[5px] size-[calc(100%-10px)] object-contain drop-shadow-[0_3px_3px_rgba(14,26,58,0.18)] transition-[scale,rotate,opacity] duration-500 ease-out-soft group-hover:scale-110 group-hover:-rotate-3 group-aria-pressed:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0"
            classList={{ 'opacity-0': art() !== 'ok' }}
          />
        </Show>
      </span>
      <span class="line-clamp-1 w-full font-display text-[12.5px] leading-tight font-medium text-white/85 transition-colors duration-300 group-hover:text-white group-aria-pressed:font-bold group-aria-pressed:text-white lg:text-[13.5px]">
        {p.label}
      </span>
    </button>
  );
}

/** Starts false, turns true once the element scrolls into view (or at once when observers are missing). */
function useInView(ref: () => Element | undefined) {
  const [seen, setSeen] = createSignal(false);
  onMount(() => {
    const el = ref();
    if (!el || !('IntersectionObserver' in window)) return setSeen(true);
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    onCleanup(() => io.disconnect());
  });
  return seen;
}

/** Invitation to join, with the first five level rates drawn as a stair that rises when it scrolls into view. */
function EarnCard() {
  const levels = LADDER_BP.slice(0, 5).map((bp) => bp / 100);
  let stair: HTMLOListElement | undefined;
  const seen = useInView(() => stair);
  return (
    <aside aria-labelledby="earn-t" class="relative isolate col-span-full grid gap-6 overflow-hidden rounded-3xl bg-navy px-5 py-6 text-white md:grid-cols-[1.3fr_1fr] md:gap-10 md:p-9">
      <div aria-hidden="true" class="skew-cut absolute inset-y-0 -end-10 -z-10 w-[45%] bg-white/6" />
      <div class="grid content-center gap-2.5">
        <h2 id="earn-t" class="max-w-[20ch] text-balance font-display text-[clamp(22px,4.4vw,32px)] leading-tight font-extrabold">
          {t('store.earn.t')}
        </h2>
        <p class="max-w-[52ch] text-[#d3dbef]">{t('store.earn.d')}</p>
        <div class="mt-1.5 flex flex-wrap gap-2.5">
          <A href="/register" class="btn btn-buy">
            {t('store.earn.cta')}
          </A>
          <A href="/courses#ladder-t" class="btn border-white/40 bg-transparent text-white hover:border-white">
            {t('store.earn.how')}
          </A>
        </div>
      </div>
      <ol ref={stair} aria-label={t('ladder.title')} class="grid h-44 grid-cols-5 items-end gap-2">
        <For each={levels}>
          {(pct, i) => (
            <li class="flex h-full flex-col justify-end gap-1.5 text-center" aria-label={`${t('ladder.level')} ${i() + 1}: ${pct}%`}>
              <span
                aria-hidden="true"
                class="num font-display text-[15px] font-extrabold transition-opacity duration-500 motion-reduce:transition-none"
                classList={{ 'opacity-0': !seen() }}
                style={{ 'transition-delay': `${300 + i() * 90}ms` }}
              >
                {pct}%
              </span>
              <i
                aria-hidden="true"
                class={`cut-step block w-full transition-[height] duration-700 ease-out-soft motion-reduce:transition-none ${i() === 0 ? 'bg-amber' : 'bg-white/16'}`}
                style={{ height: seen() ? `${Math.max(14, (pct / levels[0]!) * 100) * 0.72}%` : '4%', 'transition-delay': `${i() * 90}ms` }}
              />
              <small class="num text-xs text-[#b9c5e2]" aria-hidden="true">
                {i() + 1}
              </small>
            </li>
          )}
        </For>
      </ol>
    </aside>
  );
}
