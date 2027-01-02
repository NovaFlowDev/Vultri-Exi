import { extract } from "./extract";
import { compare, type Decision } from "./pairs";
import type { Report } from "./engine";

export function summarize(records: Report[]) {
  const months = new Map<string, number>(),
    components = new Map<string, number>(),
    symptoms = new Map<string, number>(),
    missing = new Map<string, number>();
  const clusters = new Map<string, Report[]>(),
    previous = new Map<string, Report>();
  const intervals: Decision[] = [];
  function count(map: Map<string, number>, value: string) {
    map.set(value, (map.get(value) || 0) + 1);
  }
  for (const r of [...records].sort((a, b) => a.date.localeCompare(b.date))) {
    const x = extract(r);
    count(months, r.date.slice(0, 7) || "Undated");
    count(components, x.component || "Unknown");
    count(symptoms, x.symptom || "Unknown");
    for (const [field, v] of Object.entries({
      date: r.date,
      aircraft: x.aircraft,
      component: x.component,
      symptom: x.symptom,
      position: x.position,
      ata: x.ata,
    }))
      if (!v) count(missing, field);
    if (!x.component || !x.symptom || x.negated) continue;
    const key = x.component + " / " + x.symptom;
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key)!.push(r);
    if (!r.date || !x.aircraft || !x.position) continue;
    const id = JSON.stringify([x.aircraft, key, x.position]);
    const prior = previous.get(id);
    if (prior && prior.date < r.date) {
      const d = compare(prior, r);
      if (d.label === "potentially recurring") intervals.push(d);
    }
    previous.set(id, r);
  }
  const ordered = (m: Map<string, number>) =>
    [...m].sort((a, b) => b[1] - a[1]);
  const values = [...months]
    .filter(([k]) => k !== "Undated")
    .map(([, v]) => v)
    .sort((a, b) => a - b);
  const q1 = values[Math.floor(values.length * 0.25)],
    q3 = values[Math.floor(values.length * 0.75)];
  return {
    months: [...months],
    components: ordered(components),
    symptoms: ordered(symptoms),
    missing: ordered(missing),
    intervals,
    clusters: [...clusters]
      .filter(([, rows]) => rows.length > 1)
      .sort((a, b) => b[1].length - a[1].length),
    anomalies:
      values.length < 4
        ? null
        : [...months].filter(
            ([k, v]) => k !== "Undated" && v > q3 + 1.5 * (q3 - q1),
          ),
  };
}
