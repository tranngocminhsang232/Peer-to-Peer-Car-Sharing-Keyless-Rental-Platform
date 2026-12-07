function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Format a date value consistently as `dd/mm/yyyy`.
 */
export function formatDate(value?: string | Date | null, fallback = ''): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Parse `dd/mm/yyyy` (or `yyyy-mm-dd`) into ISO date `YYYY-MM-DD`, or `null` if invalid.
 */
export function parseDateInput(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  let day: number;
  let month: number;
  let year: number;

  const vnMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);

  if (vnMatch) {
    day = Number(vnMatch[1]);
    month = Number(vnMatch[2]);
    year = Number(vnMatch[3]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    return null;
  }

  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Format a date-time value consistently as `HH:mm dd/mm/yyyy`.
 */
export function formatDateTime(value?: string | Date | null, fallback = ''): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())} ${formatDate(d)}`;
}

/**
 * Format a date-time value consistently as `dd/mm/yyyy HH:mm` for date-time picker displays.
 */
export function formatDateTimeInput(
  value?: string | Date | null,
  fallback = '--/--/---- --:--',
): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return `${formatDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Parse `dd/mm/yyyy HH:mm` (or `yyyy-mm-ddTHH:mm`) into local ISO `YYYY-MM-DDTHH:mm`, or `null` if invalid.
 */
export function parseDateTimeInput(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  let day: number;
  let month: number;
  let year: number;
  let hour: number;
  let minute: number;

  const vnMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})\s+(\d{1,2}):(\d{2})$/.exec(text);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);

  if (vnMatch) {
    day = Number(vnMatch[1]);
    month = Number(vnMatch[2]);
    year = Number(vnMatch[3]);
    hour = Number(vnMatch[4]);
    minute = Number(vnMatch[5]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
    hour = Number(isoMatch[4]);
    minute = Number(isoMatch[5]);
  } else {
    return null;
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const d = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day ||
    d.getHours() !== hour ||
    d.getMinutes() !== minute
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
}
