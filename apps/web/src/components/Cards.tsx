import { A } from '@solidjs/router';
import { Show, type JSX } from 'solid-js';
import type { Course, Product } from '../lib/types';
import { categoryLabel, n, productTitle } from '../lib/fmt';
import { t } from '../lib/i18n';
import { Img } from './ui';
import { IClock, IStar } from './icons';

/** Amber price tag cut on its end, as in the logo. */
function PriceTag(p: { value: number; class?: string; small?: boolean }) {
  return (
    <span
      class={`cut-tag inline-flex w-fit items-center gap-1 bg-amber ps-2.5 font-display leading-none font-extrabold text-amber-ink ${
        p.small ? 'py-[5px] pe-3.5 text-[13px]' : 'py-[7px] pe-4 text-[15px]'
      } ${p.class ?? ''}`}
    >
      {/* .num isolates the digits as LTR; keep it off the tag so start/end follow the page */}
      <span class="num">{n(p.value)}</span> <small class="text-[10.5px] font-bold">{t('common.da')}</small>
    </span>
  );
}

export function ProductCard(p: { p: Product; eager?: boolean; style?: JSX.CSSProperties }) {
  return (
    <A
      href={`/p/${p.p.code}`}
      style={p.style}
      class="group flex min-w-0 flex-col gap-2 rounded-xl focus-visible:outline-offset-4 motion-safe:animate-soft-rise"
    >
      <div class="relative aspect-square overflow-hidden rounded-xl bg-[#e7ebf3] shadow-[0_1px_2px_rgba(15,27,51,0.06)] transition-[translate,box-shadow] duration-500 ease-out-soft group-hover:-translate-y-1 group-hover:shadow-[0_14px_28px_-16px_rgba(15,27,51,0.45)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 [&>.skel]:absolute [&>.skel]:inset-0 [&>img]:absolute [&>img]:inset-0 [&>img]:size-full [&>img]:object-cover [&>img]:transition-[scale] [&>img]:duration-700 [&>img]:ease-out-soft group-hover:[&>img]:scale-105 motion-reduce:[&>img]:transition-none motion-reduce:group-hover:[&>img]:scale-100">
        <Img src={p.p.images[0]} alt={productTitle(p.p)} eager={p.eager} />
        <PriceTag value={p.p.price} small class="absolute start-0 bottom-2 z-10" />
      </div>
      <div class="grid gap-0.5 px-0.5">
        <span class="line-clamp-2 text-[13px] leading-[1.45] font-medium transition-colors duration-300 group-hover:text-navy">{productTitle(p.p)}</span>
        <div class="flex items-center justify-between gap-1.5 text-[11.5px] text-ink-3">
          <span class="truncate">{categoryLabel(p.p.category)}</span>
          <Show when={p.p.rating > 0}>
            <span class="num inline-flex flex-none items-center gap-[3px] text-ink-2">
              <IStar size={11} class="fill-amber-deep text-amber-deep" /> {p.p.rating.toFixed(1)}
            </span>
          </Show>
        </div>
      </div>
    </A>
  );
}

export function CourseCard(p: { c: Course; eager?: boolean; style?: JSX.CSSProperties }) {
  return (
    <A
      href={`/courses/${p.c.id}`}
      style={p.style}
      class="group grid grid-cols-[112px_minmax(0,1fr)] items-center gap-4 rounded-2xl bg-card p-3 shadow-[0_1px_0_var(--color-line)] ring-1 ring-transparent transition-[translate,box-shadow] duration-500 ease-out-soft hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-18px_rgba(15,27,51,0.4)] hover:ring-line-2 motion-safe:animate-soft-rise motion-reduce:hover:translate-y-0"
    >
      <div class="relative aspect-[3/4] overflow-hidden rounded-xl bg-[#eef1f7] [&>*]:absolute [&>*]:inset-0 [&>*]:size-full [&>img]:object-cover">
        <Img src={p.c.imageUrl} alt={p.c.title} eager={p.eager} />
      </div>
      <div class="grid content-center gap-1.5">
        <h3 class="font-display text-[17.5px] leading-snug font-bold group-hover:text-navy">{p.c.title}</h3>
        <span class="text-[13px] text-ink-2">
          {t('course.by')} {p.c.author}
        </span>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
          <Show when={p.c.episodes > 0}>
            <span>{t('course.episodes', { n: p.c.episodes })}</span>
          </Show>
          <Show when={p.c.totalHours > 0}>
            <span class="inline-flex items-center gap-1.5">
              <IClock size={14} /> {t('course.hours', { n: n(p.c.totalHours) })}
            </span>
          </Show>
        </div>
        <PriceTag value={p.c.price} class="mt-1" />
      </div>
    </A>
  );
}
