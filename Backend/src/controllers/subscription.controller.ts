import type { Request, Response } from 'express';
import { requireAuthContext } from '../middlewares/auth.js';
import { getValidated } from '../middlewares/validate.js';
import {
  cancelSubscription,
  createSubscription,
  deleteSubscription,
  getSubscriptionById,
  listSubscriptions,
  markSubscriptionPaid,
  updateSubscription,
} from '../services/subscriptionService.js';
import type { IdParam } from '../validators/common.validator.js';
import type {
  CancelSubscriptionBody,
  CreateSubscriptionBody,
  ListSubscriptionsQuery,
  MarkPaidBody,
  UpdateSubscriptionBody,
} from '../validators/subscription.validator.js';

export async function getSubscriptions(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { query } = getValidated<unknown, ListSubscriptionsQuery>(res);
  const items = await listSubscriptions(supabase, userId, query);
  res.status(200).json({ data: items });
}

export async function getSubscription(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<IdParam>(res);
  const item = await getSubscriptionById(supabase, userId, params.id);
  res.status(200).json({ data: item });
}

export async function postSubscription(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { body } = getValidated<unknown, unknown, CreateSubscriptionBody>(res);
  const created = await createSubscription(supabase, userId, body);
  res.status(201).json({ data: created });
}

export async function patchSubscription(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params, body } = getValidated<IdParam, unknown, UpdateSubscriptionBody>(res);
  const updated = await updateSubscription(supabase, userId, params.id, body);
  res.status(200).json({ data: updated });
}

export async function removeSubscription(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<IdParam>(res);
  await deleteSubscription(supabase, userId, params.id);
  res.status(204).send();
}

export async function postMarkSubscriptionPaid(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params, body } = getValidated<IdParam, unknown, MarkPaidBody>(res);
  const updated = await markSubscriptionPaid(supabase, userId, params.id, body);
  res.status(200).json({ data: updated });
}

export async function postCancelSubscription(req: Request, res: Response): Promise<void> {
  const { supabase } = requireAuthContext(req);
  const { params, body } = getValidated<IdParam, unknown, CancelSubscriptionBody>(res);
  const updated = await cancelSubscription(supabase, params.id, body);
  res.status(200).json({ data: updated });
}
