/** Dates as the API sends them (ISO strings), epoch milliseconds, or `Date`. */
export type DateInput = string | number | Date | null | undefined;

export type DateStyle = 'short' | 'medium' | 'long' | 'shortDate' | 'mediumDate' | 'longDate' | 'shortTime' | 'mediumTime';

const DATE_STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { dateStyle: 'short', timeStyle: 'short' },
  medium: { dateStyle: 'medium', timeStyle: 'medium' },
  long: { dateStyle: 'long', timeStyle: 'long' },
  shortDate: { dateStyle: 'short' },
  mediumDate: { dateStyle: 'medium' },
  longDate: { dateStyle: 'long' },
  shortTime: { timeStyle: 'short' },
  mediumTime: { timeStyle: 'medium' },
};

// Intl constructors are expensive and tables call them once per cell.
const cache = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();
function memo<T extends Intl.DateTimeFormat | Intl.NumberFormat>(key: string, create: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const made = create();
  cache.set(key, made);
  return made;
}

/** A valid `Date`, or null for empty and unparseable input. */
export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Localized date; `''` when there is none. */
export function formatDate(value: DateInput, style: DateStyle | Intl.DateTimeFormatOptions = 'mediumDate', locale = 'en-US'): string {
  const date = toDate(value);
  if (!date) return '';
  const options = typeof style === 'string' ? DATE_STYLES[style] : style;
  return memo(`d|${locale}|${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(locale, options)).format(date);
}

export function formatNumber(value: number | null | undefined, options: Intl.NumberFormatOptions = {}, locale = 'en-US'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return memo(`n|${locale}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(locale, options)).format(value);
}

export const formatCurrency = (value: number | null | undefined, currency = 'USD', locale = 'en-US'): string =>
  formatNumber(value, { style: 'currency', currency }, locale);
