import { z } from 'zod';
import { currencyCodeSchema } from './common.validator.js';

export const paymentSourceTypeSchema = z.enum([
  'card',
  'e_wallet',
  'store_balance',
  'airtime_load',
  'bank',
  'cash',
]);

// Strictly optional last 4 digits only (non-custodial / RA 10173 data minimization).
const lastFourSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'last_four must be exactly 4 digits')
  .nullable();

export const createPaymentSourceBodySchema = z
  .object({
    label: z.string().trim().min(1, 'Label is required').max(80),
    source_type: paymentSourceTypeSchema,
    currency_code: currencyCodeSchema,
    last_four: lastFourSchema.optional(),
  })
  .strict();

export const updatePaymentSourceBodySchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    source_type: paymentSourceTypeSchema.optional(),
    currency_code: currencyCodeSchema.optional(),
    last_four: lastFourSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the payment source',
  });

export type PaymentSourceType = z.infer<typeof paymentSourceTypeSchema>;
export type CreatePaymentSourceBody = z.infer<typeof createPaymentSourceBodySchema>;
export type UpdatePaymentSourceBody = z.infer<typeof updatePaymentSourceBodySchema>;
