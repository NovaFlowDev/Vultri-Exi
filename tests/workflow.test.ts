import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { POST } from "../app/api/scan/route";
import { POST as operation } from "../app/api/[operation]/route";
import { analyzeDataset, csv, normalize, MAX_BYTES } from "../lib/aviation/engine";
import {
  assess,
  exportReview,
  filterGroups,
  groupId,
  matches,
  validateReviews,
} from "../lib/aviation/review";
import Workspace from "../app/components/Workspace";
import AnalysisView from "../app/components/Analysis";

const sample = readFileSync("public/synthetic-reports.csv", "utf8");
const data = normalize(csv(sample));
const result = analyzeDataset(data, 30);
const first = result.groups[0];

function post(body: string, op = "scan", headers = {}) {
  const request = new Request("http://localhost/api/" + op, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json", ...headers },
  });
  return op === "scan" ? POST(request) : operation(request, { params: Promise.resolve({ operation: op }) });
}

test("scan API returns original analysis and handles invalid requests", async () => {
  const res = await post(JSON.stringify({ reports: data.records, days: 30 }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), result);
  for (const [body, status] of [
    ["{}", 422],
    ["null", 422],
    ["not json", 400],
    ["x".repeat(MAX_BYTES + 1), 413],
    [JSON.stringify({ reports: data.records, days: "7" }), 422],
  ] as const) {
    const response = await post(body);
    assert.equal(response.status, status);
    assert.ok((await response.json()).code);
  }
  assert.equal((await post("{}", "scan", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("{}", "scan", { origin: "https://example.invalid" })).status, 403);
  const host = "127.0.0.1:3000";
  assert.equal(
    (await post(JSON.stringify({ csv: sample }), "validate", { host, origin: "http://" + host })).status,
    200,
  );
  assert.equal((await post("{}", "validate", { host, origin: "http://127.0.0.1:3001" })).status, 403);
  assert.equal((await post("{}", "missing")).status, 404);
});

test("review filters, evidence, source search, fleet and native rendering", () => {
  const markup = renderToStaticMarkup(createElement(Workspace, { demo: data }));
  assert.match(markup, /VX-204/);
  assert.match(markup, /Cabin temperature display/);
  assert.equal(first.items.length, 4);
  assert.ok(first.items[0].terms.includes("disappears"));
  const filtered = (q: string) => filterGroups(result.groups, new Map(), "all", q, "");
  assert.equal(filtered("VX-316")[0].aircraft, "VX-316");
  assert.equal(filterGroups(result.groups, new Map(), "manual", "", "").length, 2);
  assert.equal(filtered("no-match-here").length, 0);
  assert.equal(result.reports.filter((r) => matches(r, "mr-1084")).length, 1);
  assert.equal(result.reports.filter((r) => matches(r, "no-match-here")).length, 0);
  for (const p of result.fleet)
    for (const id of p.ids) assert.ok(result.groups.some((g) => g.items.some((r) => r.report_id === id)));
});

test("review notes and flags track exact source IDs across changing windows and export", () => {
  const reviews = assess(
    first,
    result,
    { flag: true, label: "Separate events", note: "Review of demo" },
    new Map(),
  );
  const week = analyzeDataset(data, 7);
  assert.ok(week.groups.every((g) => !reviews.has(groupId(g))));
  const review = exportReview("synthetic", data, week, reviews);
  assert.equal(review.analysis.days, 7);
  assert.equal(review.sessionEvidence.length, 4);
  assert.equal(review.assessments[0].note, "Review of demo");
  assert.equal(review.assessments[0].flag, true);
  assert.deepEqual(validateReviews(data, review.assessments), reviews);
  assert.equal(reviews.get(groupId(analyzeDataset(data, 30).groups[0]))?.label, "Separate events");
  const clear = assess(first, result, { flag: false }, reviews);
  assert.equal(filterGroups(result.groups, clear, "flag", "", "").length, 0);
  assert.equal(clear.get(groupId(first))?.note, "Review of demo");
});

test("invalid replacement is rejected and imported markup is escaped", () => {
  assert.throws(() => normalize(csv("bad")));
  assert.equal(data.records.length, 25);
  const imported = normalize(
    csv("report_id,date,aircraft,ata,component,description\nNEW,2026-04-19,VX-8,25,<foo>,loose hinge <b>"),
  );
  // Imports open the evidence view. Single entries do not populate the dashboard's repeat table.
  const markup = renderToStaticMarkup(
    createElement(AnalysisView, {
      analysis: analyzeDataset(imported, 30),
      view: "analysis",
      reviews: new Map(),
      save: () => {},
    }),
  );
  assert.match(markup, /&lt;foo&gt;/);
  assert.match(markup, /loose hinge &lt;b&gt;/);
  assert.doesNotMatch(markup, /<foo>/);
  assert.equal(imported.records[0].description, "loose hinge <b>");
});

test("validation, recurrence, fleet, history and export use the same source evidence", async () => {
  const body = JSON.stringify({ csv: sample });
  assert.deepEqual(await (await post(body, "validate")).json(), data);
  assert.deepEqual(
    (await (await post(body, "recurring")).json()).groups,
    result.groups.filter((g) => g.kind === "repeat"),
  );
  assert.deepEqual((await (await post(body, "fleet")).json()).fleet, result.fleet);
  const history = await post(JSON.stringify({ csv: sample, aircraft: "vx-204" }), "history");
  assert.deepEqual(
    (await history.json()).reports,
    result.reports.filter((r) => r.aircraft === "VX-204"),
  );
  assert.equal((await post(body, "history")).status, 422);
  const decisions = assess(first, result, { flag: true, note: "saved" }, new Map());
  const assessments = [...decisions.values()];
  const response = await post(JSON.stringify({ csv: sample, assessments, days: 7 }), "export");
  assert.match(response.headers.get("content-disposition") ?? "", /attachment/);
  const output = await response.json();
  assert.equal(output.sessionEvidence.length, 4);
  assert.equal(output.assessments[0].note, "saved");
  assert.equal(output.analysis.reports.length, 7);
  assessments[0].ids = ["NONEXISTENT"];
  assert.equal((await post(JSON.stringify({ csv: sample, assessments }), "export")).status, 422);
});
