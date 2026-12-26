import { z } from 'zod';
import {
  currencyCodeSchema,
  ianaTimezoneSchema,
  isoDateSchema,
  reminderOffsetsSchema,
} from './common.validator.js';

const semiMonthlyScheduleSchema = z.object({
  type: z.literal('semi_monthly'),
  days: z
    .tuple([z.number().int().min(1).max(31), z.number().int().min(1).max(31)])
    .refine(([first, second]) => first !== second, {
      message: 'Semi-monthly payday days must be two distinct day numbers',
    })
    .transform(([first, second]): [number, number] =>
      first < second ? [first, second] : [second, first],
    ),
});

const monthlyScheduleSchema = z.object({
  type: z.literal('monthly'),
  day: z.number().int().min(1).max(31),
});

const weeklyScheduleSchema = z.object({
  type: z.literal('weekly'),
  /** 0 = Sunday ... 6 = Saturday */
  day_of_week: z.number().int().min(0).max(6),
});

const everyNDaysScheduleSchema = z.object({
  type: z.literal('every_n_days'),
  interval_days: z.number().int().min(1).max(90),
  anchor_date: isoDateSchema,
});

export const paydayScheduleSchema = z.discriminatedUnion('type', [
  semiMonthlyScheduleSchema,
  monthlyScheduleSchema,
  weeklyScheduleSchema,
  everyNDaysScheduleSchema,
]);

export const updateProfileBodySchema = z
  .object({
    display_name: z.string().trim().min(1).max(80).nullable().optional(),
    base_currency_code: currencyCodeSchema.optional(),
    timezone: ianaTimezoneSchema.optional(),
    payday_schedule: paydayScheduleSchema.optional(),
    default_reminder_offsets_min: reminderOffsetsSchema.optional(),
    mark_onboarding_complete: z.boolean().optional(),
  })
  .strict();

export type PaydaySchedule = z.infer<typeof paydayScheduleSchema>;
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;
