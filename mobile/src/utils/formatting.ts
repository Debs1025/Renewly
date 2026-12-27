import type {
  BillingCycleConfig,
  CurrencyConfig,
  CycleUnit,
  PaydaySchedule,
} from '../types/api';

export const REMINDER_OFFSET_PRESETS: ReadonlyArray<{ minutes: number; label: string }> = [
  { minutes: 10_080, label: '7d before' },
  { minutes: 4_320, label: '3d before' },
  { minutes: 1_440, label: '1d before' },
  { minutes: 360, label: '6h before' },
  { minutes: 60, label: '1h before' },
];

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function buildCurrencyMap(
  currencies: ReadonlyArray<CurrencyConfig> | undefined,
): Map<string, CurrencyConfig> {
  return new Map((currencies ?? []).map((currency) => [currency.code.toUpperCase(), currency]));
}

/**
 * Formats monetary amounts dynamically from server bootstrap currency config.
 * Respects zero-decimal currencies (e.g. JPY) and never renders NaN.
 */
export function formatMoney(
  amount: number | null | undefined,
  currencyCode: string | null | undefined,
  currencyMap: ReadonlyMap<string, CurrencyConfig>,
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }

  const normalizedCode = currencyCode?.trim().toUpperCase() ?? '';
  const currency = normalizedCode ? currencyMap.get(normalizedCode) : undefined;
  const decimals = currency ? Math.max(0, Math.min(4, currency.decimal_places)) : 2;

  const formattedNumber = amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  if (currency?.symbol) {
    return `${currency.symbol}${formattedNumber}`;
  }
  if (normalizedCode) {
    return `${normalizedCode} ${formattedNumber}`;
  }
  return formattedNumber;
}

export function formatMoneyOrMasked(
  amount: number | null | undefined,
  currencyCode: string | null | undefined,
  currencyMap: ReadonlyMap<string, CurrencyConfig>,
  hidden: boolean,
): string {
  if (hidden) {
    const normalizedCode = currencyCode?.trim().toUpperCase() ?? '';
    const currency = normalizedCode ? currencyMap.get(normalizedCode) : undefined;
    return `${currency?.symbol ?? ''}••••`;
  }
  return formatMoney(amount, currencyCode, currencyMap);
}

/**
 * Maps server-provided category icon_key strings to Ionicons glyphs with a safe fallback.
 */
export function resolveCategoryIconName(iconKey: string | null | undefined): string {
  switch (iconKey) {
    case 'tv':
      return 'tv-outline';
    case 'music':
      return 'musical-notes-outline';
    case 'smartphone':
      return 'phone-portrait-outline';
    case 'cloud':
      return 'cloud-outline';
    case 'cpu':
      return 'hardware-chip-outline';
    case 'gamepad':
      return 'game-controller-outline';
    case 'briefcase':
      return 'briefcase-outline';
    case 'book':
      return 'book-outline';
    case 'wifi':
      return 'wifi-outline';
    default:
      return 'pricetag-outline';
  }
}

export function formatCountdownLabel(daysRemaining: number): string {
  if (!Number.isFinite(daysRemaining)) {
    return 'Scheduled';
  }
  const rounded = Math.trunc(daysRemaining);
  if (rounded < 0) {
    return `Overdue by ${Math.abs(rounded)}d`;
  }
  if (rounded === 0) {
    return 'Due today';
  }
  if (rounded === 1) {
    return 'Due tomorrow';
  }
  return `In ${rounded}d`;
}

export function formatShortDate(iso: string | null | undefined, timezone?: string): string {
  if (!iso) {
    return 'Not set';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function formatShortDateTime(iso: string | null | undefined, timezone?: string): string {
  if (!iso) {
    return 'Not set';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function computeDaysUntil(iso: string | null | undefined): number | null {
  if (!iso) {
    return null;
  }
  const targetMs = Date.parse(iso);
  if (Number.isNaN(targetMs)) {
    return null;
  }
  const diffMs = targetMs - Date.now();
  return Math.ceil(diffMs / 86_400_000);
}

export function formatCycleSummary(
  billingCycleCode: string | null,
  customUnit: CycleUnit | null,
  customInterval: number | null,
  cycles: ReadonlyArray<BillingCycleConfig> | undefined,
): string {
  if (billingCycleCode) {
    const match = cycles?.find((cycle) => cycle.code === billingCycleCode);
    if (match) {
      return match.label;
    }
    return billingCycleCode.replace(/_/g, ' ');
  }
  if (customUnit && customInterval) {
    const plural = customInterval === 1 ? customUnit : `${customUnit}s`;
    return `Every ${customInterval} ${plural}`;
  }
  return 'Custom cycle';
}

export function formatPaydaySchedule(schedule: PaydaySchedule | null | undefined): string {
  if (!schedule) {
    return 'Not configured';
  }
  switch (schedule.type) {
    case 'semi_monthly':
      return `Twice monthly (Day ${schedule.days[0]} & ${schedule.days[1]})`;
    case 'monthly':
      return `Monthly (Day ${schedule.day})`;
    case 'weekly': {
      const weekday = WEEKDAY_NAMES[schedule.day_of_week] ?? 'Day ' + schedule.day_of_week;
      return `Weekly (${weekday})`;
    }
    case 'every_n_days':
      return `Every ${schedule.interval_days} days (from ${schedule.anchor_date})`;
  }
}

export function formatReminderOffset(minutes: number): string {
  if (minutes >= 1440 && minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `${days}d before`;
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours}h before`;
  }
  return minutes === 0 ? 'At deadline' : `${minutes}m before`;
}

export function getDeviceTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.length > 0 ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractLocalDateString(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractLocalTimeString(iso: string | null | undefined): string {
  if (!iso) {
    return '09:00';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '09:00';
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Converts a local YYYY-MM-DD date and optional HH:mm time into an ISO-8601
 * string with an explicit timezone offset, as required by Backend isoDateTimeSchema.
 */
export function buildIsoWithOffset(dateStr: string, timeStr = '09:00'): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!dateMatch) {
    return null;
  }

  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!timeMatch) {
    return null;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59) {
    return null;
  }

  const candidate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(candidate.getTime()) ||
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  const offsetMinutes = -candidate.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const offsetMins = String(absOffset % 60).padStart(2, '0');

  return `${dateStr.trim()}T${timeStr.trim()}:00${sign}${offsetHours}:${offsetMins}`;
}
