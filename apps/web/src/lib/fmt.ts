import { lang, t } from './i18n';
import type { Product } from './types';

const num = () => new Intl.NumberFormat(lang() === 'fr' ? 'fr-FR' : 'en-US');
/** Western digits in both languages (what Algerian users read on receipts and bank apps). */
export const n = (v: number) => num().format(v).replace(/[  ]/g, ' ');
export const da = (v: number) => `${n(v)} ${t('common.da')}`;
export const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(lang() === 'fr' ? 'fr-FR' : 'ar-DZ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(lang() === 'fr' ? 'fr-FR' : 'ar-DZ-u-nu-latn', { day: 'numeric', month: 'short' });

const CODE = /^(p|legacy-)?\d+[a-z0-9-]*$/i;
/** Many legacy products are titled only by their code: fall back to a readable label. */
export function productTitle(p: Pick<Product, 'title' | 'description' | 'code'>) {
  if (p.title && !CODE.test(p.title.trim())) return p.title;
  const d = p.description?.trim();
  if (d && d !== '-' && !CODE.test(d) && d.length <= 80) return d;
  return t('product.fallback', { code: p.code.toUpperCase() });
}
export const productHasDescription = (p: Pick<Product, 'title' | 'description' | 'code'>) => {
  const d = p.description?.trim();
  return !!d && d !== '-' && !CODE.test(d) && d !== productTitle(p);
};

/** Category slugs -> labels, as the mobile app shows them (`books` is the app's cosmetics shelf). Unknown categories show as-is. */
const CATS: Record<string, { ar: string; fr: string }> = {
  womenswear: { ar: 'ملابس نسائية', fr: 'Mode femme' },
  manswear: { ar: 'ملابس رجالية', fr: 'Mode homme' },
  accessories: { ar: 'إكسسوارات', fr: 'Accessoires' },
  electronics: { ar: 'إلكترونيات', fr: 'Électronique' },
  electromenager: { ar: 'أجهزة كهرومنزلية', fr: 'Électroménager' },
  furniture: { ar: 'أثاث', fr: 'Mobilier' },
  sports: { ar: 'رياضة', fr: 'Sport' },
  books: { ar: 'مواد تجميل', fr: 'Cosmétiques' },
};
export const categoryLabel = (c: string) => CATS[c]?.[lang()] ?? c;

/** Colors are stored as ARGB hex ("ffffffff") by the legacy app, or as names. */
export function colorSwatch(c: string): string | null {
  const m = /^(?:#|0x)?([0-9a-f]{2})?([0-9a-f]{6})$/i.exec(c.trim());
  return m ? `#${m[2]}` : null;
}
