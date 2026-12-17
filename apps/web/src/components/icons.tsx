import type { JSX } from 'solid-js';

type P = { size?: number; class?: string };
const svg = (d: () => JSX.Element) => (p: P) => (
  <svg
    width={p.size ?? 22}
    height={p.size ?? 22}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    class={p.class}
    aria-hidden="true"
  >
    {d()}
  </svg>
);

export const IHome = svg(() => <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />);
export const IShop = svg(() => 
  <>
    <path d="M4 7h16l-1.2 12.1a1 1 0 0 1-1 .9H6.2a1 1 0 0 1-1-.9z" />
    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
  </>,
);
export const ICourse = svg(() => 
  <>
    <rect x="3" y="5" width="18" height="13" rx="2" />
    <path d="m10 9.5 4.5 2.5-4.5 2.5z" />
    <path d="M8 21h8" />
  </>,
);
export const ICart = svg(() => 
  <>
    <path d="M3 4h2l2.2 11.1a1 1 0 0 0 1 .9h9.4a1 1 0 0 0 1-.8L20 8H6" />
    <circle cx="9" cy="20" r="1.3" />
    <circle cx="17" cy="20" r="1.3" />
  </>,
);
export const IUser = svg(() => 
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>,
);
export const ISearch = svg(() => 
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
);
export const IBack = svg(() => <path d="m15 18-6-6 6-6" />);
export const IChevron = svg(() => <path d="m9 18 6-6-6-6" />);
export const IStar = svg(() => <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />);
export const IClock = svg(() => 
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
);
export const IList = svg(() => <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />);
export const IBox = svg(() => 
  <>
    <path d="m3 7 9-4 9 4v10l-9 4-9-4z" />
    <path d="m3 7 9 4 9-4M12 11v10" />
  </>,
);
export const INetwork = svg(() => 
  <>
    <circle cx="12" cy="5" r="2.5" />
    <circle cx="5" cy="19" r="2.5" />
    <circle cx="19" cy="19" r="2.5" />
    <path d="M12 7.5v4M12 11.5 6 16.5M12 11.5l6 5" />
  </>,
);
export const IWallet = svg(() => 
  <>
    <rect x="3" y="6" width="18" height="14" rx="2" />
    <path d="M3 10h18M16 15h2" />
    <path d="M6 6V5a1 1 0 0 1 1-1h11" />
  </>,
);
export const IChart = svg(() => <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />);
export const IBell = svg(() => 
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </>,
);
export const ISettings = svg(() => 
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </>,
);
export const ICheck = svg(() => <path d="m5 12 5 5L20 7" />);
export const IUpload = svg(() => 
  <>
    <path d="M12 16V4m0 0-4 4m4-4 4 4" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </>,
);
export const ITrash = svg(() => <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);
export const ICopy = svg(() => 
  <>
    <rect x="8" y="8" width="13" height="13" rx="2" />
    <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
  </>,
);
export const IShare = svg(() => 
  <>
    <circle cx="18" cy="5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="19" r="2.5" />
    <path d="m8.3 10.8 7.4-4.4M8.3 13.2l7.4 4.4" />
  </>,
);
export const ITruck = svg(() => 
  <>
    <path d="M2 6h12v10H2zM14 10h4l3 3v3h-7" />
    <circle cx="6" cy="18" r="1.8" />
    <circle cx="17" cy="18" r="1.8" />
  </>,
);
export const ILogout = svg(() => <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />);

/* ---- category icons (same subjects as the mobile app's Material icons) ---- */
export const IGrid = svg(() => (
  <>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </>
));
export const IHanger = svg(() => (
  <>
    <path d="M12 9.5V8.6a1.9 1.9 0 1 0-1.9-1.9" />
    <path d="M12 9.5 3.6 15.4a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8z" />
  </>
));
export const IWatch = svg(() => (
  <>
    <circle cx="12" cy="12" r="5.5" />
    <path d="M12 9.8V12l1.4 1.2M9 7.2 9.6 3h4.8l.6 4.2M9 16.8l.6 4.2h4.8l.6-4.2" />
  </>
));
export const IBottle = svg(() => (
  <>
    <path d="M10 3h4v3h-4z" />
    <path d="M9 9a3 3 0 0 1 3-3 3 3 0 0 1 3 3v10a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" />
    <path d="M9 13h6" />
  </>
));
export const IChair = svg(() => (
  <>
    <path d="M7 11V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6" />
    <path d="M5 11h14v4H5zM7 15v6M17 15v6" />
  </>
));
export const IWasher = svg(() => (
  <>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <circle cx="12" cy="13" r="4.5" />
    <path d="M7.5 6.5h.01M10.5 6.5h.01" />
  </>
));
export const IPhone = svg(() => (
  <>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
    <path d="M11 18.5h2" />
  </>
));
export const IBall = svg(() => (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m12 7.5 4.3 3.1-1.6 5H9.3l-1.6-5zM12 3v4.5M21 10.6l-4.7 0M17.8 19.4l-3.1-3.8M6.2 19.4l3.1-3.8M3 10.6h4.7" />
  </>
));
