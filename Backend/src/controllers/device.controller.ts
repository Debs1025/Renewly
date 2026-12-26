import type { Request, Response } from 'express';
import { requireAuthContext } from '../middlewares/auth.js';
import { getValidated } from '../middlewares/validate.js';
import { deactivateDevice, registerDevice, updateDevice } from '../services/deviceService.js';
import type {
  DeviceInstallIdParam,
  RegisterDeviceBody,
  UpdateDeviceBody,
} from '../validators/device.validator.js';

export async function postDevice(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { body } = getValidated<unknown, unknown, RegisterDeviceBody>(res);
  const device = await registerDevice(supabase, userId, body);
  res.status(201).json({ data: device });
}

export async function putDevice(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params, body } = getValidated<DeviceInstallIdParam, unknown, UpdateDeviceBody>(res);
  const updated = await updateDevice(supabase, userId, params.deviceInstallId, body);
  res.status(200).json({ data: updated });
}

export async function deleteDevice(req: Request, res: Response): Promise<void> {
  const { userId, supabase } = requireAuthContext(req);
  const { params } = getValidated<DeviceInstallIdParam>(res);
  const deactivated = await deactivateDevice(supabase, userId, params.deviceInstallId);
  res.status(200).json({ data: deactivated });
}
