// Applies supabase/migrations/*.sql to the database before each build.
// Used by the one-click Vercel + Supabase deploy. Each file runs once (tracked in public._scs_migrations).
// Without POSTGRES_URL* (local dev) it does nothing.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const candidates = [process.env.POSTGRES_URL_NON_POOLING, process.env.POSTGRES_URL].filter(Boolean);
if (candidates.length === 0) {
  console.log("[migrate] No POSTGRES_URL set – skipping database setup.");
  process.exit(0);
}

function config(url) {
  const u = new URL(url);
  u.searchParams.delete("sslmode");
  u.searchParams.delete("supa");
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  return { connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 };
}

async function connect() {
  let lastError;
  for (const url of candidates) {
    const client = new pg.Client(config(url));
    try {
      await client.connect();
      return client;
    } catch (e) {
      lastError = e;
      console.warn(`[migrate] Could not connect to ${new URL(url).hostname}: ${e.message}`);
    }
  }
  throw lastError;
}

const dir = path.join(process.cwd(), "supabase", "migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
const client = await connect();
try {
  await client.query("create table if not exists public._scs_migrations (name text primary key, applied_at timestamptz not null default now())");
  await client.query("alter table public._scs_migrations enable row level security");
  const { rows } = await client.query("select name from public._scs_migrations");
  const done = new Set(rows.map((r) => r.name));
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(dir, file), "utf8");
    console.log(`[migrate] Applying ${file}`);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into public._scs_migrations (name) values ($1)", [file]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw new Error(`${file}: ${e.message}`);
    }
  }
  console.log("[migrate] Database is up to date.");
} finally {
  await client.end();
}
