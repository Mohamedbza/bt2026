import { createResource, For, Show } from 'solid-js';
import { get } from '../lib/api';
import type { Course, Page } from '../lib/types';
import { t } from '../lib/i18n';
import { CourseCard } from '../components/Cards';
import { Empty, ErrorBox, Loading } from '../components/ui';

export default function Courses() {
  const [r, { refetch }] = createResource(() => get<Page<Course>>('/courses', { pageSize: 100 }));
  return (
    <div class="container">
      <div class="page-head">
        <h1 style={{ 'font-size': 'clamp(26px,6vw,38px)' }}>{t('courses.title')}</h1>
        <p class="muted">{t('courses.lead')}</p>
      </div>
      <Show when={!r.error} fallback={<ErrorBox error={r.error} retry={refetch} />}>
        <Show when={r()} fallback={<Loading rows={4} h={140} />}>
          <Show when={r()!.items.length} fallback={<Empty text={t('common.error')} />}>
            <div class="grid-courses">
              <For each={r()!.items}>{(c, i) => <CourseCard c={c} eager={i() < 4} />}</For>
            </div>
          </Show>
        </Show>
      </Show>
    </div>
  );
}
