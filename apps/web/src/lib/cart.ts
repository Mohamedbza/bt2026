import { createSignal } from 'solid-js';

export interface CartLine {
  key: string;
  /** RENEWAL: membership fee on its own; id = the membership track (COURSE | PRODUCT). */
  track: 'COURSE' | 'PRODUCT' | 'RENEWAL';
  id: string;
  title: string;
  image: string;
  price: number;
  quantity: number;
  color?: string;
  size?: string;
  shoeSize?: string;
}

const KEY = 'bt.cart';
const load = (): CartLine[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
};
const [lines, setLines] = createSignal<CartLine[]>(load());
export { lines as cart };
const save = (l: CartLine[]) => (setLines(l), localStorage.setItem(KEY, JSON.stringify(l)));
window.addEventListener('storage', (e) => e.key === KEY && setLines(load()));

const keyOf = (l: Omit<CartLine, 'key' | 'quantity'>) => [l.track, l.id, l.color, l.size, l.shoeSize].join('|');

export function addToCart(l: Omit<CartLine, 'key'>) {
  const key = keyOf(l);
  const cur = lines();
  const hit = cur.find((x) => x.key === key);
  if ((l.track === 'COURSE' || l.track === 'RENEWAL') && hit) return;
  save(hit ? cur.map((x) => (x.key === key ? { ...x, quantity: Math.min(50, x.quantity + l.quantity) } : x)) : [...cur, { ...l, key }]);
}
export const setQty = (key: string, q: number) => save(lines().map((x) => (x.key === key ? { ...x, quantity: Math.max(1, Math.min(50, q)) } : x)));
export const removeLine = (key: string) => save(lines().filter((x) => x.key !== key));
export const clearCart = () => save([]);
export const cartCount = () => lines().reduce((s, l) => s + l.quantity, 0);
export const inCart = (track: CartLine['track'], id: string) => lines().some((l) => l.track === track && l.id === id);

export const toApiItems = (ls: CartLine[]) =>
  ls.map((l) =>
    l.track === 'RENEWAL'
      ? { track: 'RENEWAL' as const, membership: l.id as 'COURSE' | 'PRODUCT' }
      : l.track === 'COURSE'
      ? { track: 'COURSE' as const, courseId: l.id }
      : { track: 'PRODUCT' as const, productId: l.id, quantity: l.quantity, color: l.color, size: l.size, shoeSize: l.shoeSize },
  );
