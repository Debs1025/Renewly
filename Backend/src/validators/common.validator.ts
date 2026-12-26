import { z } from 'zod';

export const MAX_REMINDER_OFFSETS = 10;
export const MAX_REMINDER_OFFSET_MINUTES = 43_200; // 30 days

export const uuidSchema = z.string().uuid('Must be a valid UUID');

export const idParamSchema = z.object({
  id: uuidSchema,
});

export const isoDateTimeSchema = z
  .string()
  .datetime({ offset: true, message: 'Must be an ISO-8601 timestamp with timezone offset' });

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be a YYYY-MM-DD calendar date');

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a 3-letter ISO currency code');

export const moneyAmountSchema = z
  .number()
  .finite()
  .min(0, 'Amount cannot be negative')
  .max(999_999_999.99, 'Amount exceeds supported limit');

export const cycleUnitSchema = z.enum(['hour', 'day', 'week', 'month', 'year']);

export function isValidIanaTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export const ianaTimezoneSchema = z
  .string()
  .trim()
  .min(1, 'Timezone is required')
  .max(64, 'Timezone identifier is too long')
  .refine(isValidIanaTimezone, { message: 'Must be a valid IANA timezone identifier' });

export const reminderOffsetsSchema = z
  .array(
    z
      .number()
      .int('Reminder offset must be an integer number of minutes')
      .min(0, 'Reminder offset cannot be negative')
      .max(MAX_REMINDER_OFFSET_MINUTES, 'Reminder offset cannot exceed 30 days'),
  )
  .max(MAX_REMINDER_OFFSETS, `At most ${MAX_REMINDER_OFFSETS} reminder offsets are allowed`)
  .transform((offsets) => Array.from(new Set(offsets)).sort((a, b) => b - a));

export type IdParam = z.infer<typeof idParamSchema>;
export type CycleUnit = z.infer<typeof cycleUnitSchema>;
