-- Feature flags (runtime-configurable). Used to safely decouple features (e.g. KYC) without code deletion.
CREATE TABLE IF NOT EXISTS "feature_flags" (
  "key" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "description" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("key")
);

-- No default row is inserted: runtime falls back to KYC_ENABLED / STELLAR_NETWORK.
-- Safe fallback: enforce outside testnet, do not enforce on testnet unless explicitly enabled.
-- To override at runtime, upsert:
-- INSERT INTO feature_flags (key, enabled, description) VALUES ('kyc_enforcement', false, 'Require KYC verification for protected actions (offers/orders).')
-- ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = CURRENT_TIMESTAMP;
