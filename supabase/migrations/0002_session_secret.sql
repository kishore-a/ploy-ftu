-- The session cookie is a random secret, separate from the workspace id (ids appear in URLs/paths).
-- Only its SHA-256 hash is stored, so a DB leak doesn't leak live sessions.
alter table workspaces add column if not exists session_hash text;
create unique index if not exists workspaces_session_hash on workspaces (session_hash);
