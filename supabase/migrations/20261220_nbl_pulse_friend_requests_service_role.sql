-- NBL Pulse friendships: the Edge Function (service_role) is the only
-- writer/reader, but production grants service_role no select/insert/
-- update/delete on this table, so every friend action failed with
-- "permission denied". Grant exactly the DML the function uses.
-- No anon/authenticated access: browsers never touch this table directly.
grant select, insert, update, delete
  on public.nbl_pulse_friend_requests
  to service_role;
revoke all on public.nbl_pulse_friend_requests from anon, authenticated;
