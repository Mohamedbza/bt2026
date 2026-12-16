const num = new Intl.NumberFormat('en-US');
const dt = new Intl.DateTimeFormat('ar-DZ', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const d = new Intl.DateTimeFormat('ar-DZ', { day: 'numeric', month: 'short', year: 'numeric' });
const rel = new Intl.RelativeTimeFormat('ar', { numeric: 'auto' });

/** 12500 → "12,500" (DA amounts are always whole numbers) */
export const n = (v: number | null | undefined) => num.format(v ?? 0);
export const da = (v: number | null | undefined) => `${num.format(v ?? 0)} دج`;
export const pct = (bp: number) => `${(bp / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
export const dateTime = (s: string | Date | null | undefined) => (s ? dt.format(new Date(s)) : '—');
export const date = (s: string | Date | null | undefined) => (s ? d.format(new Date(s)) : '—');

export function ago(s: string | Date) {
  const sec = (new Date(s).getTime() - Date.now()) / 1000;
  const a = Math.abs(sec);
  if (a < 60) return 'الآن';
  if (a < 3600) return rel.format(Math.round(sec / 60), 'minute');
  if (a < 86400) return rel.format(Math.round(sec / 3600), 'hour');
  if (a < 86400 * 30) return rel.format(Math.round(sec / 86400), 'day');
  return date(s);
}
export const daysLeft = (s: string) => Math.ceil((new Date(s).getTime() - Date.now()) / 86_400_000);

/** 00799999001234567890 → "0079 9999 0012 3456 7890" for reading aloud / copying by eye */
export const groupRip = (s: string) => s.replace(/(\d{4})(?=\d)/g, '$1 ');
