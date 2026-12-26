import type { Request, Response } from 'express';
import { getServiceRoleClient } from '../db/client.js';
import { serviceUnavailable } from '../middlewares/errorHandler.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const supabase = getServiceRoleClient();
  const { error } = await supabase.from('currencies').select('code').limit(1);

  if (error) {
    throw serviceUnavailable('Database connectivity check failed', 'DB_UNAVAILABLE');
  }

  res.status(200).json({
    data: {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    },
  });
}
