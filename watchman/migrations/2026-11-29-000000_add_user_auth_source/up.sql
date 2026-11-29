-- watchman 与 CMDB 可共享 watch_man，两处镜像迁移必须可重复执行。
ALTER TABLE user_table
    ADD COLUMN IF NOT EXISTS auth_source VARCHAR(16) NOT NULL DEFAULT 'db';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'user_table_auth_source_check'
            AND conrelid = 'user_table'::regclass
    ) THEN
        ALTER TABLE user_table
            ADD CONSTRAINT user_table_auth_source_check CHECK (auth_source IN ('db', 'ldap'));
    END IF;
END $$;
