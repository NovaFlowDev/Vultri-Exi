import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { browserSnapshots, copyBrowserSnapshot } from "../lib/aviation/legacy";
import {
  serialize,
  validated,
  fromExport,
  unpack,
} from "../lib/aviation/snapshot";
import { normalize, analyzeDataset } from "../lib/aviation/engine";
import { assess, exportReview } from "../lib/aviation/review";
import { compare } from "../lib/aviation/pairs";
import { GET, POST } from "../app/api/snapshots/route";
import type { Snapshot } from "../lib/aviation/archive";

const first = {
  date: "2025-01-01",
  aircraft: "VX-123",
  description: "  LH pump leak\r\n  ",
  action: "Replaced pump",
  report_id: "OLD",
  ata: "29",
  component: "pump",
  source: "test",
  type: "synthetic",
};
const data = normalize([
  first,
  { ...first, date: "2025-01-14", report_id: "NEW", action: "" },
]);
const analysis = analyzeDataset(data, 0);
const decision = compare(data.records[1], data.records[0]);
const snapshot: Snapshot = {
  data,
  workspace: "test-copy",
  audit: ["first", "second"],
  reviews: assess(
    analysis.groups[0],
    analysis,
    { note: "original", flag: true },
    new Map(),
  ),
  feedback: [
    {
      decision,
      action: "Reject",
      time: "2025-02-03",
      engineer: "test",
      note: "test only",
      aircraft: ["VX-123", "VX-123"],
      type: "excluded",
    },
  ],
};
const url = "http://localhost:3000/api/snapshots";
const headers = {
  "content-type": "application/json",
  "x-aviation-archive": "1",
};
function post(body: unknown) {
  return POST(
    new Request(url, { method: "POST", headers, body: JSON.stringify(body) }),
  );
}
test("export migration preserves review maps, evidence and decisions", () => {
  const review = exportReview("imported", data, analysis, snapshot.reviews);
  const x = fromExport({
    ...review,
    records: data.records,
    workspace: snapshot.workspace,
    feedback: snapshot.feedback,
    audit: snapshot.audit,
  });
  assert.deepEqual(x, snapshot);
  assert.throws(() =>
    validated({ ...serialize(snapshot), reviews: [["missing", {}]] }),
  );
  assert.throws(() =>
    validated({
      ...serialize(snapshot),
      feedback: [
        { ...snapshot.feedback[0], decision: { ...decision, current: "X" } },
      ],
    }),
  );
});
test("archive routes reject cross-origin traffic and malformed snapshots before database access", async () => {
  assert.equal(
    (
      await GET(
        new Request(url, {
          headers: { ...headers, origin: "https://elsewhere.example" },
        }),
      )
    ).status,
    403,
  );
  assert.equal((await GET(new Request(url))).status, 403);
  assert.equal((await post({ snapshot: {} })).status, 422);
});
test("browser migration is read-only and retains originals on upload failure and retry", async (t) => {
  assert.deepEqual(await browserSnapshots(), []);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("vult-exi-aviation", 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      d.createObjectStore("records").add(
        { workspace: snapshot.workspace, data },
        "old-id",
      );
      d.createObjectStore("feedback").add(
        { feedback: snapshot.feedback, reviews: snapshot.reviews },
        "old-id",
      );
      d.createObjectStore("audit_log").add(snapshot.audit, "old-id");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  assert.deepEqual(await browserSnapshots(), ["old-id"]);
  let attempt = 0;
  t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.equal(body.origin, "indexeddb:old-id");
    assert.deepEqual(unpack(validated(body.snapshot)), snapshot);
    return attempt++ === 0
      ? new Response(null, { status: 503 })
      : Response.json({ id: "server-id" });
  });
  await assert.rejects(copyBrowserSnapshot("old-id"));
  assert.equal(await copyBrowserSnapshot("old-id"), "server-id");
  assert.deepEqual(await browserSnapshots(), ["old-id"]);
});

if (process.env.AVIATION_TEST_PG === "1")
  test("PostgreSQL transaction, migration retry, immutable snapshots and precise restore", async () => {
    if (
      process.env.PGDATABASE !== "vult_exi_aviation_test" ||
      process.env.DATABASE_URL
    )
      throw Error("Use a dedicated test database");
    const payload = {
      snapshot: serialize(snapshot),
      origin: "indexeddb:" + crypto.randomUUID(),
    };
    const [left, right] = await Promise.all([post(payload), post(payload)]);
    assert.equal(left.status, 201);
    const { id } = await left.json();
    assert.equal((await right.json()).id, id);
    const manual = await post({
      snapshot: serialize({ ...snapshot, audit: ["another"] }),
    });
    assert.notEqual((await manual.json()).id, id);
    const restored = await GET(
      new Request(url + "?id=" + encodeURIComponent(id), { headers }),
    );
    assert.deepEqual(unpack(await restored.json()), snapshot);
    const list = async () =>
      (await (await GET(new Request(url, { headers }))).json()).ids;
    const before = await list();
    assert.ok(before.includes(id));
    const invalid = await post({
      snapshot: {
        ...payload.snapshot,
        audit: ["bad\\u0000value".replace("\\u0000", String.fromCharCode(0))],
      },
    });
    assert.notEqual(invalid.status, 201);
    assert.deepEqual(await list(), before);
  });
