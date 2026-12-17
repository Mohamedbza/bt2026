import { A, useLocation, useNavigate, useSearchParams } from '@solidjs/router';
import { createEffect, createSignal, Show, type JSX } from 'solid-js';
import { t, lang, setLang } from '../lib/i18n';
import { cartCount } from '../lib/cart';
import { loggedIn } from '../lib/api';
import { COMPANY } from '../lib/config';
import { ICart, ICourse, ISearch, IShop, IUser } from './icons';
import { Toaster } from './ui';

function SearchBox(p: { class?: string }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = createSignal('');
  createEffect(() => setQ(loc.pathname === '/' ? String(params.q ?? '') : ''));
  return (
    <form
      class={`relative min-w-0 flex-1 ${p.class ?? ''}`}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q().trim();
        nav(v ? `/?q=${encodeURIComponent(v)}` : '/');
      }}
    >
      <ISearch size={18} class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
      <input
        type="search"
        enterkeyhint="search"
        aria-label={t('search.placeholder')}
        placeholder={t('search.placeholder')}
        value={q()}
        onInput={(e) => setQ(e.currentTarget.value)}
        class="h-11 w-full rounded-full border border-line bg-paper ps-11 pe-4 text-sm transition-colors placeholder:text-ink-3 focus:border-navy focus:bg-card focus:outline-none focus:ring-3 focus:ring-navy-tint"
      />
    </form>
  );
}

const iconBtn = 'relative inline-grid size-11 place-items-center rounded-full text-ink hover:bg-navy-tint';
const dot = (pos = 'top-1 end-0.5') => `absolute ${pos} min-w-[18px] h-[18px] px-1 rounded-full bg-amber text-amber-ink font-display text-[11px] font-bold leading-[18px] text-center`;

export function Layout(p: { children?: JSX.Element }) {
  const loc = useLocation();
  const on = (prefix: string) => (prefix === '/' ? loc.pathname === '/' : loc.pathname.startsWith(prefix));
  const accHref = () => (loggedIn() ? '/account' : '/login');
  const navLink = (active: boolean) =>
    `rounded-full px-3.5 py-2 font-medium transition-colors ${active ? 'bg-navy-tint text-navy' : 'text-ink-2 hover:text-navy'}`;
  const tab = (active: boolean) =>
    `relative flex h-[62px] flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium ${active ? 'text-navy before:absolute before:top-0 before:h-1 before:w-7 before:bg-navy before:[clip-path:polygon(4px_0,100%_0,calc(100%-4px)_100%,0_100%)]' : 'text-ink-3'}`;

  return (
    <>
      <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">
        {t('nav.home')}
      </a>
      <header class="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md backdrop-saturate-150">
        <div class="container flex h-[60px] items-center gap-3 lg:h-[68px] lg:gap-5">
          <A href="/" class="flex shrink-0 items-center gap-2.5 font-display text-[19px] font-extrabold text-navy-deep" aria-label="Business Titans">
            <img src="/logo.png" alt="" width="34" height="34" class="size-[34px]" />
            <span class="hidden whitespace-nowrap xs:inline">Business Titans</span>
          </A>
          <nav class="hidden gap-0.5 lg:flex" aria-label="main">
            <A href="/" class={navLink(on('/') || on('/p/'))}>
              {t('nav.shop')}
            </A>
            <A href="/courses" class={navLink(on('/courses'))}>
              {t('nav.courses')}
            </A>
          </nav>
          <SearchBox class="hidden max-w-[420px] xs:block lg:ms-auto" />
          <div class="ms-auto flex items-center gap-1 xs:ms-0">
            <button
              class="h-9 rounded-full border border-line-2 bg-card px-3.5 text-[13px] font-semibold text-navy hover:border-navy"
              onClick={() => setLang(lang() === 'ar' ? 'fr' : 'ar')}
              lang={lang() === 'ar' ? 'fr' : 'ar'}
            >
              {t('nav.lang')}
            </button>
            <A href="/cart" class={`${iconBtn} max-lg:hidden`} aria-label={t('nav.cart')}>
              <ICart />
              <Show when={cartCount() > 0}>
                <span class={dot()}>{cartCount()}</span>
              </Show>
            </A>
            <A href={accHref()} class={`${iconBtn} max-lg:hidden`} aria-label={t('nav.account')}>
              <IUser />
            </A>
          </div>
        </div>
      </header>
      <div class="px-4 pt-2.5 xs:hidden">
        <SearchBox />
      </div>

      <main id="main" class="overflow-x-clip pb-0">
        {p.children}
      </main>

      <footer class="mt-16 bg-night pt-11 pb-[calc(62px+20px+env(safe-area-inset-bottom))] text-sm text-[#b9c5e2] lg:mt-22 lg:pb-7">
        <div class="container grid grid-cols-2 gap-7 lg:grid-cols-[1.3fr_1fr_1fr_1.4fr] lg:gap-10">
          <div class="col-span-full grid justify-items-start gap-1.5 lg:col-span-1">
            <img src="/logo-white.png" alt="" width="44" height="44" loading="lazy" class="size-11" />
            <strong class="font-display text-[22px] font-extrabold text-white">Business Titans</strong>
            <p>{t('footer.tag')}</p>
          </div>
          <FooterCol title={t('footer.shop')}>
            <A href="/">{t('nav.shop')}</A>
            <A href="/courses">{t('nav.courses')}</A>
            <A href="/cart">{t('nav.cart')}</A>
          </FooterCol>
          <FooterCol title={t('footer.help')}>
            <A href={accHref()}>{loggedIn() ? t('nav.account') : t('nav.login')}</A>
            <Show when={!loggedIn()}>
              <A href="/register">{t('auth.register')}</A>
            </Show>
            <A href="/terms">{t('footer.terms')}</A>
          </FooterCol>
          <address class="col-span-full grid content-start gap-2.5 not-italic lg:col-span-1">
            <h2 class="mb-0.5 font-display text-[15px] font-bold text-white">{t('footer.contact')}</h2>
            <a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`} dir="ltr" class="text-start hover:text-white hover:underline">
              {COMPANY.phone}
            </a>
            <a href={`mailto:${COMPANY.email}`} dir="ltr" class="text-start break-all hover:text-white hover:underline">
              {COMPANY.email}
            </a>
            <span class="max-w-[40ch] leading-relaxed">{COMPANY.address}</span>
          </address>
        </div>
        <div class="container mt-9 flex flex-wrap justify-between gap-x-6 gap-y-1.5 border-t border-white/12 pt-4.5 text-[12.5px] text-haze">
          <span>
            © {new Date().getFullYear()} <bdi>{COMPANY.name}</bdi>. {t('footer.rights')}
          </span>
          <span dir="ltr">RC {COMPANY.rc}</span>
        </div>
      </footer>

      <nav class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="tabs">
        <A href="/" class={tab(on('/') || on('/p/'))}>
          <IShop />
          {t('nav.shop')}
        </A>
        <A href="/courses" class={tab(on('/courses'))}>
          <ICourse />
          {t('nav.courses')}
        </A>
        <A href="/cart" class={tab(on('/cart'))}>
          <ICart />
          <Show when={cartCount() > 0}>
            <span class={dot('top-1.5 end-[calc(50%-22px)]')}>{cartCount()}</span>
          </Show>
          {t('nav.cart')}
        </A>
        <A href={accHref()} class={tab(on('/account') || on('/login') || on('/register'))}>
          <IUser />
          {loggedIn() ? t('nav.account') : t('nav.login')}
        </A>
      </nav>
      <Toaster />
    </>
  );
}

function FooterCol(p: { title: string; children: JSX.Element }) {
  return (
    <nav class="grid min-w-0 content-start gap-2.5 [&_a:hover]:text-white [&_a:hover]:underline [&_a]:underline-offset-3" aria-label={p.title}>
      <h2 class="mb-0.5 font-display text-[15px] font-bold text-white">{p.title}</h2>
      {p.children}
    </nav>
  );
}
