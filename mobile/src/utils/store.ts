import { create } from 'zustand';
import type { ThemePreference } from '../theme/tokens';
import type { CycleUnit, DeadlineMode, SubscriptionStatus } from '../types/api';

export type PlansFilter =
  | 'all'
  | 'auto_renew'
  | 'manual_expiry'
  | 'trial'
  | 'paused'
  | 'canceled';

export interface SubscriptionFormDraft {
  editingId?: string;
  title: string;
  deadline_mode: DeadlineMode;
  status: SubscriptionStatus;
  service_directory_id: string | null;
  category_id: string;
  payment_source_id: string | null;
  sim_card_id: string | null;
  amountText: string;
  currency_code: string;
  cycleMode: 'preset' | 'custom';
  billing_cycle_code: string | null;
  custom_unit: CycleUnit;
  custom_interval_text: string;
  next_due_date: string;
  next_due_time: string;
  trial_ends_date: string;
  trial_ends_time: string;
  rollover_capable: boolean;
  data_allowance_gb_text: string;
  notes: string;
  use_custom_reminders: boolean;
  custom_reminder_offsets_min: number[];
}

export interface SimFormDraft {
  editingId?: string;
  label: string;
  masked_number: string;
  carrier_rule_id: string;
  currency_code: string;
  regular_load_balance_text: string;
  last_regular_load_date: string;
  last_paid_activity_date: string;
  notes: string;
  is_primary_otp: boolean;
}

export interface NotificationTarget {
  targetScreen: 'SubscriptionDetail' | 'SimDetail';
  entityId: string;
}

interface AppUiState {
  themePreference: ThemePreference;
  hideAmounts: boolean;
  plansFilter: PlansFilter;
  subscriptionDraft: SubscriptionFormDraft | null;
  simDraft: SimFormDraft | null;
  pendingNotificationTarget: NotificationTarget | null;

  setThemePreference: (preference: ThemePreference) => void;
  toggleHideAmounts: () => void;
  setPlansFilter: (filter: PlansFilter) => void;
  saveSubscriptionDraft: (draft: SubscriptionFormDraft) => void;
  clearSubscriptionDraft: () => void;
  saveSimDraft: (draft: SimFormDraft) => void;
  clearSimDraft: () => void;
  setPendingNotificationTarget: (target: NotificationTarget | null) => void;
}

// Drafts intentionally persist across auth refresh failures so users never lose unsaved input.
export const useAppStore = create<AppUiState>((set) => ({
  themePreference: 'system',
  hideAmounts: false,
  plansFilter: 'all',
  subscriptionDraft: null,
  simDraft: null,
  pendingNotificationTarget: null,

  setThemePreference: (themePreference) => set({ themePreference }),
  toggleHideAmounts: () => set((state) => ({ hideAmounts: !state.hideAmounts })),
  setPlansFilter: (plansFilter) => set({ plansFilter }),
  saveSubscriptionDraft: (subscriptionDraft) => set({ subscriptionDraft }),
  clearSubscriptionDraft: () => set({ subscriptionDraft: null }),
  saveSimDraft: (simDraft) => set({ simDraft }),
  clearSimDraft: () => set({ simDraft: null }),
  setPendingNotificationTarget: (pendingNotificationTarget) => set({ pendingNotificationTarget }),
}));
