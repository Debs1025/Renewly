import { z } from 'zod';
import {
  currencyCodeSchema,
  cycleUnitSchema,
  isoDateTimeSchema,
  moneyAmountSchema,
  reminderOffsetsSchema,
  uuidSchema,
} from './common.validator.js';

export const deadlineModeSchema = z.enum(['auto_renew', 'manual_expiry']);
export const subscriptionStatusSchema = z.enum([
  'active',
  'trial',
  'paused',
  'canceled',
  'expired',
]);
export const billingEventSourceSchema = z.enum(['manual', 'ocr', 'gmail', 'system']);

export const listSubscriptionsQuerySchema = z
  .object({
    status: subscriptionStatusSchema.optional(),
    deadline_mode: deadlineModeSchema.optional(),
    sim_card_id: uuidSchema.optional(),
  })
  .strict();

export const createSubscriptionBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(120),
    deadline_mode: deadlineModeSchema,
    status: subscriptionStatusSchema.default('active'),
    service_directory_id: uuidSchema.nullable().optional(),
    category_id: uuidSchema,
    payment_source_id: uuidSchema.nullable().optional(),
    sim_card_id: uuidSchema.nullable().optional(),
    amount: moneyAmountSchema,
    currency_code: currencyCodeSchema,
    billing_cycle_code: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]+$/)
      .nullable()
      .optional(),
    custom_unit: cycleUnitSchema.nullable().optional(),
    custom_interval: z.number().int().min(1).max(3650).nullable().optional(),
    anchor_day: z.number().int().min(1).max(31).nullable().optional(),
    started_at: isoDateTimeSchema.optional(),
    next_due_at: isoDateTimeSchema,
    trial_ends_at: isoDateTimeSchema.nullable().optional(),
    rollover_capable: z.boolean().default(false),
    data_allowance_gb: z.number().finite().min(0).max(100_000).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    custom_reminder_offsets_min: reminderOffsetsSchema.nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasPreset = Boolean(data.billing_cycle_code);
    const hasCustomUnit = Boolean(data.custom_unit);
    const hasCustomInterval = data.custom_interval !== null && data.custom_interval !== undefined;

    if (hasPreset && (hasCustomUnit || hasCustomInterval)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billing_cycle_code'],
        message: 'Provide either billing_cycle_code or custom_unit/custom_interval, not both',
      });
    }

    if (!hasPreset && !(hasCustomUnit && hasCustomInterval)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billing_cycle_code'],
        message: 'Provide either billing_cycle_code or both custom_unit and custom_interval',
      });
    }

    if (data.status === 'trial' && !data.trial_ends_at) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trial_ends_at'],
        message: 'trial_ends_at is required when status is "trial"',
      });
    }
  });

export const updateSubscriptionBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    deadline_mode: deadlineModeSchema.optional(),
    status: subscriptionStatusSchema.optional(),
    service_directory_id: uuidSchema.nullable().optional(),
    category_id: uuidSchema.optional(),
    payment_source_id: uuidSchema.nullable().optional(),
    sim_card_id: uuidSchema.nullable().optional(),
    amount: moneyAmountSchema.optional(),
    currency_code: currencyCodeSchema.optional(),
    billing_cycle_code: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]+$/)
      .nullable()
      .optional(),
    custom_unit: cycleUnitSchema.nullable().optional(),
    custom_interval: z.number().int().min(1).max(3650).nullable().optional(),
    anchor_day: z.number().int().min(1).max(31).nullable().optional(),
    started_at: isoDateTimeSchema.optional(),
    next_due_at: isoDateTimeSchema.optional(),
    trial_ends_at: isoDateTimeSchema.nullable().optional(),
    rollover_capable: z.boolean().optional(),
    data_allowance_gb: z.number().finite().min(0).max(100_000).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    custom_reminder_offsets_min: reminderOffsetsSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the subscription',
  });

export const markPaidBodySchema = z
  .object({
    amount: moneyAmountSchema.optional(),
    occurred_at: isoDateTimeSchema.optional(),
    source: billingEventSourceSchema.default('manual'),
    external_dedup_hash: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

export const cancelSubscriptionBodySchema = z
  .object({
    canceled_at: isoDateTimeSchema.optional(),
  })
  .strict();

export type DeadlineMode = z.infer<typeof deadlineModeSchema>;
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;
export type ListSubscriptionsQuery = z.infer<typeof listSubscriptionsQuerySchema>;
export type CreateSubscriptionBody = z.infer<typeof createSubscriptionBodySchema>;
export type UpdateSubscriptionBody = z.infer<typeof updateSubscriptionBodySchema>;
export type MarkPaidBody = z.infer<typeof markPaidBodySchema>;
export type CancelSubscriptionBody = z.infer<typeof cancelSubscriptionBodySchema>;
