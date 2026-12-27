/**
 * Pure calendar-date and date-parsing utilities for XTrack.
 *
 * Calendar dates are always represented as strict ISO `YYYY-MM-DD` strings and
 * manipulated in pure UTC calendar space so date-only values (purchase dates,
 * warranty expiries, billing anchors) never drift across timezones.
 *
 * Documented month-end policy ("clamp"):
 * When adding calendar months/years shifts an anchor on day 29–31 into a month
 * with fewer days, the resulting date clamps to the last valid calendar day of
 * that month (e.g. 2026-01-31 + 1 month -> 2026-02-28;
 * 2024-01-31 + 1 month -> 2024-02-29; 2024-02-29 + 12 months -> 2025-02-28).
 */

export const MONTH_END_POLICY =
  "Month-end clamping: if an anchor falls on day 29–31 and the target month has fewer days, the date clamps to the last valid day of that month (e.g. 31 Jan + 1 month → 28 Feb, or 29 Feb in leap years)." as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

export function parseIsoDateParts(value: string): DateParts | null {
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

export function formatIsoDateParts(parts: DateParts): string {
  const y = String(parts.year).padStart(4, "0");
  const m = String(parts.month).padStart(2, "0");
  const d = String(parts.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value: string | null | undefined): boolean {
  if (!value || typeof value !== "string") return false;
  return parseIsoDateParts(value) !== null;
}

export function compareIsoDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function differenceInCalendarDays(fromIso: string, toIso: string): number {
  const fromParts = parseIsoDateParts(fromIso);
  const toParts = parseIsoDateParts(toIso);
  if (!fromParts || !toParts) {
    throw new RangeError(`Invalid ISO date passed to differenceInCalendarDays: ${fromIso} / ${toIso}`);
  }
  const fromUtc = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day);
  const toUtc = Date.UTC(toParts.year, toParts.month - 1, toParts.day);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function addDays(isoDate: string, days: number): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) {
    throw new RangeError(`Invalid ISO date: ${isoDate}`);
  }
  if (!Number.isInteger(days)) {
    throw new RangeError(`Days must be an integer: ${days}`);
  }
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return formatIsoDateParts({
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  });
}

/**
 * Adds an integer number of calendar months using month-end clamping.
 * Never multiplies months by a fixed number of days.
 */
export function addCalendarMonths(isoDate: string, months: number): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) {
    throw new RangeError(`Invalid ISO date: ${isoDate}`);
  }
  if (!Number.isInteger(months)) {
    throw new RangeError(`Months must be an integer: ${months}`);
  }
  const zeroBasedMonth = parts.month - 1 + months;
  const targetYear = parts.year + Math.floor(zeroBasedMonth / 12);
  const targetMonthIndex = ((zeroBasedMonth % 12) + 12) % 12;
  const targetMonth = targetMonthIndex + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(parts.day, maxDay);
  return formatIsoDateParts({
    year: targetYear,
    month: targetMonth,
    day: targetDay,
  });
}

export function addCalendarYears(isoDate: string, years: number): string {
  if (!Number.isInteger(years)) {
    throw new RangeError(`Years must be an integer: ${years}`);
  }
  return addCalendarMonths(isoDate, years * 12);
}

export type DateParseStatus = "parsed" | "ambiguous" | "invalid" | "empty";

export interface ParsedDateResult {
  status: DateParseStatus;
  rawValue: string;
  normalisedDate: string | null;
  reason: string | null;
  candidateDates: string[];
}

function buildIfValid(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return formatIsoDateParts({ year, month, day });
}

/**
 * Parses raw date strings while refusing to guess ambiguous numeric dates
 * such as `03/04/2026`. Always preserves `rawValue`.
 */
export function parseDateInput(raw: string | null | undefined): ParsedDateResult {
  const rawValue = (raw ?? "").trim();
  if (!rawValue) {
    return {
      status: "empty",
      rawValue: "",
      normalisedDate: null,
      reason: null,
      candidateDates: [],
    };
  }

  // 1. Strict ISO YYYY-MM-DD (unambiguous).
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(rawValue);
  if (isoMatch) {
    const valid = buildIfValid(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
    if (!valid) {
      return {
        status: "invalid",
        rawValue,
        normalisedDate: null,
        reason: `"${rawValue}" is not a valid calendar date.`,
        candidateDates: [],
      };
    }
    return {
      status: "parsed",
      rawValue,
      normalisedDate: valid,
      reason: null,
      candidateDates: [valid],
    };
  }

  // 2. Named month: "12 Jan 2026" or "12-January-2026".
  const dmyNameMatch = /^(\d{1,2})[\s,.-]+([A-Za-z]+)[\s,.-]+(\d{4})$/.exec(rawValue);
  if (dmyNameMatch) {
    const month = MONTH_NAME_MAP[dmyNameMatch[2].toLowerCase()];
    if (month) {
      const valid = buildIfValid(
        Number(dmyNameMatch[3]),
        month,
        Number(dmyNameMatch[1]),
      );
      if (valid) {
        return {
          status: "parsed",
          rawValue,
          normalisedDate: valid,
          reason: null,
          candidateDates: [valid],
        };
      }
      return {
        status: "invalid",
        rawValue,
        normalisedDate: null,
        reason: `"${rawValue}" is not a valid calendar date.`,
        candidateDates: [],
      };
    }
  }

  // 3. Named month: "January 12, 2026" or "Jan 12 2026".
  const mdyNameMatch = /^([A-Za-z]+)[\s,.-]+(\d{1,2})[\s,.-]+(\d{4})$/.exec(rawValue);
  if (mdyNameMatch) {
    const month = MONTH_NAME_MAP[mdyNameMatch[1].toLowerCase()];
    if (month) {
      const valid = buildIfValid(
        Number(mdyNameMatch[3]),
        month,
        Number(mdyNameMatch[2]),
      );
      if (valid) {
        return {
          status: "parsed",
          rawValue,
          normalisedDate: valid,
          reason: null,
          candidateDates: [valid],
        };
      }
      return {
        status: "invalid",
        rawValue,
        normalisedDate: null,
        reason: `"${rawValue}" is not a valid calendar date.`,
        candidateDates: [],
      };
    }
  }

  // 4. Numeric slash/dash/dot dates: A/B/YYYY.
  const numericMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(rawValue);
  if (numericMatch) {
    const a = Number(numericMatch[1]);
    const b = Number(numericMatch[2]);
    const year = Number(numericMatch[3]);

    const asDmy = buildIfValid(year, b, a); // DD/MM/YYYY
    const asMdy = buildIfValid(year, a, b); // MM/DD/YYYY

    if (asDmy && asMdy && asDmy !== asMdy) {
      return {
        status: "ambiguous",
        rawValue,
        normalisedDate: null,
        reason: `Date "${rawValue}" is ambiguous between DD/MM/YYYY (${asDmy}) and MM/DD/YYYY (${asMdy}). Please confirm the intended date.`,
        candidateDates: [asDmy, asMdy],
      };
    }

    if (asDmy && (!asMdy || asDmy === asMdy)) {
      return {
        status: "parsed",
        rawValue,
        normalisedDate: asDmy,
        reason: null,
        candidateDates: [asDmy],
      };
    }

    if (asMdy) {
      return {
        status: "parsed",
        rawValue,
        normalisedDate: asMdy,
        reason: null,
        candidateDates: [asMdy],
      };
    }

    return {
      status: "invalid",
      rawValue,
      normalisedDate: null,
      reason: `"${rawValue}" is not a valid calendar date.`,
      candidateDates: [],
    };
  }

  return {
    status: "invalid",
    rawValue,
    normalisedDate: null,
    reason: `Could not parse "${rawValue}" as an unambiguous calendar date. Use YYYY-MM-DD.`,
    candidateDates: [],
  };
}

/**
 * Validates an IANA timezone name, falling back to "UTC" when invalid.
 */
export function normalizeTimezone(timezone: string | null | undefined): string {
  const candidate = (timezone ?? "").trim();
  if (!candidate) return "UTC";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "UTC";
  }
}

/**
 * Converts an instant (default: now) to a local calendar date `YYYY-MM-DD`
 * inside the user's configured profile timezone.
 */
export function getLocalIsoDateInTimezone(
  timezone: string | null | undefined,
  now: Date = new Date(),
): string {
  const tz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Formats either a date-only ISO string (`YYYY-MM-DD`, never timezone-shifted)
 * or a full timestamp (`TIMESTAMPTZ`, rendered in the user's profile timezone).
 */
export function formatDateForDisplay(
  value: string | null | undefined,
  timezone: string | null | undefined,
  fallback = "Not confirmed",
): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  const dateOnly = parseIsoDateParts(trimmed);
  if (dateOnly) {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(dateOnly.year, dateOnly.month - 1, dateOnly.day)));
  }
  const instant = new Date(trimmed);
  if (Number.isNaN(instant.getTime())) return fallback;
  const tz = normalizeTimezone(timezone);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: tz,
  }).format(instant);
}

/**
 * Formats a timestamp instant with local date & time in the user's timezone.
 */
export function formatTimestampInTimezone(
  value: string | null | undefined,
  timezone: string | null | undefined,
  fallback = "—",
): string {
  if (!value) return fallback;
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return fallback;
  const tz = normalizeTimezone(timezone);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  }).format(instant);
}

/**
 * Converts a date-only ISO string into a canonical UTC midnight ISO timestamp
 * for storing in `TIMESTAMPTZ` columns (e.g. `deadlines.due_at`).
 */
export function isoDateToUtcTimestamp(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) {
    throw new RangeError(`Invalid ISO date: ${isoDate}`);
  }
  return `${isoDate}T00:00:00.000Z`;
}
