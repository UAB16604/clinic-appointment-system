// Days are plain "2027-01-31" text everywhere, so time zones cannot move them.
const parse = (day: string) => new Date(`${day}T00:00:00Z`);
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (day: string) => formatter.format(parse(day));
};

export const longDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = format({ weekday: 'short', day: 'numeric', month: 'short' });
export const weekdayName = format({ weekday: 'short' });
export const dayOfMonth = format({ day: 'numeric', month: 'short' });

export function addDays(day: string, count: number): string {
  const date = parse(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
