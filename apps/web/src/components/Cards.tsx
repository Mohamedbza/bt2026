import { A } from '@solidjs/router';
import { Show } from 'solid-js';
import type { Course, Product } from '../lib/types';
import { categoryLabel, n, productTitle } from '../lib/fmt';
import { t } from '../lib/i18n';
import { Img, Price } from './ui';
import { IClock, IStar } from './icons';

export function ProductCard(p: { p: Product; eager?: boolean }) {
  return (
    <A href={`/p/${p.p.code}`} class="pcard">
      <div class="img">
        <Img src={p.p.images[0]} alt={productTitle(p.p)} eager={p.eager} />
      </div>
      <div class="body">
        <span class="title">{productTitle(p.p)}</span>
        <div class="meta">
          <span>{categoryLabel(p.p.category)}</span>
          <Show when={p.p.rating > 0}>
            <span class="num" style={{ display: 'inline-flex', gap: '3px', 'align-items': 'center' }}>
              <IStar size={12} /> {p.p.rating.toFixed(1)}
            </span>
          </Show>
        </div>
        <Price value={p.p.price} />
      </div>
    </A>
  );
}

export function CourseCard(p: { c: Course; eager?: boolean }) {
  return (
    <A href={`/courses/${p.c.id}`} class="ccard">
      <div class="img">
        <Img src={p.c.imageUrl} alt={p.c.title} eager={p.eager} />
      </div>
      <div class="body">
        <h3>{p.c.title}</h3>
        <span class="by">
          {t('course.by')} {p.c.author}
        </span>
        <div class="facts" style={{ 'font-size': '12.5px' }}>
          <Show when={p.c.episodes > 0}>
            <span>{t('course.episodes', { n: p.c.episodes })}</span>
          </Show>
          <Show when={p.c.totalHours > 0}>
            <span>
              <IClock size={14} /> {t('course.hours', { n: n(p.c.totalHours) })}
            </span>
          </Show>
        </div>
        <Price value={p.c.price} />
      </div>
    </A>
  );
}
