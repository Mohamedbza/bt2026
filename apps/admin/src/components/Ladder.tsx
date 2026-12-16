import { A } from '@solidjs/router';
import { createSignal, For, Show } from 'solid-js';
import { da, pct } from '../lib/fmt';
import { SKIP_REASON } from '../lib/labels';
import type { UplineMember } from '../lib/types';

const FIRST = 12;
const MAX_BP = 2500; // level-1 maximum: a full-width bar

/**
 * The commission ladder. One rung per upline level; each level steps inward and its bar is the
 * share of the order price that level receives. Skipped members stay visible with the reason,
 * so the answer to "why didn't I earn?" is on screen.
 */
export default function Ladder(props: { rungs: UplineMember[]; base: number; title: string; note?: string }) {
  const [all, setAll] = createSignal(false);
  const shown = () => (all() ? props.rungs : props.rungs.slice(0, FIRST));
  const total = () => props.rungs.reduce((s, r) => s + r.amount, 0);
  const paidCount = () => props.rungs.filter((r) => !r.reason).length;

  return (
    <section class="ladder" aria-label={props.title}>
      <div class="ladder-head">
        <h3>{props.title}</h3>
        <span class="muted small">
          {paidCount()} من {props.rungs.length} في الشبكة يربحون
        </span>
      </div>
      <Show when={props.note}>
        <p class="muted small" style={{ 'margin-bottom': '10px' }}>
          {props.note}
        </p>
      </Show>
      <Show when={props.rungs.length} fallback={<p class="muted">المشتري ليس له راعٍ، لا توجد عمولات على هذا الطلب.</p>}>
        <ol>
          <For each={shown()}>
            {(r) => (
              <li class={`rung ${r.reason ? 'skip' : ''}`} style={{ '--lvl': r.level }}>
                <span class="lvl" title={`المستوى ${r.level}`}>
                  {r.level}
                </span>
                <span class="who">
                  <A href={`/members/${r.userId}`}>{r.username ?? r.userId}</A>
                  <span class="faint small ltr">{r.userId}</span>
                </span>
                <span class="amt">
                  <Show when={!r.reason} fallback={<span class="faint">—</span>}>
                    {da(r.amount)}
                    <small>{pct(r.rateBp)}</small>
                  </Show>
                </span>
                <Show
                  when={!r.reason}
                  fallback={<span class="why">{SKIP_REASON[r.reason!]}</span>}
                >
                  <span class="bar" aria-hidden="true">
                    <i style={{ width: `${Math.min(100, (r.rateBp / MAX_BP) * 100)}%` }} />
                  </span>
                </Show>
              </li>
            )}
          </For>
        </ol>
        <Show when={props.rungs.length > FIRST}>
          <button class="btn btn-ghost btn-sm ladder-more" onClick={() => setAll(!all())}>
            {all() ? 'إظهار أول 12 مستوى فقط' : `إظهار المستويات المتبقية (${props.rungs.length - FIRST})`}
          </button>
        </Show>
        <div class="ladder-foot">
          <span>مجموع العمولات</span>
          <span>
            <span class="muted small" style={{ 'font-weight': 400, 'margin-inline-end': '10px' }}>
              <span class="num">{props.base ? pct(Math.round((total() / props.base) * 10000)) : '0%'}</span> من سعر الطلب
            </span>
            <span class="num">{da(total())}</span>
          </span>
        </div>
      </Show>
    </section>
  );
}
