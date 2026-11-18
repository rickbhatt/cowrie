-- Baseline migration: no tables yet. Real tables come from src/db/schema.ts
-- via `bun run db:generate`. A no-op statement keeps the migrator from
-- preparing a comment-only (empty) statement.
SELECT 1;
