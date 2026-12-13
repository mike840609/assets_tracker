const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDateOnly(value: string): Date | null {
  const match = DATE_ONLY.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return formatDateOnly(date) === value ? date : null;
}

export function addCalendarDays(dateKey: string, amount: number): string {
  const date = parseDateOnly(dateKey);
  if (!date) throw new RangeError(`Invalid calendar date: ${dateKey}`);
  return formatDateOnly(new Date(date.getTime() + amount * DAY_MS));
}
