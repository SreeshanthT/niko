import type { Day, Month } from './types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = (): Day => toDay(new Date());
export const monthOf = (day: Day): Month => day.slice(0, 7);
/** Noon avoids daylight-saving edges when stepping by days. */
export const fromDay = (day: Day): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (day: Day, n: number): Day => {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const addMonths = (month: Month, n: number): Month => {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
};
export const monthsBetween = (from: Month, to: Month): number => {
  const [a, b] = [from, to].map((x) => x.split('-').map(Number));
  return (b[0] - a[0]) * 12 + (b[1] - a[1]);
};
export const daysInMonth = (month: Month): number => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
export const isDay = (text: unknown): text is Day =>
  typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && toDay(fromDay(text)) === text;

export function monthName(month: Month, now: Day = today()): string {
  const [y, m] = month.split('-').map(Number);
  return MONTHS[m - 1] + (String(y) === now.slice(0, 4) ? '' : ` ${y}`);
}
export function shortDay(day: Day, now: Day = today()): string {
  const d = fromDay(day);
  const year = day.slice(0, 4) === now.slice(0, 4) ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}${year}`;
}
export function dayLabel(day: Day, now: Day = today()): string {
  if (day === now) return 'Today';
  if (day === addDays(now, -1)) return 'Yesterday';
  return `${WEEKDAYS[fromDay(day).getDay()]}, ${shortDay(day, now)}`;
}
