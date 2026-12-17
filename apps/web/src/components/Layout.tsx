import { A, useLocation, useNavigate, useSearchParams } from '@solidjs/router';
import { createEffect, createSignal, Show, type JSX } from 'solid-js';
import { t, lang, setLang } from '../lib/i18n';
import { cartCount } from '../lib/cart';
import { loggedIn } from '../lib/api';
import { ICart, ICourse, IHome, ISearch, IShop, IUser } from './icons';
import { Toaster } from './ui';

function SearchBox() {
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = createSignal('');
  createEffect(() => setQ(loc.pathname === '/shop' ? String(params.q ?? '') : ''));
  return (
    <form
      class="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q().trim();
        nav(v ? `/shop?q=${encodeURIComponent(v)}` : '/shop');
      }}
    >
      <ISearch size={18} />
      <label class="sr-only" for={undefined}>
        {t('search.placeholder')}
      </label>
      <input type="search" enterkeyhint="search" placeholder={t('search.placeholder')} value={q()} onInput={(e) => setQ(e.currentTarget.value)} />
    </form>
  );
}

export function Layout(p: { children?: JSX.Element }) {
  const loc = useLocation();
  const on = (prefix: string) => (prefix === '/' ? loc.pathname === '/' : loc.pathname.startsWith(prefix));
  const accHref = () => (loggedIn() ? '/account' : '/login');
  return (
    <>
      <a href="#main" class="sr-only">
        {t('nav.home')}
      </a>
      <header class="topbar">
        <div class="container">
          <A href="/" class="brand" aria-label="Business Titans">
            <img src="/logo.png" alt="" width="34" height="34" />
            <span>Business Titans</span>
          </A>
          <nav class="top-nav" aria-label="main">
            <A href="/shop" classList={{ active: on('/shop') || on('/p/') }}>
              {t('nav.shop')}
            </A>
            <A href="/courses" classList={{ active: on('/courses') }}>
              {t('nav.courses')}
            </A>
          </nav>
          <SearchBox />
          <div class="top-actions">
            <button class="lang-btn" onClick={() => setLang(lang() === 'ar' ? 'fr' : 'ar')} lang={lang() === 'ar' ? 'fr' : 'ar'}>
              {t('nav.lang')}
            </button>
            <A href="/cart" class="icon-btn hide-mobile" aria-label={t('nav.cart')}>
              <ICart />
              <Show when={cartCount() > 0}>
                <span class="count-dot">{cartCount()}</span>
              </Show>
            </A>
            <A href={accHref()} class="icon-btn hide-mobile" aria-label={t('nav.account')}>
              <IUser />
            </A>
          </div>
        </div>
      </header>
      <div class="mobile-search">
        <SearchBox />
      </div>
      <main id="main">{p.children}</main>
      <footer class="footer hide-mobile">
        <div class="container">
          <span>Business Titans — {t('footer.tag')}</span>
          <span>
            <A href="/terms">{lang() === 'fr' ? 'Conditions générales' : 'الشروط والأحكام'}</A> · © {new Date().getFullYear()} {t('footer.rights')}
          </span>
        </div>
      </footer>
      <nav class="tabbar" aria-label="tabs">
        <A href="/" classList={{ active: on('/') }}>
          <IHome />
          {t('nav.home')}
        </A>
        <A href="/shop" classList={{ active: on('/shop') || on('/p/') }}>
          <IShop />
          {t('nav.shop')}
        </A>
        <A href="/courses" classList={{ active: on('/courses') }}>
          <ICourse />
          {t('nav.courses')}
        </A>
        <A href="/cart" classList={{ active: on('/cart') }}>
          <ICart />
          <Show when={cartCount() > 0}>
            <span class="count-dot">{cartCount()}</span>
          </Show>
          {t('nav.cart')}
        </A>
        <A href={accHref()} classList={{ active: on('/account') || on('/login') || on('/register') }}>
          <IUser />
          {loggedIn() ? t('nav.account') : t('nav.login')}
        </A>
      </nav>
      <Toaster />
    </>
  );
}
