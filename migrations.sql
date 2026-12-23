CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash BYTEA NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    revoked_at TIMESTAMPTZ,
    replaced_by_id UUID REFERENCES refresh_tokens(id),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE register_challenges (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    code_hash BYTEA NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE password_reset_tokens (
    token_hash BYTEA NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE datasets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX ON refresh_tokens(user_id);

CREATE INDEX ON register_challenges(email);

CREATE INDEX ON password_reset_tokens(user_id);

CREATE ROLE app_user LOGIN PASSWORD 'password' NOBYPASSRLS;

GRANT SELECT, INSERT, UPDATE, DELETE ON users, refresh_tokens, datasets TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON register_challenges TO app_user;
GRANT SELECT, INSERT, DELETE ON password_reset_tokens TO app_user;

ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE datasets FORCE ROW LEVEL SECURITY;

CREATE POLICY datasets_select_own ON datasets
FOR SELECT
USING (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY datasets_insert_own ON datasets
FOR INSERT
WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY datasets_update_own ON datasets
FOR UPDATE
WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY datasets_delete_own ON datasets
FOR DELETE
USING (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY datasets_admin_all ON datasets
FOR ALL
USING (current_setting('app.current_user_role', true) = 'admin');