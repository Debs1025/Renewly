import type { Request, Response } from 'express';
import { requireAuthContext } from '../middlewares/auth.js';
import { getValidated } from '../middlewares/validate.js';
import { requireProfileById, updateUserProfile } from '../services/profileService.js';
import type { UpdateProfileBody } from '../validators/profile.validator.js';

export async function getProfile(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const profile = await requireProfileById(supabase, userId);
  res.status(200).json({ data: profile });
}

export async function putProfile(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { body } = getValidated<unknown, unknown, UpdateProfileBody>(res);
  const updated = await updateUserProfile(supabase, userId, body);
  res.status(200).json({ data: updated });
}
