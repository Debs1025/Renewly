import type { PaymentSourceType } from '../validators/paymentSource.validator.js';

export interface PaymentSourceRow {
  id: string;
  user_id: string;
  label: string;
  source_type: PaymentSourceType;
  currency_code: string;
  last_four: string | null;
  created_at: string;
  updated_at: string;
}
