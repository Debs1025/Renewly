import type { Request, Response } from 'express';
import { requireAuthContext } from '../middlewares/auth.js';
import { getValidated } from '../middlewares/validate.js';
import {
  createPaymentSource,
  deletePaymentSource,
  listPaymentSources,
  updatePaymentSource,
} from '../services/paymentSourceService.js';
import type { IdParam } from '../validators/common.validator.js';
import type {
  CreatePaymentSourceBody,
  UpdatePaymentSourceBody,
} from '../validators/paymentSource.validator.js';

export async function getPaymentSources(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const sources = await listPaymentSources(supabase, userId);
  res.status(200).json({ data: sources });
}

export async function postPaymentSource(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { body } = getValidated<unknown, unknown, CreatePaymentSourceBody>(res);
  const created = await createPaymentSource(supabase, userId, body);
  res.status(201).json({ data: created });
}

export async function patchPaymentSource(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params, body } = getValidated<IdParam, unknown, UpdatePaymentSourceBody>(res);
  const updated = await updatePaymentSource(supabase, userId, params.id, body);
  res.status(200).json({ data: updated });
}

export async function removePaymentSource(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<IdParam>(res);
  await deletePaymentSource(supabase, userId, params.id);
  res.status(204).send();
}
