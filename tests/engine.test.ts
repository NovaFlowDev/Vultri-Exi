import test from "node:test";
import { readReports } from "../lib/aviation/import";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csv, analyze, normalize, fields } from "../lib/aviation/engine";
import { classify } from "../lib/aviation/model";

const data = csv(readFileSync("public/synthetic-reports.csv", "utf8"));
const a = data[0],
  b = data[3];

test("default 30-day demo remains reproducible", () => {
  const result = analyze(data);
  assert.equal(data.length, 25);
  assert.equal(new Set(data.map((r) => r.aircraft)).size, 5);
  assert.equal(result.reports.length, 21);
  assert.equal(result.groups.filter((g) => g.kind === "repeat").length, 4);
  assert.equal(result.fleet.length, 4);
  assert.equal(result.groups[0].aircraft, "VX-204");
  assert.equal(result.groups[0].span, 16);
  assert.equal(result.groups[0].dates.length, 4);
  assert.equal(result.groups.flatMap((g) => g.items).length, 21);
});
test("six synthetic symptom types, no outside provider", () => {
  for (const [phrase, label] of [
    ["readout intermittently blanks", "Intermittent signal"],
    ["fluid leak at hose", "Fluid leak"],
    ["loud squealing noise", "Abnormal noise"],
    ["loose hinge", "Loose fitting"],
    ["small dent on panel", "Surface damage"],
    ["selector jammed", "Unresponsive control"],
  ])
    assert.equal(classify(phrase).family, label, phrase);
});
test("negation, normal checks, uncertain, and mixed wording stay separate", () => {
  for (const text of [
    "no flicker detected",
    "routine ground check",
    "normal operation",
    "temperature display",
    "loose screw and loud rattle",
    "previous leak resolved",
    "flickers and buzzing noise",
  ])
    assert.equal(classify(text).family, null, text);
  assert.equal(
    analyze([a, b].map((r) => ({ ...r, description: "No leak" }))).groups
      .length,
    2,
  );
});
test("unknown reports never disappear from results", () => {
  const result = analyze([{ ...a, description: "unrecognized terminology" }]);
  assert.equal(result.groups[0].kind, "manual");
  assert.equal(result.groups[0].items.length, 1);
});
test("action notes do not influence prediction", () => {
  assert.equal(
    analyze([{ ...a, action: "leaking fluid" }]).reports[0].family,
    "Intermittent signal",
  );
});
test("same aircraft, component, ATA and symptom required", () => {
  for (const change of [
    { aircraft: "TEST-8" },
    { component: "Right display" },
    { ata: "49" },
    { description: "loose mounting fastener" },
  ]) {
    assert.equal(analyze([a, { ...b, ...change }]).groups.length, 2);
  }
  assert.equal(
    analyze([a, { ...b, component: "cabin  TEMPERATURE display" }]).groups
      .length,
    1,
  );
});
test("one day with multiple report IDs is not counted as a repeat", () => {
  const g = analyze([a, { ...b, date: a.date }]).groups[0];
  assert.equal(g.items.length, 2);
  assert.equal(g.kind, "single");
});
test("duplicate ID collapses with warning, conflicting IDs block import", () => {
  assert.equal(analyze([a, a]).reports.length, 1);
  assert.equal(analyze([a, a]).warnings.length, 1);
  assert.throws(
    () => normalize([a, { ...a, date: "2026-05-30" }]),
    /Conflicting/,
  );
});
test("real dates, leap years, string fields and chapter format", () => {
  for (const change of [
    { date: "2026-02-29" },
    { date: "2026-18-17" },
    { report_id: "<a>" },
    { ata: 25 },
    { ata: "3" },
    { aircraft: "" },
    { description: " " },
    { component: "a".repeat(111) },
  ])
    assert.throws(() => analyze([{ ...a, ...change }]));
  assert.equal(analyze([{ ...a, date: "2024-02-29" }]).reports.length, 1);
});
test("time windows apply inclusive calendar days ending on newest report", () => {
  const result = analyze(
    [a, { ...b, date: "2026-06-24" }, { ...data[4], date: "2026-06-23" }],
    7,
  );
  assert.equal(result.start, "2026-06-24");
  assert.equal(result.reports.length, 2);
  assert.equal(analyze(data, 0).reports.length, 25);
  assert.equal(analyze(data, 90).reports.length, 25);
  assert.throws(() => analyze(data, -1));
  assert.deepEqual(analyze([...data].reverse()), analyze(data));
});
test("quoted CSV with embedded newlines, commas, double quotes, BOM and optional action", () => {
  const line =
    "\uFEFF" +
    fields.slice(0, 6).join(",") +
    '\r\nR1,2026-06-02,VX-1,21,display,"flickers, ""intermittently""\r\nonsite"';
  assert.equal(
    analyze(csv(line)).reports[0].description,
    'flickers, "intermittently"\r\nonsite',
  );
});
test("rejects partial, empty, oversized or malformed files", () => {
  for (const text of [
    "",
    "a,b,c",
    fields.join(",") + "\n1,2",
    fields.join(",") + '\n"open',
    fields.join(",") + '\n"ab"x',
    "a".repeat(2000001),
  ])
    assert.throws(() => analyze(csv(text)));
  assert.throws(() => analyze(new Array(5001).fill(a)));
});
test("fleet comparison keeps tail evidence separate", () => {
  const result = analyze([a, { ...b, aircraft: "VX-111" }]);
  assert.equal(result.fleet.length, 1);
  assert.equal(result.fleet[0].tails.length, 2);
  assert.equal(
    result.groups.every((g) => g.kind === "single"),
    true,
  );
});
test("source imports preserve whitespace, reject schema drift and isolate ASRS", () => {
  assert.equal(
    readReports(
      '[{"report_id":"A","description":"  a  "}]',
      "JSON",
      "test",
      "real",
    ).records[0].description,
    "  a  ",
  );
  assert.throws(() =>
    readReports("date,description\nx,y", "FAA", "test", "real"),
  );
  assert.equal(
    readReports("ACN 123456\nN12345", "ASRS", "set", "real").records[0]
      .aircraft,
    "",
  );
});
import { extract } from "../lib/aviation/extract";
test("expanded text links to the source and anonymous tails stay empty", () => {
  const r = {
    ...normalize([a]).records[0],
    aircraft: "",
    component: "",
    ata: "",
    description: "N123AB ATA 29 LH HYD PMP LKG",
    action: "REPL seal",
  };
  const x = extract(r);
  assert.equal(x.aircraft, "N123AB");
  assert.equal(x.symptom, "leak");
  assert.equal(x.component, "pump");
  assert.equal(x.action, r.action);
  assert.equal(
    r.description.slice(
      x.description.spans[2].start,
      x.description.spans[2].end,
    ),
    "LH",
  );
  assert.equal(extract({ ...r, anonymous: true }).aircraft, "");
});
import { earlier, rank } from "../lib/aviation/search";
test("only strict predecessors participate in rank fusion", () => {
  const r = normalize([a]).records[0];
  assert.equal(
    earlier(
      [r, { ...r, report_id: "Z" }, { ...r, date: "", report_id: "Y" }],
      r,
    ).length,
    0,
  );
  const h = rank(
    "leak",
    ["noise", "leak"],
    [
      [1, 0],
      [0, 1],
      [1, 0],
    ],
  );
  assert.equal(h[0].i, 1);
  assert.equal(h[0].rrf, 2 / 61);
});
import { compare } from "../lib/aviation/pairs";
test("pair precedence, missing evidence and calendar boundary", () => {
  const old = {
    ...normalize([a]).records[0],
    date: "2025-01-01",
    component: "pump",
    description: "LH pump leak",
    action: "Replaced pump",
    source: "test",
    event_id: "X",
  };
  const now = { ...old, date: "2025-01-31", report_id: "NEW", event_id: "" };
  assert.equal(compare(old, now).label, "potentially recurring");
  assert.equal(compare(old, { ...now, date: "2025-02-01" }).abstain, true);
  assert.equal(compare({ ...old, status: "open" }, now).label, "continuing");
  assert.equal(
    compare(old, { ...now, description: "LH no leak" }).label,
    "unrelated",
  );
  assert.equal(
    compare(old, { ...now, description: "RH leak" }).label,
    "unrelated",
  );
  assert.equal(compare(old, { ...now, description: "no leak" }).abstain, true);
  assert.equal(
    compare(old, { ...now, event_id: "X", description: "no leak" }).label,
    "duplicate",
  );
  assert.throws(() => compare(now, old));
});
import Investigation from "../app/components/Investigation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
test("investigation renders traceable rule evidence", () => {
  const html = renderToStaticMarkup(
    createElement(Investigation, { records: normalize([a, b]).records }),
  );
  assert.match(html, /historical-rules/);
  assert.match(html, /Feature contributions/);
});
import { edges } from "../lib/aviation/graph";
test("graph edges cite source and cannot attach anonymous aircraft", () => {
  const r = normalize([a]).records[0];
  const links = edges({
    ...r,
    anonymous: true,
    description: "N123AB prior LH pump leak",
  });
  assert.ok(
    links.every(
      (x) => x.source === r.report_id && !x.to.startsWith("Aircraft"),
    ),
  );
  assert.ok(links.some((x) => x.to.startsWith("History")));
});
import { summarize } from "../lib/aviation/analytics";
test("analytics excludes anonymous history and synopsis index", () => {
  const r = readReports(
    "ACN: 123456\nSynopsis\nReport Narratives\nACN: 123456\nLH pump leak",
    "ASRS",
    "set",
    "real",
  );
  assert.equal(r.records.length, 1);
  assert.equal(summarize(r.records).intervals.length, 0);
  assert.equal(summarize(r.records).anomalies, null);
});
import { History } from "../app/components/Feedback";
import Comparison from "../app/components/Comparison";
test("feedback preserves rule outcome separately and withholds untrained scores", () => {
  const [current, old] = normalize([a, b]).records;
  const decision = compare(old, current);
  const events = [
    {
      decision,
      action: "Reject",
      engineer: "test",
      time: "test",
      note: "<source>",
      aircraft: [old.aircraft, current.aircraft],
      type: "excluded",
    },
  ];
  const html = renderToStaticMarkup(createElement(History, { events }));
  assert.ok(
    html.includes(decision.version) &&
      html.includes("&lt;source&gt;") &&
      html.includes("Reject"),
  );
  assert.match(
    renderToStaticMarkup(
      createElement(Comparison, { events, workspace: "demo" }),
    ),
    /Training withheld/,
  );
});
import "fake-indexeddb/auto";
import { archive, restore, snapshots } from "../lib/aviation/archive";
test("nine-store archive is append-only and restores source text and review state", async (t) => {
  const saved = new Map<string, unknown>();
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string, init: RequestInit) => {
      const id = new URL(input, "http://localhost").searchParams.get("id");
      if (init.method === "POST") {
        const key = crypto.randomUUID();
        saved.set(key, JSON.parse(String(init.body)).snapshot);
        return Response.json({ id: key });
      }
      return Response.json(id ? saved.get(id) : { ids: [...saved.keys()] });
    },
  );
  const data = normalize([a, b]);
  const snapshot = {
    workspace: "test",
    data,
    reviews: new Map(),
    audit: ["first"],
    feedback: [],
  };
  const id = await archive(snapshot);
  snapshot.audit.push("second");
  const next = await archive(snapshot);
  assert.notEqual(id, next);
  assert.ok((await snapshots()).includes(id));
  assert.deepEqual((await restore(id)).audit, ["first"]);
  assert.deepEqual(await restore(next), snapshot);
});
test("round-trip imports retain source boundaries and reject future dates", () => {
  const pdf = readReports(
    "ASRS Database Report Set\nACN: 123456\nN123AB pump leak",
    "PDF",
    "upsets.pdf",
    "real",
  );
  const again = readReports(JSON.stringify(pdf), "JSON", "export.json", "real");
  assert.equal(extract(again.records[0]).aircraft, "");
  assert.equal(again.records[0].source, pdf.records[0].source);
  assert.throws(() => normalize([{ ...a, date: "2999-01-01" }]), /Future/);
  const [row] = normalize(
    [{ ...a, aircraft: "UNKNOWN", description: "LH RH pump leak" }],
    true,
  ).records;
  assert.equal(row.aircraft, "");
  assert.equal(extract(row).position, "");
});
