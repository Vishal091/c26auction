import { neon } from "@neondatabase/serverless";
import { seedState } from "../../lib/seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Add a Neon PostgreSQL connection string before using persistent saves.");
  return neon(process.env.DATABASE_URL);
}

async function ensureSchema(sql) {
  await sql\`CREATE TABLE IF NOT EXISTS auction_saves (
    save_key TEXT PRIMARY KEY,
    state JSONB NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )\`;
  await sql\`CREATE TABLE IF NOT EXISTS auction_events (
    id BIGSERIAL PRIMARY KEY,
    save_key TEXT NOT NULL DEFAULT 'main',
    event_id TEXT NOT NULL,
    event JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(save_key, event_id)
  )\`;
}

export async function GET() {
  try {
    const sql = database();
    await ensureSchema(sql);
    const rows = await sql\`SELECT state, revision FROM auction_saves WHERE save_key = 'main' LIMIT 1\`;
    if (!rows.length) {
      const initial = seedState();
      const inserted = await sql\`INSERT INTO auction_saves (save_key, state) VALUES ('main', \${JSON.stringify(initial)}::jsonb) ON CONFLICT (save_key) DO NOTHING RETURNING state, revision\`;
      const result = inserted[0] || (await sql\`SELECT state, revision FROM auction_saves WHERE save_key = 'main' LIMIT 1\`)[0];
      return Response.json(result.state, { headers: { "Cache-Control": "no-store", "X-Auction-Revision": String(result.revision) } });
    }
    return Response.json(rows[0].state, { headers: { "Cache-Control": "no-store", "X-Auction-Revision": String(rows[0].revision) } });
  } catch (error) {
    return Response.json({ error: error.message, setup: "Create a Neon PostgreSQL database and set DATABASE_URL in the deployment environment." }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const sql = database();
    await ensureSchema(sql);
    const state = await request.json();
    if (!state || !Array.isArray(state.teams) || state.teams.length !== 8 || !Array.isArray(state.players) || !Array.isArray(state.history)) {
      return Response.json({ error: "Invalid auction state." }, { status: 400 });
    }
    if (state.teams.some(team => typeof team.purse !== "number" || team.purse < -0.001)) {
      return Response.json({ error: "Invalid franchise purse value." }, { status: 400 });
    }
    state.updatedAt = new Date().toISOString();
    const result = await sql\`
      INSERT INTO auction_saves (save_key, state, revision, updated_at)
      VALUES ('main', \${JSON.stringify(state)}::jsonb, 1, NOW())
      ON CONFLICT (save_key) DO UPDATE
      SET state = EXCLUDED.state, revision = auction_saves.revision + 1, updated_at = NOW()
      RETURNING revision, updated_at
    \`;
    const events = (state.history || []).slice(-250);
    for (const event of events) {
      await sql\`INSERT INTO auction_events (save_key, event_id, event)
        VALUES ('main', \${String(event.id)}, \${JSON.stringify(event)}::jsonb)
        ON CONFLICT (save_key, event_id) DO NOTHING\`;
    }
    return Response.json({ ok: true, revision: Number(result[0].revision), updatedAt: result[0].updated_at });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}