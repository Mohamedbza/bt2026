import { createMemo, createSignal, For, Show } from 'solid-js';
import { da } from '../lib/fmt';

export interface Series {
  key: string;
  label: string;
  color: string;
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const W = 720;
const H = 280;
const PAD = { top: 12, bottom: 28, side: 44 };

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

/** Rounded top corners (4px), square at the baseline. */
function bar(x: number, y: number, w: number, h: number) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Grouped monthly bars on one axis (same unit: DA). Time runs right→left to match the RTL page.
 * Hover a month for exact values; a table view is provided below the chart.
 */
export default function BarChart(props: {
  rows: Record<string, number | string>[];
  x: string;
  xLabel: (v: string) => string;
  series: Series[];
}) {
  const [hover, setHover] = createSignal<number | null>(null);
  const max = createMemo(() => niceMax(Math.max(0, ...props.rows.flatMap((r) => props.series.map((s) => Number(r[s.key]))))));
  const innerW = W - PAD.side * 2;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = () => innerW / Math.max(1, props.rows.length);
  // RTL: first (oldest) row on the right
  const slotX = (i: number) => PAD.side + innerW - (i + 1) * slot();
  const barW = () => Math.max(4, Math.min(18, (slot() - 10) / props.series.length - 2));
  const y = (v: number) => PAD.top + innerH - (v / max()) * innerH;
  const ticks = () => [0, 0.25, 0.5, 0.75, 1].map((t) => t * max());

  return (
    <div class="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="الإيرادات والعمولات شهرياً">
        <g class="grid">
          <For each={ticks()}>{(t) => <line x1={PAD.side} x2={W - PAD.side} y1={y(t)} y2={y(t)} />}</For>
        </g>
        <g class="axis">
          <For each={ticks()}>
            {(t) => (
              <text x={W - PAD.side + 8} y={y(t) + 4} text-anchor="start" direction="ltr">
                {compact.format(t)}
              </text>
            )}
          </For>
          <For each={props.rows}>
            {(r, i) => (
              <text x={slotX(i()) + slot() / 2} y={H - 8} text-anchor="middle">
                {props.xLabel(String(r[props.x]))}
              </text>
            )}
          </For>
        </g>
        <For each={props.rows}>
          {(r, i) => {
            const groupW = () => props.series.length * barW() + (props.series.length - 1) * 2;
            const x0 = () => slotX(i()) + (slot() - groupW()) / 2;
            return (
              <g>
                <rect class={`hit ${hover() === i() ? 'on' : ''}`} x={slotX(i())} y={PAD.top} width={slot()} height={innerH} onMouseEnter={() => setHover(i())} />
                <For each={props.series}>
                  {(s, j) => {
                    const v = () => Number(r[s.key]);
                    // RTL inside the group too: first series on the right
                    const bx = () => x0() + groupW() - (j() + 1) * barW() - j() * 2;
                    return <path d={bar(bx(), y(v()), barW(), PAD.top + innerH - y(v()))} fill={s.color} pointer-events="none" />;
                  }}
                </For>
              </g>
            );
          }}
        </For>
        <line x1={PAD.side} x2={W - PAD.side} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke="var(--line-2)" />
      </svg>
      <Show when={hover() !== null && props.rows[hover()!]}>
        {(row) => (
          <div class="tip" style={{ left: `${((slotX(hover()!) + slot() / 2) / W) * 100}%`, top: `${(PAD.top / H) * 100}%` }}>
            <b>{props.xLabel(String(row()[props.x]))}</b>
            <For each={props.series}>
              {(s) => (
                <div>
                  <i style={{ background: s.color }} />
                  {s.label}: <span class="num">{da(Number(row()[s.key]))}</span>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}
