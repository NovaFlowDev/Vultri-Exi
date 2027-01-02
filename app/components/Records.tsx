import { useMemo, useState } from "react";
import type { Analysis, Group } from "../../lib/aviation/engine";
import { matches } from "../../lib/aviation/review";
import {
  Aircraft,
  Chapter,
  Search,
  count,
  date,
  type Navigate,
} from "./common";
import { Icon } from "./Icon";

type Props = { analysis: Analysis; go: Navigate };

function indexGroups(analysis: Analysis) {
  const byId = new Map<string, Group>();
  for (const group of analysis.groups)
    for (const r of group.items) byId.set(r.report_id, group);
  return byId;
}

export function ReportLog({
  analysis,
  go,
  aircraft,
  tails,
  chapter,
}: Props & { aircraft?: string; tails: string[]; chapter?: string }) {
  const [tail, setTail] = useState(aircraft);
  const [query, search] = useState("");
  const [ata, set] = useState(chapter ?? "");
  const [limit, more] = useState(50);
  const index = useMemo(() => indexGroups(analysis), [analysis]);
  const records = analysis.reports.filter(
    (r) =>
      (!tail || r.aircraft === tail) &&
      (!ata || ata === r.ata) &&
      matches(r, query),
  );
  return (
    <section className="panel records-panel">
      <header className="tools">
        {tail && <Aircraft tails={tails} tail={tail} set={setTail} />}
        <Search query={query} search={search} />
        <Chapter analysis={analysis} ata={ata} set={set} />
        <small role="status">{count(records.length, "report")}</small>
      </header>
      <div
        className="table-scroll"
        role="region"
        aria-label="Maintenance reports"
        tabIndex={0}
      >
        <table className="report-log">
          <thead>
            <tr>
              <th>Date / Report ID</th>
              <th>Aircraft</th>
              <th>Component</th>
              <th>Original report</th>
              <th>Suggested symptom</th>
            </tr>
          </thead>
          <tbody>
            {records.slice(0, limit).map((r) => (
              <tr key={r.report_id}>
                <td>
                  {date(r.date, true)}
                  <small className="mono">{r.report_id}</small>
                  <small>
                    {r.source} / {r.type}
                  </small>
                  <button
                    className="link"
                    onClick={() => go("investigate", { pair: [r.report_id] })}
                  >
                    Investigate
                  </button>
                </td>
                <td data-label="Aircraft">
                  <span className="tail">{r.aircraft}</span>
                </td>
                <td data-label="Component">
                  {r.component}
                  <small>ATA {r.ata}</small>
                </td>
                <td>
                  <p className="source-text">{r.description}</p>
                  {r.action && (
                    <details>
                      <summary>Log note</summary>
                      <p className="source-text">{r.action}</p>
                    </details>
                  )}
                </td>
                <td data-label="Suggested symptom">
                  <button
                    className="link"
                    onClick={() =>
                      go("analysis", { group: index.get(r.report_id) })
                    }
                  >
                    <span className={r.family ? "inference" : "amber"}>
                      {r.family || "Unclassified"}
                    </span>
                    <Icon name="next" size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!records.length && (
          <p className="empty">No records match your search.</p>
        )}
        {records.length > limit && (
          <button className="link inset" onClick={() => more(limit + 50)}>
            Show more reports
          </button>
        )}
      </div>
    </section>
  );
}

export function Fleet({ analysis, go }: Props) {
  const [ata, set] = useState("");
  const [query, search] = useState("");
  const [limit, more] = useState(30);
  // Link back through source IDs rather than rebuilding the classifier's grouping key.
  const comparisons = useMemo(() => {
    const byId = indexGroups(analysis);
    return analysis.fleet.map((pattern) => {
      const groups = [...new Set(pattern.ids.map((id) => byId.get(id)!))];
      groups.sort((a, b) => a.aircraft.localeCompare(b.aircraft));
      return { ...pattern, groups };
    });
  }, [analysis]);
  const patterns = comparisons.filter(
    (p) =>
      (!ata || p.ata === ata) &&
      (!query ||
        p.groups.some((group) =>
          group.items.some((item) => matches(item, query)),
        )),
  );
  return (
    <section className="panel records-panel">
      <header className="tools">
        <Search query={query} search={search} />
        <Chapter analysis={analysis} ata={ata} set={set} />
        <small role="status">{count(patterns.length, "pattern")}</small>
      </header>
      <div
        className="fleet-list"
        role="region"
        aria-label="Fleet patterns"
        tabIndex={0}
      >
        <p className="inset muted">
          Across aircraft, the ATA chapter, component and suggested symptom
          match. Bars show each aircraft’s share of those reports. Select a bar
          to inspect the evidence.
        </p>
        {patterns.slice(0, limit).map((p) => (
          <article className="pattern" key={p.ids[0]}>
            <div>
              <small>
                ATA {p.ata} · {p.tails.length} aircraft ·{" "}
                {count(p.ids.length, "report")}
              </small>
              <h2>{p.component}</h2>
              <p className="inference">{p.family}</p>
            </div>
            <div className="bars">
              {p.groups.map((g) => (
                <button
                  key={g.aircraft}
                  onClick={() => go("analysis", { group: g })}
                >
                  <span className="tail">{g.aircraft}</span>
                  <span className="track">
                    <i
                      style={{
                        width: (g.items.length / p.ids.length) * 100 + "%",
                      }}
                    />
                  </span>
                  <b>{g.items.length}</b>
                </button>
              ))}
            </div>
          </article>
        ))}
        {!patterns.length && (
          <p className="empty">No cross-aircraft matches in this view.</p>
        )}
        {patterns.length > limit && (
          <button className="link inset" onClick={() => more(limit + 30)}>
            Show more patterns
          </button>
        )}
      </div>
    </section>
  );
}
