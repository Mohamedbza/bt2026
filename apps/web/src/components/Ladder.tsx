import { createMemo, createSignal, For, Show } from 'solid-js';
import type { Course } from '../lib/types';
import { t } from '../lib/i18n';
import { da, n } from '../lib/fmt';
import { LADDER_BP, applyBp } from '../lib/rules';

/** "How much does each level earn?" — the commission plan made tangible with a real course price. */
export function Ladder(p: { courses: Course[] }) {
  const priced = () => p.courses.filter((c) => c.price > 0).slice(0, 6);
  const [pick, setPick] = createSignal<string | null>(null);
  const course = () => priced().find((c) => c.id === pick()) ?? priced()[0];
  const price = () => course()?.price ?? 10_000;
  const rows = createMemo(() => LADDER_BP.map((bp, i) => ({ level: i + 1, bp, amount: applyBp(price(), bp) })));
  const total = () => rows().reduce((s, r) => s + r.amount, 0);
  const max = () => rows()[0]!.amount || 1;

  return (
    <section class="ladder" aria-labelledby="ladder-t">
      <div class="ladder-head">
        <h2 id="ladder-t">{t('ladder.title')}</h2>
        <p class="muted">{t('ladder.lead')}</p>
        <div class="ladder-pick" role="group" aria-label={t('home.courses')}>
          <For each={priced()}>
            {(c) => (
              <button class="chip" aria-pressed={course()?.id === c.id} onClick={() => setPick(c.id)}>
                <span style={{ 'max-width': '18ch', overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' }}>{c.title}</span>
                <span class="num">{n(c.price)}</span>
              </button>
            )}
          </For>
        </div>
        <p class="muted" style={{ 'font-size': '13px' }}>
          {t('ladder.note')}
        </p>
      </div>
      <div>
        <ol class="ladder-rows" aria-live="polite">
          <For each={rows()}>
            {(r) => (
              <li class="ladder-row">
                <span class="lv num" aria-label={`${t('ladder.level')} ${r.level}`}>
                  {r.level}
                </span>
                <span class="bar">
                  <i style={{ '--w': `${Math.max(8, (r.amount / max()) * 100)}%` }}>
                    <span class="num">{r.bp / 100}%</span>
                  </i>
                </span>
                <span class="amt num">{da(r.amount)}</span>
              </li>
            )}
          </For>
        </ol>
        <div class="ladder-foot">
          <div class="ladder-total">
            <span>{t('ladder.total')}</span>
            <span class="num">{da(total())}</span>
          </div>
          <Show when={true}>
            <p class="muted" style={{ 'font-size': '13px' }}>
              <strong>{t('ladder.open')}:</strong> {t('ladder.open.d')}
            </p>
          </Show>
        </div>
      </div>
    </section>
  );
}
