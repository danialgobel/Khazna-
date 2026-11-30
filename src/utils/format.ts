export const JAKARTA_TZ = 'Asia/Jakarta';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: 'numeric',
  month: 'short',
});

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const jakartaYmdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: JAKARTA_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const monthNameFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  month: 'long',
  year: 'numeric',
});

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return idrFormatter.format(safe);
}

export function formatCompactRupiah(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp${(amount / 1_000_000_000).toFixed(1).replace('.0', '')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp${(amount / 1_000_000).toFixed(1).replace('.0', '')} jt`;
  }
  if (amount >= 1_000) {
    return `Rp${Math.round(amount / 1_000)} rb`;
  }
  return `Rp${Math.round(amount)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getJakartaDayKey(input: Date | string = new Date()): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return jakartaYmdFormatter.format(d);
}

export function getJakartaMonthKey(input: Date | string = new Date()): string {
  return getJakartaDayKey(input).slice(0, 7);
}

export function formatDateId(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatShortDateId(iso: string): string {
  return shortDateFormatter.format(new Date(iso));
}

export function formatTimeId(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function formatDateTimeId(iso: string): string {
  return `${dateTimeFormatter.format(new Date(iso))} WIB`;
}

export function formatMonthYearId(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, 15, 5, 0, 0));
  return monthNameFormatter.format(anchor);
}

export function shiftJakartaDayKey(dayKey: string, deltaDays: number): string {
  const anchor = new Date(`${dayKey}T12:00:00.000+07:00`);
  anchor.setUTCDate(anchor.getUTCDate() + deltaDays);
  return getJakartaDayKey(anchor);
}

export function getJakartaDayStartMs(dayKey: string): number {
  return new Date(`${dayKey}T00:00:00.000+07:00`).getTime();
}

export function getJakartaDayEndMs(dayKey: string): number {
  return new Date(`${dayKey}T23:59:59.999+07:00`).getTime();
}

export function getJakartaMonthBounds(monthKey: string): {
  startIso: string;
  endIso: string;
  daysInMonth: number;
} {
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const paddedMonth = String(month).padStart(2, '0');
  const paddedLastDay = String(daysInMonth).padStart(2, '0');
  const startIso = new Date(`${year}-${paddedMonth}-01T00:00:00.000+07:00`).toISOString();
  const endIso = new Date(`${year}-${paddedMonth}-${paddedLastDay}T23:59:59.999+07:00`).toISOString();
  return { startIso, endIso, daysInMonth };
}

export function getJakartaRolling7DayBounds(now: Date = new Date()): {
  startDayKey: string;
  endDayKey: string;
  startIso: string;
  endIso: string;
  dayKeys: string[];
} {
  const endDayKey = getJakartaDayKey(now);
  const startDayKey = shiftJakartaDayKey(endDayKey, -6);
  const dayKeys: string[] = [];
  for (let i = 0; i < 7; i++) {
    dayKeys.push(shiftJakartaDayKey(startDayKey, i));
  }
  return {
    startDayKey,
    endDayKey,
    startIso: new Date(`${startDayKey}T00:00:00.000+07:00`).toISOString(),
    endIso: now.toISOString(),
    dayKeys,
  };
}

export function toJakartaInputDateTime(iso: string): string {
  const d = new Date(iso);
  const dayKey = getJakartaDayKey(d);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return `${dayKey}T${parts}`;
}

export function fromJakartaInputDateTime(localValue: string): string {
  return new Date(`${localValue}:00.000+07:00`).toISOString();
}
