import type { Request, Response } from 'express';
import { requireAuthContext } from '../middlewares/auth.js';
import { getValidated } from '../middlewares/validate.js';
import {
  createSimCard,
  deleteSimCard,
  getSimCardById as fetchSimCardById,
  listSimCards,
  updateSimCard,
} from '../services/simCardService.js';
import type { IdParam } from '../validators/common.validator.js';
import type { CreateSimCardBody, UpdateSimCardBody } from '../validators/simCard.validator.js';

export async function getSimCards(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const simCards = await listSimCards(supabase, userId);
  res.status(200).json({ data: simCards });
}

export async function getSimCardById(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<IdParam>(res);
  const simCard = await fetchSimCardById(supabase, userId, params.id);
  res.status(200).json({ data: simCard });
}

export async function postSimCard(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { body } = getValidated<unknown, unknown, CreateSimCardBody>(res);
  const created = await createSimCard(supabase, userId, body);
  res.status(201).json({ data: created });
}

export async function patchSimCard(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params, body } = getValidated<IdParam, unknown, UpdateSimCardBody>(res);
  const updated = await updateSimCard(supabase, userId, params.id, body);
  res.status(200).json({ data: updated });
}

export async function removeSimCard(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<IdParam>(res);
  await deleteSimCard(supabase, userId, params.id);
  res.status(204).send();
}
