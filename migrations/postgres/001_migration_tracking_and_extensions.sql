-- Migration 001: Migration Tracking & Safe PostgreSQL Extensions
-- Additive, idempotent migration (safe to run repeatedly)

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  checksum TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  execution_ms INTEGER NOT NULL DEFAULT 0,
  rolled_back_at TIMESTAMPTZ
);

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipping pgcrypto extension creation due to role privilege';
END $$;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipping pg_trgm extension creation due to role privilege';
END $$;
