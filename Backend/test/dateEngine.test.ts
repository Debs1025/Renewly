import { describe, expect, it } from 'vitest';
import {
  advanceDueDate,
  calendarDaysUntil,
  getNextPaydayCutoff,
  getZonedDateParts,
} from '../src/services/dateEngine.js';

describe('dateEngine.advanceDueDate', () => {
  it('preserves Jan 31 anchor across Feb 28 -> Mar 31 in a non-leap year', () => {
    const jan31 = new Date('2026-01-31T02:00:00Z'); // 2026-01-31 10:00 Asia/Manila

    const febResult = advanceDueDate({
      currentDueAt: jan31,
      unit: 'month',
      interval: 1,
      anchorDay: null,
      timeZone: 'Asia/Manila',
    });

    expect(febResult.anchorDay).toBe(31);
    const febParts = getZonedDateParts(febResult.nextDueAt, 'Asia/Manila');
    expect(febParts).toMatchObject({ year: 2026, month: 2, day: 28, hour: 10, minute: 0 });

    const marResult = advanceDueDate({
      currentDueAt: febResult.nextDueAt,
      unit: 'month',
      interval: 1,
      anchorDay: febResult.anchorDay,
      timeZone: 'Asia/Manila',
    });

    expect(marResult.anchorDay).toBe(31);
    const marParts = getZonedDateParts(marResult.nextDueAt, 'Asia/Manila');
    expect(marParts).toMatchObject({ year: 2026, month: 3, day: 31, hour: 10, minute: 0 });
  });

  it('lands on Feb 29 in a leap year when advancing Jan 31 + 1 month', () => {
    const jan31Leap = new Date('2028-01-31T04:30:00Z');
    const febResult = advanceDueDate({
      currentDueAt: jan31Leap,
      unit: 'month',
      interval: 1,
      anchorDay: 31,
      timeZone: 'UTC',
    });

    expect(febResult.anchorDay).toBe(31);
    expect(febResult.nextDueAt.toISOString()).toBe('2028-02-29T04:30:00.000Z');
  });

  it('handles yearly Feb 29 anchor preservation across 2028 -> 2029 -> 2032', () => {
    const leapStart = new Date('2028-02-29T08:00:00Z');

    const y2029 = advanceDueDate({
      currentDueAt: leapStart,
      unit: 'year',
      interval: 1,
      anchorDay: null,
      timeZone: 'UTC',
    });

    expect(y2029.anchorDay).toBe(29);
    expect(y2029.nextDueAt.toISOString()).toBe('2029-02-28T08:00:00.000Z');

    const y2032 = advanceDueDate({
      currentDueAt: y2029.nextDueAt,
      unit: 'year',
      interval: 3,
      anchorDay: y2029.anchorDay,
      timeZone: 'UTC',
    });

    expect(y2032.anchorDay).toBe(29);
    expect(y2032.nextDueAt.toISOString()).toBe('2032-02-29T08:00:00.000Z');
  });

  it('advances exact-duration prepaid cycles (+N hours, +3 days, +7 days) without calendar anchor', () => {
    const base = new Date('2026-05-10T12:00:00Z');

    const plus6Hours = advanceDueDate({ currentDueAt: base, unit: 'hour', interval: 6 });
    expect(plus6Hours.anchorDay).toBeNull();
    expect(plus6Hours.nextDueAt.toISOString()).toBe('2026-05-10T18:00:00.000Z');

    const plus3Days = advanceDueDate({ currentDueAt: base, unit: 'day', interval: 3 });
    expect(plus3Days.anchorDay).toBeNull();
    expect(plus3Days.nextDueAt.toISOString()).toBe('2026-05-13T12:00:00.000Z');

    const plus7Days = advanceDueDate({ currentDueAt: base, unit: 'week', interval: 1 });
    expect(plus7Days.anchorDay).toBeNull();
    expect(plus7Days.nextDueAt.toISOString()).toBe('2026-05-17T12:00:00.000Z');
  });
});

describe('dateEngine.calendarDaysUntil', () => {
  it('evaluates midnight boundaries in user local timezone (UTC+8 vs UTC)', () => {
    // 2026-06-01T17:00:00Z is already 2026-06-02 01:00 in Asia/Manila (UTC+8)
    const now = new Date('2026-06-01T17:00:00Z');
    // 2026-06-02T10:00:00Z is 2026-06-02 18:00 in Asia/Manila (same local calendar day)
    const target = new Date('2026-06-02T10:00:00Z');

    expect(calendarDaysUntil(target, now, 'Asia/Manila')).toBe(0);
    expect(calendarDaysUntil(target, now, 'UTC')).toBe(1);
  });
});

describe('dateEngine.getNextPaydayCutoff', () => {
  it('clamps semi_monthly [15, 30] to Feb 28 in non-leap years and Feb 29 in leap years', () => {
    const feb16NonLeap = new Date('2026-02-16T02:00:00Z');
    const cutoff2026 = getNextPaydayCutoff(
      { type: 'semi_monthly', days: [15, 30] },
      feb16NonLeap,
      'Asia/Manila',
    );
    expect(getZonedDateParts(cutoff2026, 'Asia/Manila')).toMatchObject({
      year: 2026,
      month: 2,
      day: 28,
      hour: 0,
      minute: 0,
    });

    const feb16Leap = new Date('2028-02-16T02:00:00Z');
    const cutoff2028 = getNextPaydayCutoff(
      { type: 'semi_monthly', days: [15, 30] },
      feb16Leap,
      'Asia/Manila',
    );
    expect(getZonedDateParts(cutoff2028, 'Asia/Manila')).toMatchObject({
      year: 2028,
      month: 2,
      day: 29,
      hour: 0,
      minute: 0,
    });
  });

  it('rolls semi_monthly over to next month when past the last payday of the month', () => {
    const feb28 = new Date('2026-02-28T04:00:00Z');
    const cutoff = getNextPaydayCutoff(
      { type: 'semi_monthly', days: [15, 30] },
      feb28,
      'Asia/Manila',
    );
    expect(getZonedDateParts(cutoff, 'Asia/Manila')).toMatchObject({
      year: 2026,
      month: 3,
      day: 15,
      hour: 0,
      minute: 0,
    });
  });

  it('computes weekly and every_n_days payday cutoffs accurately', () => {
    // 2026-06-01 is Monday (day_of_week = 1); next Friday (5) is 2026-06-05
    const monday = new Date('2026-06-01T04:00:00Z');
    const weeklyCutoff = getNextPaydayCutoff({ type: 'weekly', day_of_week: 5 }, monday, 'UTC');
    expect(weeklyCutoff.toISOString()).toBe('2026-06-05T00:00:00.000Z');

    const every14Cutoff = getNextPaydayCutoff(
      { type: 'every_n_days', interval_days: 14, anchor_date: '2026-05-25' },
      monday,
      'UTC',
    );
    expect(every14Cutoff.toISOString()).toBe('2026-06-08T00:00:00.000Z');
  });
});
