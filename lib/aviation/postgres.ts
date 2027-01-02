import { Pool, type PoolClient } from "pg";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { extract } from "./extract";
import { edges } from "./graph";
import type { StoredSnapshot } from "./snapshot";

let pool: Pool | undefined;
function database() {
  if (pool) return pool;
  const config = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : process.env.PGHOST || process.env.PGDATABASE
      ? {}
      : JSON.parse(
          readFileSync(
            join(
              process.env.LOCALAPPDATA || "",
              "Vult-Exi Aviation",
              "postgres-18",
              "connection.json",
            ),
            "utf8",
          ),
        );
  pool = new Pool({
    ...config,
    max: 4,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on("error", () =>
    console.error("Idle PostgreSQL connection interrupted."),
  );
  return pool;
}

const schema = `
CREATE SCHEMA IF NOT EXISTS aviation;
CREATE TABLE IF NOT EXISTS aviation.datasets (
 id text PRIMARY KEY, warnings jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS aviation.records (
 dataset text REFERENCES aviation.datasets, ordinal integer NOT NULL,
 report_id text NOT NULL, source_dataset text, source_type text, original jsonb NOT NULL,
 PRIMARY KEY(dataset,report_id), UNIQUE(dataset,ordinal)
);
CREATE TABLE IF NOT EXISTS aviation.aircraft (
 dataset text REFERENCES aviation.datasets, registration text, PRIMARY KEY(dataset,registration)
);
CREATE TABLE IF NOT EXISTS aviation.components (
 dataset text REFERENCES aviation.datasets, component text, PRIMARY KEY(dataset,component)
);
CREATE TABLE IF NOT EXISTS aviation.defects (
 dataset text, report_id text, facts jsonb NOT NULL, PRIMARY KEY(dataset,report_id),
 FOREIGN KEY(dataset,report_id) REFERENCES aviation.records
);
CREATE TABLE IF NOT EXISTS aviation.actions (
 dataset text, report_id text, action_text text NOT NULL, PRIMARY KEY(dataset,report_id),
 FOREIGN KEY(dataset,report_id) REFERENCES aviation.records
);
CREATE TABLE IF NOT EXISTS aviation.graph_edges (
 dataset text, report_id text, src text NOT NULL, dst text NOT NULL,
 FOREIGN KEY(dataset,report_id) REFERENCES aviation.records
);
CREATE INDEX IF NOT EXISTS aviation_edges_by_record ON aviation.graph_edges(dataset,report_id);
CREATE TABLE IF NOT EXISTS aviation.snapshots (
 id text PRIMARY KEY, dataset text NOT NULL REFERENCES aviation.datasets, workspace text NOT NULL,
 reviews jsonb NOT NULL, migration_key text UNIQUE, created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aviation.results (
 snapshot text REFERENCES aviation.snapshots, ordinal integer, decision jsonb NOT NULL,
 PRIMARY KEY(snapshot,ordinal)
);
CREATE TABLE IF NOT EXISTS aviation.feedback (
 snapshot text, ordinal integer, review jsonb NOT NULL, PRIMARY KEY(snapshot,ordinal),
 FOREIGN KEY(snapshot,ordinal) REFERENCES aviation.results
);
CREATE TABLE IF NOT EXISTS aviation.audit_log (
 snapshot text REFERENCES aviation.snapshots, ordinal integer, entry text NOT NULL,
 PRIMARY KEY(snapshot,ordinal)
);`;
let initialized: Promise<void> | undefined;
async function transaction<T>(fn: (client: PoolClient) => Promise<T>) {
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const value = await fn(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function initialize() {
  initialized ??= transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(70618421)");
    await c.query(schema);
  }).catch((e) => {
    initialized = undefined;
    throw e;
  });
  return initialized;
}
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
async function storeDataset(
  c: PoolClient,
  id: string,
  data: StoredSnapshot["data"],
) {
  const inserted = await c.query(
    "INSERT INTO aviation.datasets VALUES ($1,$2) ON CONFLICT DO NOTHING",
    [id, JSON.stringify(data.warnings)],
  );
  if (!inserted.rowCount) return;
  for (let start = 0; start < data.records.length; start += 500) {
    const batch = data.records.slice(start, start + 500).map((r, i) => {
      const x = extract(r);
      return {
        ordinal: start + i,
        original: r,
        facts: {
          aircraft: x.aircraft,
          ata: x.ata,
          component: x.component,
          position: x.position,
          symptom: x.symptom,
          subsystem: x.subsystem,
          negated: x.negated,
          history: x.history,
          open: x.open,
        },
        action: x.action,
        links: edges(r),
      };
    });
    await c.query(
      `WITH batch AS (
      SELECT *, original->>'report_id' AS rid FROM jsonb_to_recordset($2::jsonb)
        AS b(ordinal int,original jsonb,facts jsonb,action text,links jsonb)
    ), rec AS (
      INSERT INTO aviation.records SELECT $1,ordinal,rid,original->>'source',original->>'type',original FROM batch
    ), tails AS (
      INSERT INTO aviation.aircraft SELECT DISTINCT $1,facts->>'aircraft' FROM batch WHERE facts->>'aircraft'<>'' ON CONFLICT DO NOTHING
    ), parts AS (
      INSERT INTO aviation.components SELECT DISTINCT $1,facts->>'component' FROM batch WHERE facts->>'component'<>'' ON CONFLICT DO NOTHING
    ), defects AS (
      INSERT INTO aviation.defects SELECT $1,rid,facts FROM batch
    ), actions AS (
      INSERT INTO aviation.actions SELECT $1,rid,action FROM batch WHERE action<>''
    ) INSERT INTO aviation.graph_edges SELECT $1,rid,edge->>'from',edge->>'to' FROM batch CROSS JOIN LATERAL jsonb_array_elements(links) edge`,
      [id, JSON.stringify(batch)],
    );
  }
}

export async function saveSnapshot(s: StoredSnapshot, origin?: string) {
  await initialize();
  return transaction(async (c) => {
    const dataset = digest(s.data);
    await storeDataset(c, dataset, s.data);
    const id = new Date().toISOString() + " / " + randomUUID();
    const key = origin ? digest([origin, s]) : null;
    const saved = await c.query(
      "INSERT INTO aviation.snapshots (id,dataset,workspace,reviews,migration_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (migration_key) DO NOTHING",
      [id, dataset, s.workspace, JSON.stringify(s.reviews), key],
    );
    if (!saved.rowCount)
      return (
        await c.query(
          "SELECT id FROM aviation.snapshots WHERE migration_key=$1",
          [key],
        )
      ).rows[0].id as string;
    await c.query(
      `WITH f AS (SELECT value,ordinality FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY),
    results AS (INSERT INTO aviation.results SELECT $1,ordinality,value->'decision' FROM f)
    INSERT INTO aviation.feedback SELECT $1,ordinality,value-'decision' FROM f`,
      [id, JSON.stringify(s.feedback)],
    );
    await c.query(
      "INSERT INTO aviation.audit_log SELECT $1,ordinality,value FROM jsonb_array_elements_text($2::jsonb) WITH ORDINALITY",
      [id, JSON.stringify(s.audit)],
    );
    return id;
  });
}
export async function listSnapshots() {
  await initialize();
  return (
    await database().query(
      "SELECT id FROM aviation.snapshots ORDER BY created_at DESC,id DESC",
    )
  ).rows.map((r) => r.id as string);
}
export async function getSnapshot(
  id: string,
): Promise<StoredSnapshot | undefined> {
  await initialize();
  const db = database();
  const meta = (
    await db.query(
      "SELECT workspace,reviews,dataset,warnings FROM aviation.snapshots s JOIN aviation.datasets d ON d.id=s.dataset WHERE s.id=$1",
      [id],
    )
  ).rows[0];
  if (!meta) return;
  const records = await db.query(
    "SELECT original FROM aviation.records WHERE dataset=$1 ORDER BY ordinal",
    [meta.dataset],
  );
  const events = await db.query(
    "SELECT review,decision FROM aviation.feedback JOIN aviation.results USING(snapshot,ordinal) WHERE snapshot=$1 ORDER BY ordinal",
    [id],
  );
  const log = await db.query(
    "SELECT entry FROM aviation.audit_log WHERE snapshot=$1 ORDER BY ordinal",
    [id],
  );
  return {
    workspace: meta.workspace,
    reviews: meta.reviews,
    data: {
      warnings: meta.warnings,
      records: records.rows.map((r) => r.original),
    },
    feedback: events.rows.map((r) => ({ ...r.review, decision: r.decision })),
    audit: log.rows.map((r) => r.entry),
  };
}
