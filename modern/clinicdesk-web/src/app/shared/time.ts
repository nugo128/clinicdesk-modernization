// Date helpers on plain strings. Clinic wall-clock strings are formatted without ever passing through the
// browser's time zone (a UTC "Date" is used only as a calendar, never as an instant).
const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const hhmm = (wallClock: string) => wallClock.slice(11, 16);

export const minutesOfDay = (wallClock: string) => Number(wallClock.slice(11, 13)) * 60 + Number(wallClock.slice(14, 16));

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const longDate = (date: string) => DAY.format(new Date(`${date}T00:00:00Z`));

export const isDate = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export const initials = (name: string) =>
  name.replace(/^Dr\.\s*/, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

/** 08:00 … 17:45 every 15 minutes: the slots the front desk can book. */
export const SLOT_TIMES = Array.from({ length: 40 }, (_, i) => {
  const m = 8 * 60 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});
