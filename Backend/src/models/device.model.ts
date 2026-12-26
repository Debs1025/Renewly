export interface DeviceRow {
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
