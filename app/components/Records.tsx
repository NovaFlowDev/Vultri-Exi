import { useMemo, useState } from "react";
import type { Analysis, Group } from "../../lib/aviation/engine";
import { matches } from "../../lib/aviation/review";
import { Aircraft, Chapter, Search, count, date, type Navigate } from "./common";
import { Icon } from "./Icon";

type Props = { analysis: Analysis; go: Navigate };

export function ReportLog({ analysis, go, aircraft, tails, chapter }: Props & { aircraft?: string; tails: string[]; chapter?: string }) {
  const [tail, setTail] = useState(aircraft);
  const [query, search] = useState("");
  const [ata, set] = useState(chapter ?? "");
  const [limit, more] = useState(50);
  const index = useMemo(() => {
    const map = new Map<string, Group>();
    for (const g of analysis.groups) for (const r of g.items) map.set(r.report_id, g);
    return map;
  },[analysis]);
  const records = analysis.reports.filter(r => (!tail || r.aircraft === tail) && (!ata || ata === r.ata) && matches(r, query));
  return <section className="panel">
    <header className="tools">
      {tail && <Aircraft tails={tails} tail={tail} set={setTail} />}
      <Search query={query} search={search} />
      <Chapter analysis={analysis} ata={ata} set={set} />
      <small role="status">{count(records.length, "report")}</small>
    </header>
    <div className="table-scroll">
      <table className="report-log">
        <thead><tr><th>Date / Report ID</th><th>Aircraft</th><th>Component</th><th>Original report</th><th>Suggested symptom</th></tr></thead>
        <tbody>{records.slice(0,limit).map(r => <tr key={r.report_id}>
          <td>{date(r.date,true)}<small className="mono">{r.report_id}</small></td>
          <td className="mono">{r.aircraft}</td>
          <td>{r.component}<small>ATA {r.ata}</small></td>
          <td><p className="source-text">{r.description}</p>{r.action && <details><summary>Log note</summary><p className="source-text">{r.action}</p></details>}</td>
          <td><button className="link" onClick={() => go("analysis",{group:index.get(r.report_id)})}>{r.family || "Unclassified"}<Icon name="next" size={14}/></button></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!records.length && <p className="empty">No records match your search.</p>}
    {records.length > limit && <button className="link inset" onClick={() => more(limit+50)}>Show more reports</button>}
  </section>;
}

export function Fleet({ analysis, go }: Props) {
  const [ata, set] = useState("");
  const [query, search] = useState("");
  const [limit, more] = useState(30);
  const byTail = useMemo(() => new Map(analysis.groups.map(g => [g.key,g])),[analysis]);
  const patterns = analysis.fleet.filter(p => (!ata || p.ata === ata) &&
    [p.component,p.family,p.ata,...p.tails,...p.ids].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="panel">
    <header className="tools"><Search query={query} search={search} /><Chapter analysis={analysis} ata={ata} set={set} />
      <small role="status">{count(patterns.length,"pattern")}</small></header>
    <p className="inset muted">Across aircraft, the ATA chapter, component and suggested symptom match. Bars show each aircraft’s share of those reports. Select a bar to inspect the evidence.</p>
    {patterns.slice(0,limit).map(p => <article className="pattern" key={p.ids[0]}>
      <div><small>ATA {p.ata} · {p.tails.length} aircraft · {count(p.ids.length,"report")}</small>
        <h2>{p.component}</h2><p>{p.family}</p></div>
      <div className="bars">{p.tails.map(aircraft => {
        const g = byTail.get(JSON.stringify([aircraft,p.ata,p.component.toLowerCase(),p.family,null]))!;
        return <button key={aircraft} onClick={() => go("analysis",{group:g})}>
          {aircraft}<span><i style={{width: g.items.length/p.ids.length*100+"%"}} /></span><b>{g.items.length}</b>
        </button>;
      })}</div>
    </article>)}
    {!patterns.length && <p className="empty">No cross-aircraft matches in this view.</p>}
    {patterns.length > limit && <button className="link inset" onClick={() => more(limit+30)}>Show more patterns</button>}
  </section>;
}
