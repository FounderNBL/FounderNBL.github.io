-- NBL Pulse X/Twitter: extend EXISTING per-member encrypted connection tables.
-- Do not create a second social account store or weaken user isolation.
BEGIN;
ALTER TABLE public.nbl_connect_oauth_states
  DROP CONSTRAINT IF EXISTS nbl_connect_oauth_states_provider_check;
ALTER TABLE public.nbl_connect_oauth_states
  ADD CONSTRAINT nbl_connect_oauth_states_provider_check
  CHECK (provider = ANY (ARRAY['github','canva','gmail','instagram','facebook','x']));
ALTER TABLE public.nbl_connect_oauth_states
  DROP CONSTRAINT IF EXISTS nbl_connect_sensitive_pkce_check;
ALTER TABLE public.nbl_connect_oauth_states
  ADD CONSTRAINT nbl_connect_sensitive_pkce_check
  CHECK (provider NOT IN ('canva','gmail','x') OR
         (pkce_verifier_ciphertext IS NOT NULL AND pkce_verifier_nonce IS NOT NULL));
ALTER TABLE public.nbl_connected_accounts
  DROP CONSTRAINT IF EXISTS nbl_connected_accounts_provider_check;
ALTER TABLE public.nbl_connected_accounts
  ADD CONSTRAINT nbl_connected_accounts_provider_check
  CHECK (provider = ANY (ARRAY['github','canva','gmail','instagram','facebook','x']));
COMMIT;
