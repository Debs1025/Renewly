import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { getServiceRoleClient } from '../db/client.js';
import { refreshExchangeRatesJob } from '../services/exchangeRateService.js';
import {
  createNotificationJobDeps,
  runCheckPushReceipts,
  runDispatchNotifications,
} from '../services/notificationJobService.js';

export async function postRefreshExchangeRates(_req: Request, res: Response): Promise<void> {
  const serviceSupabase = getServiceRoleClient();
  const result = await refreshExchangeRatesJob(serviceSupabase, {
    apiBaseUrl: env.EXCHANGE_RATE_API_BASE_URL,
    baseCurrency: env.EXCHANGE_RATE_BASE_CURRENCY,
  });

  res.status(200).json({ data: result });
}

export async function postDispatchNotifications(_req: Request, res: Response): Promise<void> {
  const serviceSupabase = getServiceRoleClient();
  const deps = createNotificationJobDeps(serviceSupabase, {
    apiUrl: env.EXPO_PUSH_API_URL,
    accessToken: env.EXPO_ACCESS_TOKEN,
  });

  const result = await runDispatchNotifications(deps, {
    windowMinutes: env.NOTIFICATION_WINDOW_MINUTES,
  });

  res.status(200).json({ data: result });
}

export async function postCheckPushReceipts(_req: Request, res: Response): Promise<void> {
  const serviceSupabase = getServiceRoleClient();
  const deps = createNotificationJobDeps(serviceSupabase, {
    apiUrl: env.EXPO_PUSH_API_URL,
    accessToken: env.EXPO_ACCESS_TOKEN,
  });

  const result = await runCheckPushReceipts(deps);
  res.status(200).json({ data: result });
}
