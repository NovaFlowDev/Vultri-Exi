import { useState, type ReactNode } from "react";
import { extract, expand } from "../../lib/aviation/extract";
import { compare, type Decision } from "../../lib/aviation/pairs";
import { earlier } from "../../lib/aviation/search";
import type { Report } from "../../lib/aviation/engine";

export function Highlight({ text }: { text: string }) {
  const { spans } = expand(text);
  let offset = 0;
  const parts: ReactNode[] = [];
  for (const span of spans) {
    if (span.start < offset) continue;
    parts.push(
      text.slice(offset, span.start),
      <mark key={span.start} title={span.kind + " · " + span.value}>
        {text.slice(span.start, span.end)}
      </mark>,
    );
    offset = span.end;
  }
  return (
    <p className="source">
      {parts}
      {text.slice(offset)}
    </p>
  );
}
function Evidence({ r }: { r: Report }) {
  const x = extract(r);
  return (
    <article>
      <small>
        {r.source} · {r.type}
      </small>
      <h2>
        {r.report_id} · {r.date || "Unknown date"}
      </h2>
      <Highlight text={r.description} />
      <Highlight text={r.action} />
      <details>
        <summary>Expanded wording and offsets</summary>
        {[x.description, x.note].map((field, i) => (
          <div key={i}>
            <p>{field.expanded}</p>
            {field.spans.map((s) => (
              <code key={s.start + s.kind}>
                {s.kind} [{s.start},{s.end}) {s.value} ·{" "}
              </code>
            ))}
          </div>
        ))}
      </details>
      {Object.entries(x)
        .filter(([, v]) => typeof v === "string")
        .map(([k, v]) => (
          <div key={k}>
            <b>{k}</b> {String(v) || "Unknown"}
          </div>
        ))}
    </article>
  );
}
export default function Investigation({
  records,
  initial,
  controls,
}: {
  records: Report[];
  initial?: string[];
  controls?: (d: Decision, a: Report, b: Report) => ReactNode;
}) {
  const [id, set] = useState(initial?.[0]);
  const [prior, choose] = useState(initial?.[1]);
  const b = records.find((r) => r.report_id === id) || records[0];
  const options = earlier(records, b);
  const a =
    options.find((r) => r.report_id === prior) ||
    options.find(
      (r) =>
        b.aircraft && r.aircraft === b.aircraft && r.component === b.component,
    ) ||
    options[0];
  const d = a && compare(a, b);
  const list = (rows: Report[]) =>
    rows.map((r) => (
      <option key={r.report_id} value={r.report_id}>
        {r.date} · {r.report_id} · {r.aircraft} · {r.component}
      </option>
    ));
  return (
    <section className="panel lab">
      <div className="duo">
        <label>
          Earlier event
          <select
            disabled={!a}
            value={a?.report_id || ""}
            onChange={(e) => choose(e.target.value)}
          >
            {list(options)}
          </select>
        </label>
        <label>
          Reference event
          <select
            value={b.report_id}
            onChange={(e) => {
              set(e.target.value);
              choose(undefined);
            }}
          >
            {list(records)}
          </select>
        </label>
      </div>
      <div className="duo">
        {a ? <Evidence r={a} /> : <p>No strictly earlier dated report.</p>}
        <Evidence r={b} />
      </div>
      {d && (
        <>
          <small>
            {a.date} → {d.days} days → {b.date} · {d.version}
          </small>
          <h2>
            {d.label} {d.abstain && "· Abstained"}
          </h2>
          {Object.entries({
            Supporting: d.support,
            Conflicting: d.conflict,
            Missing: d.missing,
          }).map(([key, values]) => (
            <div key={key}>
              <b>{key}</b> {values.join(" · ") || "None identified"}
            </div>
          ))}
          <p>{d.counterfactual}</p>
          <details>
            <summary>Feature contributions to the rule</summary>
            <p>
              Matching fields contribute agreement (+1), conflicts (−1),
              unknowns (0). Flags show presence. Rules run in order without
              summing these values.
            </p>
            {Object.entries(d.features).map(([k, v]) => (
              <code key={k}>
                {k} {v} ·{" "}
              </code>
            ))}
          </details>
          {controls?.(d, a, b)}
        </>
      )}
    </section>
  );
}
