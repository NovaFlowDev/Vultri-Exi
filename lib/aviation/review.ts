import {
  type Analysis,
  type Dataset,
  type Group,
  type Finding,
  ValidationError,
  analyzeDataset,
  windows,
} from "./engine";

export const labels = [
  "Pending",
  "Possibly related",
  "Separate events",
  "More context needed",
  "Reviewed",
] as const;
export type Assessment = {
  flag: boolean;
  note: string;
  label: (typeof labels)[number];
  ids: string[];
  window: [string, string];
};
export type Reviews = Map<string, Assessment>;
export type Filter = "all" | "repeat" | "manual" | "flag";
export type Source = "synthetic" | "imported";

export function groupId(group: Group) {
  return JSON.stringify(group.items.map((item) => item.report_id).sort());
}

export function assess(
  group: Group,
  analysis: Analysis,
  patch: Partial<Pick<Assessment, "label" | "note" | "flag">>,
  reviews: Reviews,
) {
  const key = groupId(group);
  return new Map(reviews).set(key, {
    flag: false,
    label: "Pending",
    note: "",
    ...reviews.get(key),
    ...patch,
    ids: group.items.map((r) => r.report_id),
    window: [analysis.start, analysis.end],
  });
}

export function matches(report: Finding, query: string) {
  return Object.values(report)
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}

export function filterGroups(
  groups: Group[],
  reviews: Reviews,
  filter: Filter,
  query: string,
  ata: string,
) {
  const flagged = (g: Group) => !!reviews.get(groupId(g))?.flag;
  return groups
    .filter(
      (g) =>
        (!ata || g.ata === ata) &&
        (filter === "flag"
          ? flagged(g)
          : filter === "all" || g.kind === filter) &&
        (!query || g.items.some((r) => matches(r, query))),
    )
    .sort((a, b) => Number(flagged(b)) - Number(flagged(a)));
}

export function exportReview(
  dataset: Source,
  data: Dataset,
  analysis: Analysis,
  reviews: Reviews,
) {
  const assessments = [...reviews.values()];
  const ids = new Set(assessments.flatMap((review) => review.ids));
  return {
    researchOnly: true,
    dataset,
    exported: new Date().toISOString(),
    analysis,
    assessments,
    coverage:
      "Full active time window including filtered groups, plus all session assessments.",
    sessionEvidence: data.records.filter((r) => ids.has(r.report_id)),
  };
}

// External callers cannot attach a decision to an arbitrary subset of a group.
export function validateReviews(data: Dataset, input: unknown): Reviews {
  const reviews: Reviews = new Map();
  if (input === undefined) return reviews;
  if (
    !Array.isArray(input) ||
    input.length > windows.length * data.records.length
  )
    throw new ValidationError("Invalid assessments.");
  if (!input.length) return reviews;
  const valid = new Set<string>();
  for (const days of windows) {
    const analysis = analyzeDataset(data, days);
    for (const group of analysis.groups)
      valid.add(
        JSON.stringify([[analysis.start, analysis.end], groupId(group)]),
      );
  }
  for (const item of input) {
    if (
      !item ||
      !Array.isArray(item.ids) ||
      !item.ids.every((id: unknown) => typeof id === "string") ||
      !Array.isArray(item.window) ||
      item.window.length !== 2 ||
      !item.window.every((date: unknown) => typeof date === "string") ||
      typeof item.flag !== "boolean" ||
      !labels.includes(item.label) ||
      typeof item.note !== "string" ||
      item.note.length > 1600
    )
      throw new ValidationError("Invalid assessment fields.");
    const key = JSON.stringify([...item.ids].sort());
    if (reviews.has(key) || !valid.has(JSON.stringify([item.window, key])))
      throw new ValidationError(
        "Assessment does not match a unique group and window.",
      );
    reviews.set(key, {
      ids: item.ids,
      window: item.window,
      note: item.note,
      flag: item.flag,
      label: item.label,
    });
  }
  return reviews;
}
