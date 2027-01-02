import type { Assessment } from "./review";
import type { Snapshot } from "./archive";
import { normalize, ValidationError } from "./engine";
import { classes } from "./pairs";
import { labels } from "./review";

export type StoredSnapshot = Omit<Snapshot, "reviews"> & {
  reviews: Array<[string, Assessment]>;
};
export function serialize(s: Snapshot): StoredSnapshot {
  return { ...s, reviews: [...s.reviews] };
}
function strings(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}
function invalid(): never {
  throw new ValidationError("Invalid snapshot or missing evidence.");
}
export function validated(input: unknown): StoredSnapshot {
  const s = input as StoredSnapshot;
  if (
    !s ||
    typeof s.workspace !== "string" ||
    !s.workspace.trim() ||
    !strings(s.audit) ||
    !strings(s.data?.warnings) ||
    !Array.isArray(s.feedback) ||
    !Array.isArray(s.reviews)
  )
    invalid();
  const { records, warnings } = normalize(s.data.records, true);
  if (warnings.length) invalid();
  const ids = new Set(records.map((r) => r.report_id));
  const seen = new Set<string>();
  for (const pair of s.reviews) {
    if (!Array.isArray(pair) || pair.length !== 2) invalid();
    const [key, r] = pair;
    if (
      !r ||
      !strings(r.ids) ||
      !r.ids.length ||
      !r.ids.every((id) => ids.has(id)) ||
      key !== JSON.stringify([...r.ids].sort()) ||
      seen.has(key) ||
      typeof r.note !== "string" ||
      typeof r.flag !== "boolean" ||
      !labels.includes(r.label) ||
      !strings(r.window) ||
      r.window.length !== 2
    )
      invalid();
    seen.add(key);
  }
  const dates = new Map(records.map((r) => [r.report_id, r.date]));
  for (const f of s.feedback) {
    const d = f?.decision;
    if (
      !d ||
      !dates.get(d.old) ||
      !dates.get(d.current) ||
      dates.get(d.old)! >= dates.get(d.current)! ||
      !strings([
        f.engineer,
        f.time,
        f.action,
        f.note,
        f.type,
        d.version,
        d.counterfactual,
      ]) ||
      !strings(f.aircraft) ||
      !strings(d.support) ||
      !strings(d.missing) ||
      !strings(d.conflict) ||
      !classes.includes(d.label) ||
      (f.label !== undefined && !classes.includes(f.label)) ||
      !Number.isFinite(d.days) ||
      typeof d.abstain !== "boolean" ||
      !d.features ||
      typeof d.features !== "object" ||
      !Object.values(d.features).every(Number.isFinite)
    )
      invalid();
  }
  return {
    workspace: s.workspace,
    data: { records, warnings: s.data.warnings },
    audit: s.audit,
    feedback: s.feedback,
    reviews: s.reviews,
  };
}
export function unpack(s: StoredSnapshot): Snapshot {
  return { ...s, reviews: new Map(s.reviews) };
}

// Earlier review exports stored assessments as values and included the full records array.
export function fromExport(input: unknown): Snapshot {
  const x = input as StoredSnapshot & {
    records: unknown;
    assessments: StoredSnapshot["reviews"][number][1][];
    analysis?: { warnings: string[] };
  };
  if (!x || !Array.isArray(x.assessments)) invalid();
  return unpack(
    validated({
      ...x,
      data: { records: x.records, warnings: x.analysis?.warnings ?? [] },
      reviews: x.assessments.map((a) => [JSON.stringify([...a.ids].sort()), a]),
    }),
  );
}
