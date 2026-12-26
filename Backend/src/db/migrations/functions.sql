-- Atomic subscription RPCs (SECURITY INVOKER preserves RLS)

CREATE OR REPLACE FUNCTION public.mark_subscription_paid(
  p_subscription_id UUID,
  p_next_due_at TIMESTAMPTZ,
  p_anchor_day SMALLINT DEFAULT NULL,
  p_amount NUMERIC(12, 2) DEFAULT NULL,
  p_occurred_at TIMESTAMPTZ DEFAULT NOW(),
  p_source TEXT DEFAULT 'manual',
  p_external_dedup_hash TEXT DEFAULT NULL
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_updated public.subscriptions%ROWTYPE;
  v_previous_amount NUMERIC(12, 2);
  v_effective_amount NUMERIC(12, 2);
  v_event_type TEXT;
  v_logged_previous_amount NUMERIC(12, 2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- Lock row to prevent concurrent updates
  SELECT *
    INTO v_sub
    FROM public.subscriptions
   WHERE id = p_subscription_id
     AND user_id = auth.uid()
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_sub.status = 'canceled' THEN
    RAISE EXCEPTION 'Cannot mark a canceled subscription as paid' USING ERRCODE = '22023';
  END IF;

  -- Capture old amount before UPDATE for price-change history
  v_previous_amount := v_sub.amount;
  v_effective_amount := COALESCE(p_amount, v_sub.amount);

  IF v_effective_amount < 0 THEN
    RAISE EXCEPTION 'Amount cannot be negative' USING ERRCODE = '22023';
  END IF;

  IF v_sub.status = 'trial' THEN
    v_event_type := 'charged';
  ELSIF v_sub.deadline_mode = 'manual_expiry' THEN
    v_event_type := 'topped_up';
  ELSE
    v_event_type := 'renewed';
  END IF;

  IF v_effective_amount <> v_previous_amount THEN
    v_logged_previous_amount := v_previous_amount;
  ELSE
    v_logged_previous_amount := NULL;
  END IF;

  UPDATE public.subscriptions
     SET status = 'active',
         trial_ends_at = CASE WHEN v_sub.status = 'trial' THEN NULL ELSE v_sub.trial_ends_at END,
         amount = v_effective_amount,
         next_due_at = p_next_due_at,
         anchor_day = COALESCE(p_anchor_day, v_sub.anchor_day)
   WHERE id = v_sub.id
     AND user_id = auth.uid()
  RETURNING * INTO v_updated;

  INSERT INTO public.billing_events (
    subscription_id,
    user_id,
    event_type,
    amount,
    previous_amount,
    currency_code,
    occurred_at,
    source,
    external_dedup_hash
  )
  VALUES (
    v_updated.id,
    auth.uid(),
    v_event_type,
    v_effective_amount,
    v_logged_previous_amount,
    v_updated.currency_code,
    p_occurred_at,
    p_source,
    p_external_dedup_hash
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_subscription(
  p_subscription_id UUID,
  p_canceled_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_updated public.subscriptions%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_sub
    FROM public.subscriptions
   WHERE id = p_subscription_id
     AND user_id = auth.uid()
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found' USING ERRCODE = 'P0002';
  END IF;

  -- Return early if already canceled
  IF v_sub.status = 'canceled' THEN
    RETURN v_sub;
  END IF;

  UPDATE public.subscriptions
     SET status = 'canceled',
         canceled_at = p_canceled_at
   WHERE id = v_sub.id
     AND user_id = auth.uid()
  RETURNING * INTO v_updated;

  INSERT INTO public.billing_events (
    subscription_id,
    user_id,
    event_type,
    amount,
    previous_amount,
    currency_code,
    occurred_at,
    source
  )
  VALUES (
    v_updated.id,
    auth.uid(),
    'canceled',
    v_updated.amount,
    NULL,
    v_updated.currency_code,
    p_canceled_at,
    'manual'
  );

  RETURN v_updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_subscription_paid(
  UUID, TIMESTAMPTZ, SMALLINT, NUMERIC, TIMESTAMPTZ, TEXT, TEXT
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.cancel_subscription(
  UUID, TIMESTAMPTZ
) TO authenticated;

-- Optional pg_cron + pg_net job templates (run after deploy and Vault setup)
--
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- CREATE EXTENSION IF NOT EXISTS pg_net;
--
-- -- Store Vault secrets once
-- -- SELECT vault.create_secret('https://api.your-domain.com', 'renewly_api_base_url');
-- -- SELECT vault.create_secret('your-32-char-cron-secret', 'renewly_cron_secret');
--
-- -- Refresh exchange rates daily at 16:30 UTC
-- SELECT cron.schedule(
--   'renewly-refresh-exchange-rates',
--   '30 16 * * *',
--   $$
--   SELECT net.http_post(
--     url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_api_base_url')
--            || '/api/v1/jobs/refresh-exchange-rates',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_cron_secret')
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
--
-- -- Dispatch due push notifications every 15 minutes
-- SELECT cron.schedule(
--   'renewly-dispatch-notifications',
--   '*/15 * * * *',
--   $$
--   SELECT net.http_post(
--     url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_api_base_url')
--            || '/api/v1/jobs/dispatch-notifications',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_cron_secret')
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
--
-- -- Check Expo push receipts every 30 minutes
-- SELECT cron.schedule(
--   'renewly-check-push-receipts',
--   '*/30 * * * *',
--   $$
--   SELECT net.http_post(
--     url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_api_base_url')
--            || '/api/v1/jobs/check-push-receipts',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'renewly_cron_secret')
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
