ALTER TABLE user_table
    DROP CONSTRAINT IF EXISTS user_table_auth_source_check;

ALTER TABLE user_table
    DROP COLUMN IF EXISTS auth_source;
