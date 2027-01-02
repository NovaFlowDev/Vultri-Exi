import { useMemo, useState } from "react";
import { edges } from "../../lib/aviation/graph";
import type { Report } from "../../lib/aviation/engine";
import { Highlight } from "./Investigation";

export default function Graph({
  records,
  open,
}: {
  records: Report[];
  open: (id: string) => void;
}) {
  const { nodes, sources } = useMemo(() => {
    const nodes = new Map<string, Map<string, Set<string>>>();
    const sources = new Map(records.map((r) => [r.report_id, r]));
    for (const r of records)
      for (const { from, to, source } of edges(r)) {
        for (const [a, b] of [
          [from, to],
          [to, from],
        ]) {
          if (!nodes.has(a)) nodes.set(a, new Map());
          const links = nodes.get(a)!;
          if (!links.has(b)) links.set(b, new Set());
          links.get(b)!.add(source);
        }
      }
    return { nodes, sources };
  }, [records]);
  const [focus, set] = useState("Event · " + records[0].report_id);
  const [filter, find] = useState("");
  const [limit, more] = useState(30);
  function move(node: string) {
    set(node);
    find("");
    more(30);
  }
  const links = Array.from(nodes.get(focus)!);
  return (
    <section className="panel lab">
      <label>
        Find a node
        <input
          type="search"
          value={filter}
          onChange={(e) => find(e.target.value)}
        />
      </label>
      {filter && (
        <div className="line">
          {[...nodes.keys()]
            .filter((k) => k.toLowerCase().includes(filter.toLowerCase()))
            .slice(0, 30)
            .map((k) => (
              <button key={k} onClick={() => move(k)}>
                {k}
              </button>
            ))}
        </div>
      )}
      <h2>
        {focus} · {links.length} connections
      </h2>
      {links.slice(0, limit).map(([neighbor, ids]) => (
        <article key={focus + neighbor}>
          <button onClick={() => move(neighbor)}>↳ {neighbor}</button>
          <details>
            <summary>Source evidence ({ids.size})</summary>
            {[...ids].map((id) => {
              const r = sources.get(id)!;
              return (
                <div key={id}>
                  <small>
                    {r.source} · {r.date}
                  </small>
                  <Highlight text={r.description} />
                  <Highlight text={r.action} />
                  <button onClick={() => open(id)}>Investigate {id}</button>
                </div>
              );
            })}
          </details>
        </article>
      ))}
      {limit < links.length && (
        <button onClick={() => more(limit + 30)}>Show more connections</button>
      )}
    </section>
  );
}
