// Calendar dates are 'YYYY-MM-DD' strings. All arithmetic runs on UTC midnights so DST never applies.

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const toUtcMs = (iso: string) => {
  const [, y, m, d] = ISO_DATE.exec(iso)!;
  return Date.UTC(+y, +m - 1, +d);
};
const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  return fromUtcMs(toUtcMs(isoDate) + days * DAY_MS);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUtcMs(toIso) - toUtcMs(fromIso)) / DAY_MS);
}

export function isValidIsoDate(s: string): boolean {
  return ISO_DATE.test(s) && fromUtcMs(toUtcMs(s)) === s;
}

export function monthRange(year: number, month: number): { first: string; last: string } {
  return { first: fromUtcMs(Date.UTC(year, month - 1, 1)), last: fromUtcMs(Date.UTC(year, month, 0)) };
}
