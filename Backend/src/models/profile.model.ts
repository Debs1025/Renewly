import type { PaydaySchedule } from '../validators/profile.validator.js';

export interface ProfileRow {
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

export interface ProfileUpdatePatch {
  display_name?: string | null;
  base_currency_code?: string;
  timezone?: string;
  payday_schedule?: PaydaySchedule;
  default_reminder_offsets_min?: number[];
  onboarding_completed_at?: string;
}
