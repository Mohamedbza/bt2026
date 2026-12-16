import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { get, loggedIn } from '../lib/api';
import type { Course, Page, Product } from '../lib/types';
import { t } from '../lib/i18n';
import { categoryLabel, n } from '../lib/fmt';
import { CourseCard, ProductCard } from '../components/Cards';
import { Ladder } from '../components/Ladder';
import { Img, Loading } from '../components/ui';

export default function Home() {
  const [courses] = createResource(() => get<Page<Course>>('/courses', { pageSize: 12 }));
  const [products] = createResource(() => get<Page<Product>>('/products', { pageSize: 24, sort: 'newest' }));
  const [cats] = createResource(() => get<{ category: string; count: number }[]>('/products/categories'));

  return (
    <>
      <section class="hero">
        <div class="container">
          <div style={{ display: 'grid', gap: '18px' }}>
            <h1>{t('home.title')}</h1>
            <p class="lead">{t('home.lead')}</p>
            <div class="hero-actions">
              <A href="/shop" class="btn btn-buy">
                {t('home.cta.shop')}
              </A>
              <Show when={!loggedIn()}>
                <A href="/register" class="btn btn-ghost">
                  {t('home.cta.join')}
                </A>
              </Show>
            </div>
          </div>
          <div class="poster-rail" aria-label={t('home.courses')}>
            <For each={courses()?.items ?? []}>
              {(c, i) => (
                <A href={`/courses/${c.id}`} class="poster" aria-label={c.title}>
                  <Img src={c.imageUrl} alt={c.title} eager={i() < 3} />
                </A>
              )}
            </For>
          </div>
        </div>
      </section>

      <div class="container">
        <section class="section">
          <div class="section-head">
            <h2>{t('home.courses')}</h2>
            <A href="/courses">{t('home.courses.all')}</A>
          </div>
          <Show when={courses()} fallback={<Loading rows={3} h={140} />}>
            <div class="grid-courses">
              <For each={courses()!.items.slice(0, 3)}>{(c) => <CourseCard c={c} />}</For>
            </div>
          </Show>
        </section>

        <section class="section">
          <Show when={courses()?.items.length}>
            <Ladder courses={courses()!.items} />
          </Show>
        </section>

        <section class="section">
          <div class="section-head">
            <h2>{t('home.products')}</h2>
            <A href="/shop">{t('home.products.all')}</A>
          </div>
          <Show when={products()} fallback={<Loading rows={2} h={220} />}>
            <div class="grid-products">
              <For each={products()!.items.filter((p) => p.price > 0 && p.images.length).slice(0, 8)}>{(p) => <ProductCard p={p} />}</For>
            </div>
          </Show>
        </section>

        <Show when={cats()?.length}>
          <section class="section">
            <div class="section-head">
              <h2>{t('home.categories')}</h2>
            </div>
            <div class="cat-grid">
              <For each={cats()!.filter((c) => c.category !== 'legacy')}>
                {(c) => (
                  <A href={`/shop?category=${encodeURIComponent(c.category)}`} class="cat">
                    <strong>{categoryLabel(c.category)}</strong>
                    <span>{t('shop.count', { n: n(c.count) })}</span>
                  </A>
                )}
              </For>
            </div>
          </section>
        </Show>

        <section class="section">
          <div class="section-head">
            <h2>{t('home.how')}</h2>
          </div>
          <ol class="steps">
            <li>
              <h3>{t('home.how.1.t')}</h3>
              <p class="muted">{t('home.how.1.d')}</p>
            </li>
            <li>
              <h3>{t('home.how.2.t')}</h3>
              <p class="muted">{t('home.how.2.d')}</p>
            </li>
            <li>
              <h3>{t('home.how.3.t')}</h3>
              <p class="muted">{t('home.how.3.d')}</p>
            </li>
          </ol>
        </section>
      </div>
    </>
  );
}
