import { describe, expect, it } from 'vitest';
import {
  convertCurrency,
  isRateSnapshotStale,
  parseFrankfurterResponse,
} from '../src/services/exchangeRateService.js';

describe('exchangeRateService.parseFrankfurterResponse', () => {
  it('parses Frankfurter v2 array format and ignores malformed or self-currency rows', () => {
    const payload = [
      { date: '2026-12-24', base: 'EUR', quote: 'USD', rate: 1.08 },
      { date: '2026-12-24', base: 'EUR', quote: 'PHP', rate: 62.4 },
      { date: '2026-12-24', base: 'EUR', quote: 'EUR', rate: 1 },
      { date: '2026-12-24', base: 'EUR', quote: 'BAD', rate: -5 },
    ];

    expect(parseFrankfurterResponse(payload)).toEqual([
      { base_code: 'EUR', quote_code: 'USD', rate: 1.08, observed_date: '2026-12-24' },
      { base_code: 'EUR', quote_code: 'PHP', rate: 62.4, observed_date: '2026-12-24' },
    ]);
  });

  it('parses fallback object format with rates map', () => {
    const payload = {
      base: 'eur',
      date: '2026-12-24',
      rates: {
        USD: 1.08,
        JPY: 168.25,
        EUR: 1,
      },
    };

    expect(parseFrankfurterResponse(payload)).toEqual([
      { base_code: 'EUR', quote_code: 'USD', rate: 1.08, observed_date: '2026-12-24' },
      { base_code: 'EUR', quote_code: 'JPY', rate: 168.25, observed_date: '2026-12-24' },
    ]);
  });
});

describe('exchangeRateService.convertCurrency', () => {
  const snapshot = [
    { base_code: 'EUR', quote_code: 'USD', rate: 1.1 },
    { base_code: 'EUR', quote_code: 'PHP', rate: 60.5 },
  ];

  it('handles same-currency, direct, inverse, and single-pivot conversions', () => {
    expect(convertCurrency(100, 'PHP', 'PHP', snapshot)).toBe(100);
    expect(convertCurrency(10, 'EUR', 'USD', snapshot)).toBeCloseTo(11, 6);
    expect(convertCurrency(11, 'USD', 'EUR', snapshot)).toBeCloseTo(10, 6);
    // USD -> EUR -> PHP: 10 / 1.1 * 60.5 = 550
    expect(convertCurrency(10, 'USD', 'PHP', snapshot)).toBeCloseTo(550, 6);
  });

  it('returns null when no conversion path exists', () => {
    expect(convertCurrency(50, 'GBP', 'PHP', snapshot)).toBeNull();
  });
});

describe('exchangeRateService.isRateSnapshotStale', () => {
  it('detects fresh, stale, and empty snapshots accurately', () => {
    const now = new Date('2026-12-26T12:00:00Z');

    expect(isRateSnapshotStale([], 48, now)).toEqual({
      observedDate: null,
      isStale: true,
    });

    const fresh = [{ observed_date: '2026-12-25', fetched_at: '2026-12-25T16:30:00Z' }];
    expect(isRateSnapshotStale(fresh, 48, now)).toEqual({
      observedDate: '2026-12-25',
      isStale: false,
    });

    const stale = [{ observed_date: '2026-12-23', fetched_at: '2026-12-23T10:00:00Z' }];
    expect(isRateSnapshotStale(stale, 48, now)).toEqual({
      observedDate: '2026-12-23',
      isStale: true,
    });
  });
});
