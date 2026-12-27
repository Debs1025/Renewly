import { z } from 'zod';

export const MAX_REMINDER_OFFSETS = 10;
export const MAX_REMINDER_OFFSET_MINUTES = 43_200; // 30 days

// Common primitives matching Backend/src/validators/common.validator.ts
export const uuidSchema = z.string().uuid('Must be a valid UUID');

export const isoDateTimeSchema = z
  .string()
  .datetime({ offset: true, message: 'Must be an ISO-8601 timestamp with timezone offset' });

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format');

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a 3-letter ISO currency code');

export const moneyAmountSchema = z
  .number()
  .finite('Enter a valid amount')
  .min(0, 'Amount cannot be negative')
  .max(999_999_999.99, 'Amount exceeds supported limit');

export const cycleUnitSchema = z.enum(['hour', 'day', 'week', 'month', 'year']);
export type CycleUnit = z.infer<typeof cycleUnitSchema>;

export const deadlineModeSchema = z.enum(['auto_renew', 'manual_expiry']);
export type DeadlineMode = z.infer<typeof deadlineModeSchema>;

export const subscriptionStatusSchema = z.enum([
  'active',
  'trial',
  'paused',
  'canceled',
  'expired',
]);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

export const paymentSourceTypeSchema = z.enum([
  'card',
  'e_wallet',
  'store_balance',
  'airtime_load',
  'bank',
  'cash',
]);
export type PaymentSourceType = z.infer<typeof paymentSourceTypeSchema>;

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
  .refine(isValidIanaTimezone, { message: 'Enter a valid IANA timezone (e.g. Asia/Manila)' });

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

// Payday schedule discriminated union matching Backend/src/validators/profile.validator.ts 1:1
export const semiMonthlyScheduleSchema = z.object({
  type: z.literal('semi_monthly'),
  days: z
    .tuple([z.number().int().min(1).max(31), z.number().int().min(1).max(31)])
    .refine(([first, second]) => first !== second, {
      message: 'Pick two distinct payday day numbers',
    })
    .transform(([first, second]): [number, number] =>
      first < second ? [first, second] : [second, first],
    ),
});

export const monthlyScheduleSchema = z.object({
  type: z.literal('monthly'),
  day: z.number().int().min(1).max(31),
});

export const weeklyScheduleSchema = z.object({
  type: z.literal('weekly'),
  /** 0 = Sunday ... 6 = Saturday */
  day_of_week: z.number().int().min(0).max(6),
});

export const everyNDaysScheduleSchema = z.object({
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
export type PaydaySchedule = z.infer<typeof paydayScheduleSchema>;

// Auth form schemas
export const signInFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
export type SignInFormValues = z.infer<typeof signInFormSchema>;

export const signUpFormSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
export type SignUpFormValues = z.infer<typeof signUpFormSchema>;

// Profile mutation schema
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
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

// Payment source schemas
export const lastFourSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'Enter exactly 4 digits')
  .nullable();

export const createPaymentSourceBodySchema = z
  .object({
    label: z.string().trim().min(1, 'Label is required').max(80),
    source_type: paymentSourceTypeSchema,
    currency_code: currencyCodeSchema,
    last_four: lastFourSchema.optional(),
  })
  .strict();
export type CreatePaymentSourceBody = z.infer<typeof createPaymentSourceBodySchema>;

export const updatePaymentSourceBodySchema = z
  .object({
    label: z.string().trim().min(1, 'Label is required').max(80).optional(),
    source_type: paymentSourceTypeSchema.optional(),
    currency_code: currencyCodeSchema.optional(),
    last_four: lastFourSchema.optional(),
  })
  .strict();
export type UpdatePaymentSourceBody = z.infer<typeof updatePaymentSourceBodySchema>;

// SIM card schemas (enforces data minimization: rejects raw 7+ consecutive digit phone numbers)
export const maskedNumberSchema = z
  .string()
  .trim()
  .min(4, 'Masked number must be at least 4 characters')
  .max(32, 'Masked number is too long')
  .refine((value) => !/\d{7,}/.test(value), {
    message: 'Enter a masked number only (e.g. "****1234" or "+63 *** *** 1234")',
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
export type CreateSimCardBody = z.infer<typeof createSimCardBodySchema>;

export const updateSimCardBodySchema = z
  .object({
    label: z.string().trim().min(1, 'Label is required').max(80).optional(),
    masked_number: maskedNumberSchema.optional(),
    carrier_rule_id: uuidSchema.optional(),
    last_regular_load_at: isoDateTimeSchema.nullable().optional(),
    regular_load_balance: moneyAmountSchema.nullable().optional(),
    currency_code: currencyCodeSchema.optional(),
    last_paid_activity_at: isoDateTimeSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    is_primary_otp: z.boolean().optional(),
  })
  .strict();
export type UpdateSimCardBody = z.infer<typeof updateSimCardBodySchema>;

// Subscription schemas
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
        message: 'Choose either a preset cycle or a custom interval, not both',
      });
    }

    if (!hasPreset && !(hasCustomUnit && hasCustomInterval)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billing_cycle_code'],
        message: 'Select a billing cycle or enter a custom unit and interval',
      });
    }

    if (data.status === 'trial' && !data.trial_ends_at) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trial_ends_at'],
        message: 'Trial end date is required for Free Trials',
      });
    }
  });
export type CreateSubscriptionBody = z.infer<typeof createSubscriptionBodySchema>;

export const updateSubscriptionBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(120).optional(),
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
  .strict();
export type UpdateSubscriptionBody = z.infer<typeof updateSubscriptionBodySchema>;

export interface MarkPaidBody {
  amount?: number;
  occurred_at?: string;
}

export interface CancelSubscriptionBody {
  canceled_at?: string;
}

export interface ListSubscriptionsQuery {
  status?: SubscriptionStatus;
  deadline_mode?: DeadlineMode;
  sim_card_id?: string;
}

// API Response DTOs matching Backend controllers & models 1:1
export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
    requestId: string;
  };
}

export interface ApiDataEnvelope<T> {
  data: T;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimal_places: number;
  is_active: boolean;
}

export interface BillingCycleConfig {
  code: string;
  label: string;
  unit: CycleUnit;
  interval_value: number;
  sort_order: number;
}

export interface CategoryConfig {
  id: string;
  slug: string;
  label: string;
  icon_key: string;
  color_token: string;
  is_system: boolean;
  owner_user_id: string | null;
}

export interface CarrierRuleConfig {
  id: string;
  country_code: string;
  carrier_slug: string;
  display_name: string;
  regular_load_validity_days: number;
  sim_inactivity_days: number;
  sim_rule_notes: string;
  source_url: string;
  last_verified_at: string;
  deep_link_url: string | null;
  is_active: boolean;
}

export interface ServiceDirectoryItem {
  id: string;
  name: string;
  default_category_id: string | null;
  billing_platform: string;
  manage_url: string | null;
  cancel_guide_url: string | null;
  logo_key: string;
  is_active: boolean;
}

export interface ExchangeRateRow {
  base_code: string;
  quote_code: string;
  rate: number;
  observed_date: string;
  provider: string;
  fetched_at: string;
}

export interface BootstrapConfig {
  currencies: CurrencyConfig[];
  billing_cycles: BillingCycleConfig[];
  categories: CategoryConfig[];
  carrier_rules: CarrierRuleConfig[];
  service_directory: ServiceDirectoryItem[];
  exchange_rates: {
    observed_date: string | null;
    rate_is_stale: boolean;
    rates: ExchangeRateRow[];
  };
}

export interface UserProfile {
  id: string;
  display_name: string | null;
  base_currency_code: string;
  timezone: string;
  payday_schedule: PaydaySchedule;
  default_reminder_offsets_min: number[];
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceRecord {
  id: string;
  user_id: string;
  device_install_id: string;
  expo_push_token: string;
  platform: 'ios' | 'android';
  app_version: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterDeviceBody {
  device_install_id: string;
  expo_push_token: string;
  platform: 'ios' | 'android';
  app_version?: string | null;
}

export interface UpdateDeviceBody {
  expo_push_token?: string;
  platform?: 'ios' | 'android';
  app_version?: string | null;
  is_active?: boolean;
}

export interface PaymentSource {
  id: string;
  user_id: string;
  label: string;
  source_type: PaymentSourceType;
  currency_code: string;
  last_four: string | null;
  created_at: string;
  updated_at: string;
}

export interface SimCard {
  id: string;
  user_id: string;
  label: string;
  masked_number: string;
  carrier_rule_id: string;
  last_regular_load_at: string | null;
  regular_load_balance: number | null;
  currency_code: string;
  last_paid_activity_at: string | null;
  notes: string | null;
  is_primary_otp: boolean;
  created_at: string;
  updated_at: string;
  carrier_rule: CarrierRuleConfig;
  load_expires_at: string | null;
  sim_deactivation_at: string | null;
}

export interface Subscription {
  id: string;
  user_id: string;
  title: string;
  deadline_mode: DeadlineMode;
  status: SubscriptionStatus;
  service_directory_id: string | null;
  category_id: string;
  payment_source_id: string | null;
  sim_card_id: string | null;
  amount: number;
  currency_code: string;
  billing_cycle_code: string | null;
  custom_unit: CycleUnit | null;
  custom_interval: number | null;
  anchor_day: number | null;
  started_at: string;
  next_due_at: string;
  trial_ends_at: string | null;
  rollover_capable: boolean;
  data_allowance_gb: number | null;
  notes: string | null;
  custom_reminder_offsets_min: number[] | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TimelineEntityType = 'subscription' | 'trial' | 'sim_load' | 'sim_deactivation';
export type ActionHint = 'cancel_to_stop_charge' | 'top_up_to_keep_alive';

export interface TimelineItem {
  entity_type: TimelineEntityType;
  entity_id: string;
  title: string;
  deadline_at: string;
  days_remaining: number;
  deadline_mode: DeadlineMode;
  action_hint: ActionHint;
  status: string;
  amount: number | null;
  currency_code: string | null;
  converted_amount: number | null;
  is_primary_otp: boolean;
}

export interface UnconvertedItem {
  entity_id: string;
  title: string;
  amount: number;
  currency_code: string;
}

export interface DashboardSummary {
  base_currency_code: string | null;
  timezone: string;
  rate_observed_date: string | null;
  rate_is_stale: boolean;
  totals: {
    active_monthly_burn: number;
    active_yearly_burn: number;
    active_subscription_count: number;
    quarantined_trial_count: number;
  } | null;
  payday_forecast: {
    next_payday_at: string;
    auto_renew_total: number;
    manual_expiry_total: number;
    combined_total: number;
    item_count: number;
  } | null;
  timeline: TimelineItem[];
  unconverted_items: UnconvertedItem[];
}
