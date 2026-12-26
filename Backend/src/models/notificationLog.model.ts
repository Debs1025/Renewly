export type NotificationEntityType =
  | 'subscription'
  | 'sim_load'
  | 'sim_deactivation'
  | 'trial';

export type NotificationLogStatus = 'pending' | 'sent' | 'failed' | 'token_invalid';

export interface NotificationLogRow {
  id: string;
  user_id: string;
  device_id: string | null;
  entity_type: NotificationEntityType;
  entity_id: string;
  offset_minutes: number;
  target_deadline_at: string;
  status: NotificationLogStatus;
  expo_ticket_id: string | null;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClaimNotificationSlotInput {
  user_id: string;
  device_id: string;
  entity_type: NotificationEntityType;
  entity_id: string;
  offset_minutes: number;
  target_deadline_at: string;
}
