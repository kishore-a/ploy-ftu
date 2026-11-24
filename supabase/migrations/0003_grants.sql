-- Least privilege: only the server role (used with the secret key) may touch app tables.
-- New Supabase projects don't auto-grant tables created via SQL to the API roles, so grant explicitly,
-- and make sure the browser roles (anon/authenticated) have nothing, RLS or not.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
