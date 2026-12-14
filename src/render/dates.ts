import type { Lang } from '../spec/index.ts';
import { count, t } from './i18n.ts';

/** How dates are written: numeric is 05/2022, text is May 2022 in the language of the CV. */
export type DateStyle = 'numeric' | 'text';

/** A month as a number, so that dates can be compared and subtracted. "now" is a date like 2026-05. */
const monthIndex = (date: string, now: string, yearOnly: number) => {
  const [y = 0, m] = (date === 'present' ? now : date).split('-').map(Number);
  return y * 12 + (m === undefined ? yearOnly : m - 1);
};

const monthNames = new Map<Lang, Intl.DateTimeFormat>();
function monthName(year: number, month: number, lang: Lang): string {
  let format = monthNames.get(lang);
  if (!format) {
    format = new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    monthNames.set(lang, format);
  }
  return format.format(Date.UTC(year, month - 1, 1));
}

export function formatDate(date: string, lang: Lang, style: DateStyle = 'numeric'): string {
  if (date === 'present') return t(lang).present;
  const [y, m] = date.split('-');
  if (!m) return String(y);
  return style === 'text' ? monthName(Number(y), Number(m), lang) : `${m}/${y}`;
}
export const formatPeriod = (start: string, end: string | undefined, lang: Lang, style: DateStyle = 'numeric') =>
  end && end !== start ? `${formatDate(start, lang, style)} – ${formatDate(end, lang, style)}` : formatDate(start, lang, style);

/** Whole months from start to end. Months count from their first to their last day, years from January to January. */
export function months(start: string, end: string | undefined, now: string): number {
  if (!end) return 0;
  const last = monthIndex(end, now, 0) + (end === 'present' || end.includes('-') ? 1 : 0);
  return Math.max(0, last - monthIndex(start, now, 0));
}
export function formatMonths(n: number, lang: Lang): string {
  const y = Math.floor(n / 12),
    m = n % 12;
  return [y && count(y, t(lang).year), m && count(m, t(lang).month)].filter(Boolean).join(' ');
}
/** A date as a fraction of years, for drawing to scale. */
export const yearOf = (date: string, now: string) => monthIndex(date, now, 0) / 12;
