-- Idempotent reference seed data

-- Currencies
INSERT INTO public.currencies (code, symbol, name, decimal_places, is_active)
VALUES
  ('PHP', '₱', 'Philippine Peso', 2, true),
  ('USD', '$', 'US Dollar', 2, true),
  ('EUR', '€', 'Euro', 2, true),
  ('JPY', '¥', 'Japanese Yen', 0, true),
  ('SGD', 'S$', 'Singapore Dollar', 2, true),
  ('GBP', '£', 'British Pound', 2, true),
  ('AUD', 'A$', 'Australian Dollar', 2, true)
ON CONFLICT (code) DO UPDATE
SET symbol = EXCLUDED.symbol,
    name = EXCLUDED.name,
    decimal_places = EXCLUDED.decimal_places,
    is_active = EXCLUDED.is_active;

-- Billing cycles
INSERT INTO public.billing_cycles (code, label, unit, interval_value, sort_order)
VALUES
  ('daily_1', 'Daily (24 hours)', 'day', 1, 10),
  ('days_3', 'Every 3 Days', 'day', 3, 20),
  ('weekly_1', 'Weekly (7 Days)', 'week', 1, 30),
  ('days_15', 'Every 15 Days', 'day', 15, 40),
  ('days_30', 'Every 30 Days', 'day', 30, 50),
  ('monthly_1', 'Monthly', 'month', 1, 60),
  ('quarterly_1', 'Quarterly (3 Months)', 'month', 3, 70),
  ('semi_annual_1', 'Semi-Annual (6 Months)', 'month', 6, 80),
  ('yearly_1', 'Yearly', 'year', 1, 90)
ON CONFLICT (code) DO UPDATE
SET label = EXCLUDED.label,
    unit = EXCLUDED.unit,
    interval_value = EXCLUDED.interval_value,
    sort_order = EXCLUDED.sort_order;

-- System categories
INSERT INTO public.categories (slug, label, icon_key, color_token, is_system, owner_user_id)
VALUES
  ('streaming', 'Streaming & Video', 'tv', 'category_streaming', true, NULL),
  ('music', 'Music & Audio', 'music', 'category_music', true, NULL),
  ('mobile_data', 'Mobile Data & Load', 'smartphone', 'category_mobile_data', true, NULL),
  ('cloud_storage', 'Cloud & Storage', 'cloud', 'category_cloud', true, NULL),
  ('ai_tools', 'AI & Developer Tools', 'cpu', 'category_ai', true, NULL),
  ('gaming', 'Gaming Passes', 'gamepad', 'category_gaming', true, NULL),
  ('productivity', 'Productivity & SaaS', 'briefcase', 'category_productivity', true, NULL),
  ('news_reading', 'News & Reading', 'book', 'category_reading', true, NULL),
  ('utilities', 'Internet & Utilities', 'wifi', 'category_utilities', true, NULL),
  ('other', 'Other', 'tag', 'category_other', true, NULL)
ON CONFLICT (slug) WHERE is_system = true DO UPDATE
SET label = EXCLUDED.label,
    icon_key = EXCLUDED.icon_key,
    color_token = EXCLUDED.color_token;

-- Carrier rules (editable PH presets, informational only)
INSERT INTO public.carrier_rules (
  country_code,
  carrier_slug,
  display_name,
  regular_load_validity_days,
  sim_inactivity_days,
  sim_rule_notes,
  source_url,
  last_verified_at,
  deep_link_url,
  is_active
)
VALUES
  (
    'PH',
    'globe_tm',
    'Globe / TM',
    365,
    120,
    'Reference estimate only: regular prepaid load generally carries 1-year validity under NTC rules, and SIMs with zero load/paid activity may deactivate after roughly 120 days of zero balance/inactivity. Verify current terms directly with Globe/TM.',
    'https://www.globe.com.ph/help/prepaid',
    '2026-01-15T00:00:00Z',
    'https://www.globe.com.ph/apps-content/globeone',
    true
  ),
  (
    'PH',
    'smart_tnt',
    'Smart / TNT',
    365,
    120,
    'Reference estimate only: regular prepaid load generally carries 1-year validity under NTC rules, and SIMs without paid activity or load balance may deactivate after roughly 120 days. Verify current terms directly with Smart/TNT.',
    'https://smart.com.ph/Help',
    '2026-01-15T00:00:00Z',
    'https://smart.com.ph/Pages/smartapp',
    true
  ),
  (
    'PH',
    'dito',
    'DITO Telecommunity',
    365,
    90,
    'Reference estimate only: regular load validity is generally 1 year under NTC rules; SIM inactivity grace period may be shorter when balance reaches zero. Verify current terms directly in the DITO app.',
    'https://dito.ph/support',
    '2026-01-15T00:00:00Z',
    'https://dito.ph/dito-app',
    true
  ),
  (
    'PH',
    'gomo',
    'GOMO PH',
    365,
    365,
    'Reference estimate only: GOMO SIMs typically require at least one paid transaction within 12 months to keep the SIM active, even with no-expiry data. Verify current terms directly in the GOMO app.',
    'https://www.gomo.ph/help',
    '2026-01-15T00:00:00Z',
    'https://www.gomo.ph',
    true
  )
ON CONFLICT (country_code, carrier_slug) DO UPDATE
SET display_name = EXCLUDED.display_name,
    regular_load_validity_days = EXCLUDED.regular_load_validity_days,
    sim_inactivity_days = EXCLUDED.sim_inactivity_days,
    sim_rule_notes = EXCLUDED.sim_rule_notes,
    source_url = EXCLUDED.source_url,
    last_verified_at = EXCLUDED.last_verified_at,
    deep_link_url = EXCLUDED.deep_link_url,
    is_active = EXCLUDED.is_active;

-- Service directory (manage and cancel links)
INSERT INTO public.service_directory (
  name,
  default_category_id,
  billing_platform,
  manage_url,
  cancel_guide_url,
  logo_key,
  is_active
)
VALUES
  (
    'Google Play Subscriptions',
    (SELECT id FROM public.categories WHERE slug = 'other' AND is_system = true),
    'google_play',
    'https://play.google.com/store/account/subscriptions',
    'https://support.google.com/googleplay/answer/7018481',
    'google_play',
    true
  ),
  (
    'Apple Subscriptions',
    (SELECT id FROM public.categories WHERE slug = 'other' AND is_system = true),
    'apple_app_store',
    'https://apps.apple.com/account/subscriptions',
    'https://support.apple.com/en-us/118428',
    'apple',
    true
  ),
  (
    'Netflix',
    (SELECT id FROM public.categories WHERE slug = 'streaming' AND is_system = true),
    'web_direct',
    'https://www.netflix.com/account',
    'https://help.netflix.com/en/node/407',
    'netflix',
    true
  ),
  (
    'Spotify',
    (SELECT id FROM public.categories WHERE slug = 'music' AND is_system = true),
    'web_direct',
    'https://www.spotify.com/account/subscription/',
    'https://support.spotify.com/article/cancel-premium/',
    'spotify',
    true
  ),
  (
    'YouTube Premium',
    (SELECT id FROM public.categories WHERE slug = 'streaming' AND is_system = true),
    'web_direct',
    'https://www.youtube.com/paid_memberships',
    'https://support.google.com/youtube/answer/6308278',
    'youtube',
    true
  )
ON CONFLICT (name, billing_platform) DO UPDATE
SET default_category_id = EXCLUDED.default_category_id,
    manage_url = EXCLUDED.manage_url,
    cancel_guide_url = EXCLUDED.cancel_guide_url,
    logo_key = EXCLUDED.logo_key,
    is_active = EXCLUDED.is_active;
