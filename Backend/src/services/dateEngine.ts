import type { CycleUnit } from '../validators/common.validator.js';
import type { PaydaySchedule } from '../validators/profile.validator.js';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
const DAYS_PER_AVERAGE_YEAR = 365.2425;
const DAYS_PER_AVERAGE_MONTH = DAYS_PER_AVERAGE_YEAR / 12;

export interface LocalDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface AdvanceDueDateInput {
  currentDueAt: Date;
  unit: CycleUnit;
  interval: number;
  anchorDay?: number | null;
  timeZone?: string;
}

export interface AdvanceDueDateResult {
  nextDueAt: Date;
  anchorDay: number | null;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function getZonedDateParts(date: Date, timeZone: string): LocalDateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const map = new Map<string, number>();
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map.set(part.type, Number(part.value));
    }
  }

  return {
    year: map.get('year') ?? date.getUTCFullYear(),
    month: map.get('month') ?? date.getUTCMonth() + 1,
    day: map.get('day') ?? date.getUTCDate(),
    hour: (map.get('hour') ?? 0) % 24,
    minute: map.get('minute') ?? 0,
    second: map.get('second') ?? 0,
  };
}

/**
 * Converts wall-clock date/time parts in an IANA timezone to the corresponding UTC Date.
 * Runs two offset passes so DST transitions converge accurately.
 */
export function zonedPartsToUtcDate(parts: LocalDateTimeParts, timeZone: string): Date {
  const targetAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0,
  );

  let guessMs = targetAsUtcMs;
  for (let pass = 0; pass < 2; pass += 1) {
    const observed = getZonedDateParts(new Date(guessMs), timeZone);
    const observedAsUtcMs = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second,
      0,
    );
    const diffMs = targetAsUtcMs - observedAsUtcMs;
    if (diffMs === 0) {
      break;
    }
    guessMs += diffMs;
  }

  return new Date(guessMs);
}

/**
 * Advances a subscription/promo due date by one billing cycle.
 * - Exact-duration cycles (hour/day/week) advance by exact elapsed time.
 * - Calendar cycles (month/year) preserve anchor_day across shorter months
 *   (e.g. Jan 31 -> Feb 28/29 -> Mar 31; 2028-02-29 -> 2029-02-28 -> 2032-02-29).
 */
export function advanceDueDate(input: AdvanceDueDateInput): AdvanceDueDateResult {
  const { currentDueAt, unit, interval } = input;
  if (!Number.isInteger(interval) || interval <= 0) {
    throw new RangeError('Billing cycle interval must be a positive integer');
  }

  if (unit === 'hour') {
    return {
      nextDueAt: new Date(currentDueAt.getTime() + interval * MS_PER_HOUR),
      anchorDay: null,
    };
  }
  if (unit === 'day') {
    return {
      nextDueAt: new Date(currentDueAt.getTime() + interval * MS_PER_DAY),
      anchorDay: null,
    };
  }
  if (unit === 'week') {
    return {
      nextDueAt: new Date(currentDueAt.getTime() + interval * 7 * MS_PER_DAY),
      anchorDay: null,
    };
  }

  const timeZone = input.timeZone ?? 'UTC';
  const local = getZonedDateParts(currentDueAt, timeZone);
  const effectiveAnchor = input.anchorDay ?? local.day;

  let targetYear = local.year;
  let targetMonth = local.month;

  if (unit === 'month') {
    const totalMonths = local.year * 12 + (local.month - 1) + interval;
    targetYear = Math.floor(totalMonths / 12);
    targetMonth = (totalMonths % 12) + 1;
  } else {
    targetYear = local.year + interval;
  }

  const clampedDay = Math.min(effectiveAnchor, daysInMonth(targetYear, targetMonth));
  const nextDueAt = zonedPartsToUtcDate(
    {
      year: targetYear,
      month: targetMonth,
      day: clampedDay,
      hour: local.hour,
      minute: local.minute,
      second: local.second,
    },
    timeZone,
  );

  return {
    nextDueAt,
    anchorDay: effectiveAnchor,
  };
}

/**
 * Evaluates calendar day difference (0 = Due Today, 1 = Due Tomorrow, -1 = Yesterday)
 * strictly in the user's local IANA timezone rather than UTC midnight.
 */
export function calendarDaysUntil(targetAt: Date, now: Date, timeZone: string): number {
  const targetLocal = getZonedDateParts(targetAt, timeZone);
  const nowLocal = getZonedDateParts(now, timeZone);

  const targetDayUtc = Date.UTC(targetLocal.year, targetLocal.month - 1, targetLocal.day);
  const nowDayUtc = Date.UTC(nowLocal.year, nowLocal.month - 1, nowLocal.day);

  return Math.round((targetDayUtc - nowDayUtc) / MS_PER_DAY);
}

export function addDaysUtc(baseDate: Date, days: number): Date {
  return new Date(baseDate.getTime() + days * MS_PER_DAY);
}

function nextMonthYear(year: number, month: number): { year: number; month: number } {
  if (month === 12) {
    return { year: year + 1, month: 1 };
  }
  return { year, month: month + 1 };
}

function parseIsoCalendarDate(isoDate: string): { year: number; month: number; day: number } {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
  };
}

/**
 * Returns the UTC timestamp for 00:00:00 local time on the next upcoming payday
 * strictly after the current local calendar day. Items with deadline < cutoff
 * are due before the user's next payday.
 */
export function getNextPaydayCutoff(
  schedule: PaydaySchedule,
  now: Date,
  timeZone: string,
): Date {
  const today = getZonedDateParts(now, timeZone);
  const todayUtcDay = Date.UTC(today.year, today.month - 1, today.day);

  const toLocalStartOfDay = (year: number, month: number, day: number): Date =>
    zonedPartsToUtcDate({ year, month, day, hour: 0, minute: 0, second: 0 }, timeZone);

  if (schedule.type === 'semi_monthly') {
    const currentCandidates = schedule.days
      .map((d) => Math.min(d, daysInMonth(today.year, today.month)))
      .filter((day) => day > today.day)
      .sort((a, b) => a - b);

    const nextInCurrentMonth = currentCandidates[0];
    if (nextInCurrentMonth !== undefined) {
      return toLocalStartOfDay(today.year, today.month, nextInCurrentMonth);
    }

    const next = nextMonthYear(today.year, today.month);
    const firstNextDay = Math.min(
      Math.min(schedule.days[0], schedule.days[1]),
      daysInMonth(next.year, next.month),
    );
    return toLocalStartOfDay(next.year, next.month, firstNextDay);
  }

  if (schedule.type === 'monthly') {
    const clampedCurrent = Math.min(schedule.day, daysInMonth(today.year, today.month));
    if (clampedCurrent > today.day) {
      return toLocalStartOfDay(today.year, today.month, clampedCurrent);
    }
    const next = nextMonthYear(today.year, today.month);
    const clampedNext = Math.min(schedule.day, daysInMonth(next.year, next.month));
    return toLocalStartOfDay(next.year, next.month, clampedNext);
  }

  if (schedule.type === 'weekly') {
    const todayDow = new Date(todayUtcDay).getUTCDay();
    const rawDelta = (schedule.day_of_week - todayDow + 7) % 7;
    const daysAhead = rawDelta === 0 ? 7 : rawDelta;
    const nextDate = new Date(todayUtcDay + daysAhead * MS_PER_DAY);
    return toLocalStartOfDay(
      nextDate.getUTCFullYear(),
      nextDate.getUTCMonth() + 1,
      nextDate.getUTCDate(),
    );
  }

  // every_n_days
  const anchor = parseIsoCalendarDate(schedule.anchor_date);
  const anchorUtcDay = Date.UTC(anchor.year, anchor.month - 1, anchor.day);
  const diffDays = Math.floor((todayUtcDay - anchorUtcDay) / MS_PER_DAY);
  const steps = diffDays < 0 ? 0 : Math.floor(diffDays / schedule.interval_days) + 1;
  const targetUtcDay = anchorUtcDay + steps * schedule.interval_days * MS_PER_DAY;
  const targetDate = new Date(targetUtcDay);

  return toLocalStartOfDay(
    targetDate.getUTCFullYear(),
    targetDate.getUTCMonth() + 1,
    targetDate.getUTCDate(),
  );
}

export function getMonthlyMultiplier(unit: CycleUnit, interval: number): number {
  switch (unit) {
    case 'hour':
      return (24 * DAYS_PER_AVERAGE_MONTH) / interval;
    case 'day':
      return DAYS_PER_AVERAGE_MONTH / interval;
    case 'week':
      return DAYS_PER_AVERAGE_MONTH / (7 * interval);
    case 'month':
      return 1 / interval;
    case 'year':
      return 1 / (12 * interval);
  }
}

export function getYearlyMultiplier(unit: CycleUnit, interval: number): number {
  switch (unit) {
    case 'hour':
      return (24 * DAYS_PER_AVERAGE_YEAR) / interval;
    case 'day':
      return DAYS_PER_AVERAGE_YEAR / interval;
    case 'week':
      return DAYS_PER_AVERAGE_YEAR / (7 * interval);
    case 'month':
      return 12 / interval;
    case 'year':
      return 1 / interval;
  }
}
