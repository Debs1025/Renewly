import { z } from 'zod';

const EXPO_PUSH_TOKEN_PATTERN = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]+\]$/;

export const deviceInstallIdSchema = z
  .string()
  .trim()
  .min(4, 'device_install_id must be at least 4 characters')
  .max(128, 'device_install_id is too long')
  .regex(/^[A-Za-z0-9._:-]+$/, 'device_install_id contains invalid characters');

export const expoPushTokenSchema = z
  .string()
  .trim()
  .regex(EXPO_PUSH_TOKEN_PATTERN, 'Must be a valid Expo push token');

export const deviceInstallIdParamSchema = z.object({
  deviceInstallId: deviceInstallIdSchema,
});

export const registerDeviceBodySchema = z
  .object({
    device_install_id: deviceInstallIdSchema,
    expo_push_token: expoPushTokenSchema,
    platform: z.enum(['ios', 'android']),
    app_version: z.string().trim().min(1).max(32).nullable().optional(),
  })
  .strict();

export const updateDeviceBodySchema = z
  .object({
    expo_push_token: expoPushTokenSchema.optional(),
    platform: z.enum(['ios', 'android']).optional(),
    app_version: z.string().trim().min(1).max(32).nullable().optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the device',
  });

export type DeviceInstallIdParam = z.infer<typeof deviceInstallIdParamSchema>;
export type RegisterDeviceBody = z.infer<typeof registerDeviceBodySchema>;
export type UpdateDeviceBody = z.infer<typeof updateDeviceBodySchema>;
