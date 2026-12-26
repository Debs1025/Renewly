import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { requireAuthContext } from '../middlewares/auth.js';
import { buildDashboardSummary } from '../services/dashboardService.js';

export async function getDashboardSummary(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const summary = await buildDashboardSummary(supabase, userId, env.EXCHANGE_RATE_STALE_HOURS);
  res.status(200).json({ data: summary });
}
