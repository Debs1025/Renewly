import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { requireAuthContext } from '../middlewares/auth.js';
import {
  getActiveCarrierRules,
  getActiveCurrencies,
  getActiveServiceDirectory,
  getBillingCycles,
  getVisibleCategories,
} from '../services/configService.js';
import { getLatestExchangeRates, isRateSnapshotStale } from '../services/exchangeRateService.js';

export async function getBootstrapConfig(req: Request, res: Response): Promise<void> {
  const { supabase } = requireAuthContext(req);

  const [currencies, billingCycles, categories, carrierRules, serviceDirectory, exchangeRates] =
    await Promise.all([
      getActiveCurrencies(supabase),
      getBillingCycles(supabase),
      getVisibleCategories(supabase),
      getActiveCarrierRules(supabase),
      getActiveServiceDirectory(supabase),
      getLatestExchangeRates(supabase),
    ]);

  const { observedDate, isStale } = isRateSnapshotStale(
    exchangeRates,
    env.EXCHANGE_RATE_STALE_HOURS,
  );

  res.status(200).json({
    data: {
      currencies,
      billing_cycles: billingCycles,
      categories,
      carrier_rules: carrierRules,
      service_directory: serviceDirectory,
      exchange_rates: {
        observed_date: observedDate,
        rate_is_stale: isStale,
        rates: exchangeRates,
      },
    },
  });
}
