-- Cooldown for an authenticated, self-addressed web push test. Additive only.
ALTER TABLE public.nbl_messenger_push_subscriptions ADD COLUMN IF NOT EXISTS last_test_at timestamptz;
