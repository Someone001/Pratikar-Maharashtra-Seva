export const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats an epoch millisecond timestamp as a `datetime-local` input value
 * (`YYYY-MM-DDTHH:mm`) using the device's LOCAL calendar and clock parts.
 * Never uses `toISOString()`.
 */
export function toLocalDateTimeInputValue(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Parses a `datetime-local` input value (`YYYY-MM-DDTHH:mm`) into epoch ms
 * using `new Date(year, month - 1, day, hours, minutes)` in the device's local timezone.
 */
export function parseLocalDateTimeInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const d = new Date(year, month, day, hours, minutes, 0, 0);
  const ms = d.getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Formats a timestamp (epoch ms, ISO string, or Date) in the device's local timezone,
 * showing the date, time with seconds, and timezone name.
 */
export function formatLocalDateTime(
  input: number | string | Date,
  locale?: string,
): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).format(d);
}

/**
 * Resolves epoch milliseconds from a primary numeric field or a legacy ISO string field.
 */
export function resolveEpochMs(
  epochMs: number | undefined,
  legacyIso: string | undefined,
): number | null {
  if (typeof epochMs === 'number' && Number.isFinite(epochMs)) {
    return epochMs;
  }
  if (typeof legacyIso === 'string' && legacyIso.trim()) {
    const parsed = new Date(legacyIso).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
