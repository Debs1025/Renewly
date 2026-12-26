import { z } from 'zod';
import {
  currencyCodeSchema,
  isoDateTimeSchema,
  moneyAmountSchema,
  uuidSchema,
} from './common.validator.js';

// RA 10173 data minimization: reject raw unmasked phone numbers (7+ consecutive digits).
const maskedNumberSchema = z
  .string()
  .trim()
  .min(4, 'Masked number must be at least 4 characters')
  .max(32, 'Masked number is too long')
  .refine((value) => !/\d{7,}/.test(value), {
    message:
      'Store a masked phone number only (e.g. "****1234" or "+63 *** *** 1234"); full phone numbers are not permitted',
  });

export const createSimCardBodySchema = z
  .object({
    label: z.string().trim().min(1, 'Label is required').max(80),
    masked_number: maskedNumberSchema,
    carrier_rule_id: uuidSchema,
    last_regular_load_at: isoDateTimeSchema.nullable().optional(),
    regular_load_balance: moneyAmountSchema.nullable().optional(),
    currency_code: currencyCodeSchema,
    last_paid_activity_at: isoDateTimeSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    is_primary_otp: z.boolean().default(false),
  })
  .strict();

export const updateSimCardBodySchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    masked_number: maskedNumberSchema.optional(),
    carrier_rule_id: uuidSchema.optional(),
    last_regular_load_at: isoDateTimeSchema.nullable().optional(),
    regular_load_balance: moneyAmountSchema.nullable().optional(),
    currency_code: currencyCodeSchema.optional(),
    last_paid_activity_at: isoDateTimeSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    is_primary_otp: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the SIM card',
  });

export type CreateSimCardBody = z.infer<typeof createSimCardBodySchema>;
export type UpdateSimCardBody = z.infer<typeof updateSimCardBodySchema>;
