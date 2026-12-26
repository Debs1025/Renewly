import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapVoidQuery } from '../db/query.js';
import type { ExchangeRateRow, UpsertExchangeRateInput } from '../models/exchangeRate.model.js';
import { getActiveCurrencies } from './configService.js';

const MS_PER_HOUR = 3_600_000;
const PROVIDER_NAME = 'frankfurter_v2';

export interface ParsedRateEntry {
  base_code: string;
  quote_code: string;
  rate: number;
  observed_date: string;
}

export interface RateLike {
  base_code: string;
  quote_code: string;
  rate: number;
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isCurrencyCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value.toUpperCase());
}

/**
 * Parses Frankfurter API v2 array payloads:
 *   [{ date: '2026-05-01', base: 'EUR', quote: 'USD', rate: 1.08 }, ...]
 * as well as fallback classic object payloads:
 *   { base: 'EUR', date: '2026-05-01', rates: { USD: 1.08, PHP: 61.5 } }
 */
export function parseFrankfurterResponse(payload: unknown): ParsedRateEntry[] {
  if (Array.isArray(payload)) {
    const entries: ParsedRateEntry[] = [];
    for (const item of payload) {
      if (typeof item !== 'object' || item === null) {
        continue;
      }
      const record = item as Record<string, unknown>;
      const base = record['base'];
      const quote = record['quote'];
      const rate = Number(record['rate']);
      const date = record['date'];

      if (
        !isCurrencyCode(base) ||
        !isCurrencyCode(quote) ||
        !isIsoDateString(date) ||
        !Number.isFinite(rate) ||
        rate <= 0
      ) {
        continue;
      }

      const baseCode = base.toUpperCase();
      const quoteCode = quote.toUpperCase();
      if (baseCode === quoteCode) {
        continue;
      }

      entries.push({
        base_code: baseCode,
        quote_code: quoteCode,
        rate,
        observed_date: date,
      });
    }
    return entries;
  }

  if (typeof payload === 'object' && payload !== null) {
    const record = payload as Record<string, unknown>;
    const base = record['base'];
    const date = record['date'];
    const rates = record['rates'];

    if (!isCurrencyCode(base) || !isIsoDateString(date) || typeof rates !== 'object' || !rates) {
      return [];
    }

    const baseCode = base.toUpperCase();
    const entries: ParsedRateEntry[] = [];

    for (const [quoteRaw, rateRaw] of Object.entries(rates as Record<string, unknown>)) {
      const rate = Number(rateRaw);
      if (!isCurrencyCode(quoteRaw) || !Number.isFinite(rate) || rate <= 0) {
        continue;
      }
      const quoteCode = quoteRaw.toUpperCase();
      if (baseCode === quoteCode) {
        continue;
      }
      entries.push({
        base_code: baseCode,
        quote_code: quoteCode,
        rate,
        observed_date: date,
      });
    }

    return entries;
  }

  return [];
}

function findDirectOrInverseFactor(fromCode: string, toCode: string, rates: RateLike[]): number | null {
  for (const row of rates) {
    if (row.rate <= 0 || !Number.isFinite(row.rate)) {
      continue;
    }
    if (row.base_code === fromCode && row.quote_code === toCode) {
      return row.rate;
    }
    if (row.base_code === toCode && row.quote_code === fromCode) {
      return 1 / row.rate;
    }
  }
  return null;
}

/**
 * Converts an amount using direct, inverse, or single-pivot currency rate lookup.
 * Returns null if no conversion path exists in the cached snapshot.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: RateLike[],
): number | null {
  const fromCode = fromCurrency.toUpperCase();
  const toCode = toCurrency.toUpperCase();

  if (fromCode === toCode) {
    return amount;
  }

  const directFactor = findDirectOrInverseFactor(fromCode, toCode, rates);
  if (directFactor !== null) {
    return amount * directFactor;
  }

  const candidates = new Set<string>();
  for (const row of rates) {
    if (row.base_code === fromCode) {
      candidates.add(row.quote_code);
    } else if (row.quote_code === fromCode) {
      candidates.add(row.base_code);
    }
  }

  for (const pivot of candidates) {
    const toPivot = findDirectOrInverseFactor(fromCode, pivot, rates);
    const pivotToTarget = findDirectOrInverseFactor(pivot, toCode, rates);
    if (toPivot !== null && pivotToTarget !== null) {
      return amount * toPivot * pivotToTarget;
    }
  }

  return null;
}

export function isRateSnapshotStale(
  rates: Pick<ExchangeRateRow, 'observed_date' | 'fetched_at'>[],
  staleHours: number,
  now: Date = new Date(),
): { observedDate: string | null; isStale: boolean } {
  if (rates.length === 0) {
    return { observedDate: null, isStale: true };
  }

  let latestObservedDate = rates[0]!.observed_date;
  let latestFetchedMs = Date.parse(rates[0]!.fetched_at);

  for (const row of rates) {
    if (row.observed_date > latestObservedDate) {
      latestObservedDate = row.observed_date;
    }
    const fetchedMs = Date.parse(row.fetched_at);
    if (
      Number.isFinite(fetchedMs) &&
      (!Number.isFinite(latestFetchedMs) || fetchedMs > latestFetchedMs)
    ) {
      latestFetchedMs = fetchedMs;
    }
  }

  if (!Number.isFinite(latestFetchedMs)) {
    return { observedDate: latestObservedDate, isStale: true };
  }

  const ageHours = (now.getTime() - latestFetchedMs) / MS_PER_HOUR;
  return {
    observedDate: latestObservedDate,
    isStale: ageHours > staleHours,
  };
}

export async function getLatestExchangeRates(supabase: SupabaseClient): Promise<ExchangeRateRow[]> {
  const latestRow = (await unwrapNullableQuery(
    supabase
      .from('exchange_rates')
      .select('observed_date')
      .order('observed_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
  )) as { observed_date: string } | null;

  if (!latestRow) {
    return [];
  }

  const rows = (await unwrapListQuery(
    supabase
      .from('exchange_rates')
      .select('base_code, quote_code, rate, observed_date, provider, fetched_at')
      .eq('observed_date', latestRow.observed_date)
      .order('quote_code', { ascending: true }),
  )) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    base_code: String(row['base_code']),
    quote_code: String(row['quote_code']),
    rate: Number(row['rate']),
    observed_date: String(row['observed_date']),
    provider: String(row['provider']),
    fetched_at: String(row['fetched_at']),
  }));
}

export async function upsertExchangeRates(
  serviceSupabase: SupabaseClient,
  rows: UpsertExchangeRateInput[],
): Promise<number> {
  if (rows.length === 0) {
    return 0;
  }

  await unwrapVoidQuery(
    serviceSupabase.from('exchange_rates').upsert(rows, {
      onConflict: 'base_code,quote_code,observed_date',
    }),
  );
  return rows.length;
}

export interface RefreshExchangeRatesOptions {
  apiBaseUrl: string;
  baseCurrency: string;
  fetchImpl?: typeof fetch;
}

export interface RefreshExchangeRatesResult {
  provider: string;
  base_currency: string;
  observed_date: string | null;
  upserted_count: number;
}

export async function refreshExchangeRatesJob(
  serviceSupabase: SupabaseClient,
  options: RefreshExchangeRatesOptions,
): Promise<RefreshExchangeRatesResult> {
  const fetchFn = options.fetchImpl ?? fetch;
  const activeCurrencies = await getActiveCurrencies(serviceSupabase);
  const baseCurrency = options.baseCurrency.toUpperCase();
  const quotes = activeCurrencies
    .map((currency) => currency.code.toUpperCase())
    .filter((code) => code !== baseCurrency);

  if (quotes.length === 0) {
    return {
      provider: PROVIDER_NAME,
      base_currency: baseCurrency,
      observed_date: null,
      upserted_count: 0,
    };
  }

  const trimmedBaseUrl = options.apiBaseUrl.replace(/\/+$/, '');
  const url = `${trimmedBaseUrl}/rates?base=${encodeURIComponent(baseCurrency)}&quotes=${encodeURIComponent(quotes.join(','))}`;

  const response = await fetchFn(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Exchange rate provider returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const parsed = parseFrankfurterResponse(payload);

  const fetchedAt = new Date().toISOString();
  const rows: UpsertExchangeRateInput[] = parsed.map((entry) => ({
    ...entry,
    provider: PROVIDER_NAME,
    fetched_at: fetchedAt,
  }));

  const upsertedCount = await upsertExchangeRates(serviceSupabase, rows);

  return {
    provider: PROVIDER_NAME,
    base_currency: baseCurrency,
    observed_date: rows[0]?.observed_date ?? null,
    upserted_count: upsertedCount,
  };
}
