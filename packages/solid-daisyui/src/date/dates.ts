/** Calendar arithmetic on local dates. No library: everything the pickers need is a few lines of `Date`. */

export interface DateRange {
  readonly start: Date | null;
  readonly end: Date | null;
}

export interface DayCell {
  readonly date: Date;
  readonly key: string;
  readonly inMonth: boolean;
}

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, days: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes(), d.getSeconds());

/** Same day in another month, clamped to its last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: Date, months: number): Date {
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last), d.getHours(), d.getMinutes(), d.getSeconds());
}

export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const isSameDay = (a: Date | null | undefined, b: Date | null | undefined): boolean => !!a && !!b && dayKey(a) === dayKey(b);

/** The six weeks shown for a month. */
export function monthGrid(month: Date, firstDayOfWeek: number): DayCell[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() - firstDayOfWeek + 7) % 7));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(start, week * 7 + day);
      return { date, key: dayKey(date), inMonth: date.getMonth() === month.getMonth() };
    }),
  );
}

/** ISO 8601 week number. */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** First day of the week in a locale (0 = Sunday), Sunday when the engine does not know. */
export function localeFirstDay(locale: string): number {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const firstDay = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    return firstDay === undefined ? 0 : firstDay % 7;
  } catch {
    return 0;
  }
}

/** Localized weekday names starting at `firstDayOfWeek`. */
export function weekdayNames(locale: string, firstDayOfWeek: number): { short: string; long: string }[] {
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + ((i + firstDayOfWeek) % 7))).map((d) => ({
    short: short.format(d),
    long: long.format(d),
  }));
}

export const monthNames = (locale: string): string[] => {
  const format = new Intl.DateTimeFormat(locale, { month: 'long' });
  return Array.from({ length: 12 }, (_, month) => format.format(new Date(2023, month, 1)));
};

// ── Time of day ─────────────────────────────────────────────────────────────

export interface TimeOfDay {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

/** `"09:30"` / `"09:30:15"` → parts; null when it is not a time. */
export function parseTime(value: string | null | undefined): TimeOfDay | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value ?? '');
  if (!match) return null;
  const [hours, minutes, seconds] = [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
  return hours < 24 && minutes < 60 && seconds < 60 ? { hours, minutes, seconds } : null;
}

export function toTimeString(time: TimeOfDay, withSeconds = false): string {
  const parts = withSeconds ? [time.hours, time.minutes, time.seconds] : [time.hours, time.minutes];
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
}
