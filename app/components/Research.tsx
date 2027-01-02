import { useState } from "react";
import type { Report } from "../../lib/aviation/engine";
import { documentText, earlier, rank } from "../../lib/aviation/search";
import { expand } from "../../lib/aviation/extract";

export default function Research({
  records,
  open,
}: {
  records: Report[];
  open: (pair: string[]) => void;
}) {
  const [current, setCurrent] = useState(records[0]);
  const [text, setText] = useState("");
  const [message, notice] = useState("");
  const [hits, setHits] = useState<ReturnType<typeof rank>>([]);
  const [busy, wait] = useState(false);
  const prior = earlier(records, current);
  async function search() {
    wait(true);
    notice("Encoding earlier reports locally…");
    setHits([]);
    const query = text.trim() ? expand(text).expanded : documentText(current);
    const docs = prior.map(documentText);
    try {
      const vectors: number[][] = [];
      const items = [query, ...docs];
      for (let i = 0; i < items.length; i += 512) {
        const response = await fetch("/api/encode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            items.slice(i, i + 512).map((t) => t.slice(0, 3000)),
          ),
        });
        if (!response.ok) throw Error();
        vectors.push(...(await response.json()));
      }
      setHits(rank(query, docs, vectors));
      notice("BM25 + all-MiniLM-L6-v2 · reciprocal rank fusion (k = 60)");
    } catch {
      setHits(rank(query, docs));
      notice("Local encoder unavailable · BM25 only");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel lab">
      <label>
        Reference report
        <select
          disabled={busy}
          value={current.report_id}
          onChange={(e) => {
            setCurrent(records.find((r) => r.report_id === e.target.value)!);
            setHits([]);
            notice("");
          }}
        >
          {records.map((r) => (
            <option key={r.report_id} value={r.report_id}>
              {r.date || "Unknown date"} · {r.report_id} · {r.aircraft}
            </option>
          ))}
        </select>
      </label>
      <p>{current.description}</p>
      <label>
        Optional search terms
        <input
          disabled={busy}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setHits([]);
            notice("");
          }}
        />
      </label>
      <button
        className="primary"
        disabled={busy || !prior.length}
        onClick={search}
      >
        Search {prior.length} earlier reports
      </button>
      <p role="status">
        {message ||
          (!prior.length ? "No strictly earlier dated evidence." : "")}
      </p>
      {hits.slice(0, 100).map((h) => (
        <article key={h.i}>
          <strong>
            {prior[h.i].date} · {prior[h.i].report_id}
          </strong>
          <p>{prior[h.i].description}</p>
          <code>
            BM25 {h.bm25.toFixed(3)}{" "}
            {h.cosine !== null &&
              " · cosine " + h.cosine.toFixed(3) + " · RRF " + h.rrf.toFixed(5)}
          </code>
          <button
            onClick={() => open([current.report_id, prior[h.i].report_id])}
          >
            Investigate pair
          </button>
        </article>
      ))}
    </section>
  );
}
