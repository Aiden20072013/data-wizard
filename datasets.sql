BEGIN;

ALTER TABLE datasets
    ADD COLUMN name TEXT NOT NULL DEFAULT 'Untitled dataset',
    ADD COLUMN columns TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX ON datasets(user_id);

ALTER POLICY datasets_select_own ON datasets
USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER POLICY datasets_insert_own ON datasets
WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER POLICY datasets_update_own ON datasets
USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER POLICY datasets_delete_own ON datasets
USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

CREATE TABLE dataset_rows (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    cells JSONB NOT NULL CHECK (jsonb_typeof(cells) = 'array')
);

CREATE INDEX ON dataset_rows(dataset_id, id);

GRANT SELECT, INSERT, UPDATE, DELETE ON dataset_rows TO app_user;

ALTER TABLE dataset_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_rows FORCE ROW LEVEL SECURITY;

CREATE POLICY dataset_rows_visible_dataset ON dataset_rows
USING (EXISTS (SELECT 1 FROM datasets WHERE datasets.id = dataset_rows.dataset_id));

COMMIT;
