CREATE TABLE IF NOT EXISTS auction_saves (
  save_key TEXT PRIMARY KEY,
  state JSONB NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS auction_events (
  id BIGSERIAL PRIMARY KEY,
  save_key TEXT NOT NULL DEFAULT 'main',
  event_id TEXT NOT NULL,
  event JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(save_key, event_id)
);
CREATE INDEX IF NOT EXISTS auction_events_created_at_idx ON auction_events (save_key, created_at DESC);