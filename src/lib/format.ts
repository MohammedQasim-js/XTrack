/**
 * Display formatting helpers. All dates are treated as calendar dates in UTC
 * so the output never shifts with the browser time zone.
 */

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

const longDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const monthYearFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function toUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function formatDate(iso: string | null, fallback = "Not confirmed"): string {
  if (!iso) return fallback;
  return dateFormatter.format(toUtcDate(iso));
}

export function formatShortDate(iso: string): string {
  return shortDateFormatter.format(toUtcDate(iso));
}

export function formatLongDate(iso: string): string {
  return longDateFormatter.format(toUtcDate(iso));
}

export function formatMonthYear(iso: string): string {
  return monthYearFormatter.format(toUtcDate(iso));
}

/** Whole days from `fromIso` to `toIso`. Positive means `toIso` is later. */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(
    (toUtcDate(toIso).getTime() - toUtcDate(fromIso).getTime()) / 86_400_000,
  );
}

/** Short countdown label for a deadline, relative to a sample "today". */
export function countdownLabel(iso: string, todayIso: string): string {
  const days = daysBetween(todayIso, iso);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `In ${days} days`;
  if (days === -1) return "1 day ago";
  return `${Math.abs(days)} days ago`;
}

/** Days-only label such as "6 days left" for badges. Empty when passed. */
export function daysLeftLabel(iso: string | null, todayIso: string): string | null {
  if (!iso) return null;
  const days = daysBetween(todayIso, iso);
  if (days < 0) return null;
  if (days === 0) return "Due today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function formatCurrency(
  amount: number | null,
  currency = "USD",
  fallback = "Not confirmed",
): string {
  if (amount === null) return fallback;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function isoDate(year: number, monthIndex: number, day: number): string {
  const month = String(monthIndex + 1).padStart(2, "0");
  const date = String(day).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

/** Calendar cells for a month view with a Monday-first week. */
export function getMonthGrid(year: number, monthIndex: number) {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  // JS: 0 = Sunday. Convert so Monday = 0 ... Sunday = 6.
  const leading = (first.getUTCDay() + 6) % 7;
  const cells: Array<{
    iso: string | null;
    day: number | null;
    weekday: string | null;
  }> = [];

  for (let index = 0; index < 42; index += 1) {
    const day = index - leading + 1;
    if (day < 1 || day > daysInMonth) {
      cells.push({ iso: null, day: null, weekday: null });
      continue;
    }
    const iso = isoDate(year, monthIndex, day);
    const weekday = WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
    cells.push({ iso, day, weekday });
  }

  // Drop a fully empty sixth week so shorter months do not leave a gap.
  const trimmed = cells.slice(35).every((cell) => cell.iso === null)
    ? cells.slice(0, 35)
    : cells;

  return trimmed;
}

export const calendarWeekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const calendarMonths = MONTHS;
