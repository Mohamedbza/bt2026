/** Product colors are stored as "#rrggbb". Legacy rows hold ARGB hex ("ffffffff") or a plain name. */
export function swatch(c: string): string | null {
  const m = /^(?:#|0x)?([0-9a-f]{2})?([0-9a-f]{6})$/i.exec(c.trim());
  return m ? `#${m[2]!.toLowerCase()}` : null;
}

/** Common clothing/accessory colors, with the name the admin sees. */
export const PALETTE: [string, string][] = [
  ['#000000', 'أسود'],
  ['#ffffff', 'أبيض'],
  ['#9ca3af', 'رمادي'],
  ['#4b5563', 'رمادي داكن'],
  ['#f5f0e6', 'كريمي'],
  ['#d6c3a5', 'بيج'],
  ['#8b5a2b', 'بني'],
  ['#5c3a1e', 'بني داكن'],
  ['#1e3a8a', 'كحلي'],
  ['#2563eb', 'أزرق'],
  ['#7dd3fc', 'أزرق فاتح'],
  ['#0f766e', 'أخضر زيتي'],
  ['#16a34a', 'أخضر'],
  ['#dc2626', 'أحمر'],
  ['#7f1d1d', 'عنابي'],
  ['#f9a8d4', 'وردي'],
  ['#db2777', 'فوشيا'],
  ['#7c3aed', 'بنفسجي'],
  ['#facc15', 'أصفر'],
  ['#f97316', 'برتقالي'],
  ['#c9a227', 'ذهبي'],
  ['#c0c0c0', 'فضي'],
];
export const colorName = (c: string) => {
  const s = swatch(c);
  return (s && PALETTE.find(([h]) => h === s)?.[1]) || (s ? s.toUpperCase() : c);
};

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
export const SHOE_SIZES = Array.from({ length: 15 }, (_, i) => String(34 + i)); // 34..48
