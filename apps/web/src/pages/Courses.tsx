import { createResource, For, Show } from 'solid-js';
import { get } from '../lib/api';
import type { Course, Page } from '../lib/types';
import { t } from '../lib/i18n';
import { CourseCard } from '../components/Cards';
import { Ladder } from '../components/Ladder';
import { Empty, ErrorBox, Loading } from '../components/ui';

export default function Courses() {
  const [r, { refetch }] = createResource(() => get<Page<Course>>('/courses', { pageSize: 100 }));
  return (
    <>
      <section aria-labelledby="courses-t" class="cut-band mb-4.5 bg-night pt-7 pb-[calc(var(--edge)+20px)] text-white [--edge:28px] lg:mb-7 lg:pt-12 lg:pb-[calc(var(--edge)+30px)] lg:[--edge:44px]">
        <div class="container grid gap-2 motion-safe:animate-soft-rise">
          <h1 id="courses-t" class="font-display text-[clamp(30px,7vw,52px)] leading-tight font-extrabold">
            {t('courses.title')}
          </h1>
          <p class="max-w-[52ch] text-[16.5px] text-mist">{t('courses.band')}</p>
          <p class="text-sm text-haze">{t('courses.lead')}</p>
        </div>
      </section>
      <div class="container">
        <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
          <Show when={r()} fallback={<Loading rows={4} h={140} />}>
            <Show when={r()!.items.length} fallback={<Empty text={t('common.error')} />}>
              <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3 xl:gap-4">
                <For each={r()!.items}>{(c, i) => <CourseCard c={c} eager={i() < 4} style={{ 'animation-delay': `${Math.min(i(), 9) * 50}ms` }} />}</For>
              </div>
              <div class="pt-10">
                <Ladder courses={r()!.items} />
              </div>
            </Show>
          </Show>
        </Show>
      </div>
    </>
  );
}
