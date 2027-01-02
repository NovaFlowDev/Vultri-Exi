import { useMemo } from "react";
import { summarize } from "../../lib/aviation/analytics";
import type { Report } from "../../lib/aviation/engine";
export default function Analytics({
  records,
  open,
}: {
  records: Report[];
  open: (pair: string[]) => void;
}) {
  const data = useMemo(() => summarize(records), [records]);
  return (
    <section className="panel lab">
      <div className="duo">
        {Object.entries({
          "Monthly reports": data.months,
          "Component frequency": data.components,
          "Symptom wording": data.symptoms,
          "Missing evidence": data.missing,
        }).map(([title, rows]) => {
          const max = Math.max(1, ...rows.map(([, n]) => n));
          return (
            <article key={title}>
              <h2>{title}</h2>
              {rows.slice(0, 20).map(([k, n]) => (
                <div className="line" key={k}>
                  <meter value={n} max={max} />
                  {k} · {n}
                </div>
              ))}
              {!rows.length && "None"}
              {rows.length > 20 && "Showing first 20"}
            </article>
          );
        })}
      </div>
      <h2>Unusually high report volume</h2>
      <p>
        Observed months above the upper quartile plus 1.5 interquartile ranges.{" "}
        {data.anomalies === null
          ? "Need four dated months."
          : data.anomalies.map(([k, v]) => k + " (" + v + ")").join(", ") ||
            "None detected."}
      </p>
      <h2>Potential recurrence intervals · {data.intervals.length}</h2>
      <p>
        Consecutive dated reports sharing aircraft, component, position and
        symptom. Open each pair for evidence.
      </p>
      {data.intervals.slice(0, 100).map((d) => (
        <button key={d.current} onClick={() => open([d.current, d.old])}>
          {d.old} → {d.current} · {d.days} days
        </button>
      ))}
      <h2>Component and symptom clusters · {data.clusters.length}</h2>
      {data.clusters.slice(0, 100).map(([k, rows]) => (
        <details key={k}>
          <summary>
            {k} · {rows.length} reports ·{" "}
            {new Set(rows.map((r) => r.aircraft).filter(Boolean)).size}{" "}
            identified aircraft
          </summary>
          {rows.slice(0, 100).map((r) => (
            <button key={r.report_id} onClick={() => open([r.report_id])}>
              {r.date || "Undated"} {r.aircraft} {r.report_id}
            </button>
          ))}
        </details>
      ))}
    </section>
  );
}
