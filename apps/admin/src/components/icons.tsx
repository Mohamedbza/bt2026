import type { JSX } from 'solid-js';

/** Each call renders its own SVG nodes (a shared JSX node would move between places). */
const PATHS: Record<string, () => JSX.Element> = {
  plus: () => <path d="M12 5v14M5 12h14" />,
  edit: () => <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4" />,
  eye: () => (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: () => <path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  trash: () => <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  check: () => <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: () => <path d="M6 6l12 12M18 6 6 18" />,
  send: () => <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  download: () => <path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16" />,
  upload: () => <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  key: () => (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 9-9M16 7l3 3M14 9l2 2" />
    </>
  ),
  power: () => <path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0" />,
  logout: () => <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />,
  next: () => <path d="m15 18-6-6 6-6" />, // RTL: "next" points left
  prev: () => <path d="m9 18 6-6-6-6" />,
  refresh: () => <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  copy: () => (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </>
  ),
  network: () => (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <circle cx="5" cy="19" r="2.5" />
      <circle cx="19" cy="19" r="2.5" />
      <path d="M12 7.5v4M12 11.5 6 16.5M12 11.5l6 5" />
    </>
  ),
  home: () => <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  orders: () => <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />,
  cash: () => (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 10v4M18 10v4" />
    </>
  ),
  people: () => <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />,
  userPlus: () => <path d="M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M3 21a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6" />,
  rank: () => <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />,
  box: () => (
    <>
      <path d="m3 7 9-4 9 4v10l-9 4-9-4z" />
      <path d="m3 7 9 4 9-4M12 11v10" />
    </>
  ),
  course: () => (
    <>
      <rect x="3" y="5" width="18" height="13" rx="2" />
      <path d="m10 9.5 4.5 2.5-4.5 2.5zM8 21h8" />
    </>
  ),
  bell: () => <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />,
  audit: () => <path d="M9 4h6l1 2h3v15H5V6h3zM9 11h6M9 15h4" />,
  shield: () => <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4" />,
  menu: () => <path d="M4 7h16M4 12h16M4 17h16" />,
  clock: () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  chart: () => <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  trophy: () => <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />,
  wallet: () => (
    <>
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M3 10h18M16 15h2M6 6V5a1 1 0 0 1 1-1h11" />
    </>
  ),
  bank: () => <path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18" />,
  coins: () => (
    <>
      <ellipse cx="9" cy="7" rx="6" ry="3" />
      <path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 12v5c0 1.7 2.7 3 6 3 1.2 0 2.3-.2 3.2-.5" />
      <path d="M15 13.5c3.4 0 6-1.3 6-3M15 18c3.4 0 6-1.3 6-3v-4.5" />
    </>
  ),
  arrowBack: () => <path d="M5 12h14M13 6l6 6-6 6" />,
  image: () => (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="m21 16-5-5-9 9" />
    </>
  ),
  star: () => <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  search: () => (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  store: () => <path d="M4 10v10h16V10M3 4h18l-1.5 6h-15zM9 20v-5h6v5" />,
  sliders: () => <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" />,
};

export type IconName = keyof typeof PATHS;
export function Icon(p: { name: IconName; size?: number; class?: string; style?: JSX.CSSProperties }) {
  return (
    <svg
      class={`ic ${p.class ?? ''}`}
      width={p.size ?? 18}
      height={p.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style={p.style}
    >
      {PATHS[p.name]!()}
    </svg>
  );
}
