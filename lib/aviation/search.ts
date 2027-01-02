import { expand } from "./extract";
import type { Report } from "./engine";
const tokens = (s: string) =>
  s.toLowerCase().match(/[a-z0-9]+/g) || ([] as string[]);
export const documentText = (r: Report) =>
  expand([r.component, r.description].join(" ")).expanded;
export function earlier(records: Report[], query: Report) {
  return records.filter(
    (r) => r.date && r.date < query.date && r.report_id !== query.report_id,
  );
}
export function rank(query: string, docs: string[], vectors?: number[][]) {
  const terms = [...new Set(tokens(query))];
  const rows = docs.map(tokens);
  const avg = rows.reduce((a, b) => a + b.length, 0) / rows.length || 1;
  const weights = terms.map((t) =>
    Math.log(
      (rows.length + 1) / (0.5 + rows.filter((row) => row.includes(t)).length),
    ),
  );
  const hits = rows.map((row, i) => {
    const tf = new Map<string, number>();
    row.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    const bm25 = terms.reduce((sum, t, k) => {
      const f = tf.get(t) || 0;
      return (
        sum +
        (weights[k] * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * row.length) / avg))
      );
    }, 0);
    const cosine = vectors
      ? vectors[0].reduce((s, v, k) => s + v * vectors[i + 1][k], 0)
      : null;
    return { i, bm25, cosine, rrf: 0 };
  });
  for (const key of ["bm25", "cosine"] as const) {
    hits
      .filter((h) => h[key] !== null && (key === "cosine" || h.bm25 > 0))
      .sort((a, b) => b[key]! - a[key]!)
      .forEach((h, i) => (h.rrf += 1 / (61 + i)));
  }
  return hits.filter((h) => h.rrf).sort((a, b) => b.rrf - a.rrf);
}
