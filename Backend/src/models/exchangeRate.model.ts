export interface ExchangeRateRow {
  base_code: string;
  quote_code: string;
  rate: number;
  observed_date: string;
  provider: string;
  fetched_at: string;
}

export interface UpsertExchangeRateInput {
  base_code: string;
  quote_code: string;
  rate: number;
  observed_date: string;
  provider: string;
  fetched_at: string;
}
