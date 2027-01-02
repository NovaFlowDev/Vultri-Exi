import { extract } from "./extract";
import type { Report } from "./engine";
export const classes = [
  "duplicate",
  "insufficient evidence",
  "unrelated",
  "continuing",
  "potentially recurring",
] as const;
export type Label = (typeof classes)[number];
export const version = "historical-rules-1.0";
export function compare(old: Report, current: Report) {
  if (
    !old.date ||
    old.date >= current.date ||
    old.report_id === current.report_id
  )
    throw Error("Strictly earlier record required");
  const a = extract(old),
    b = extract(current);
  const days = (Date.parse(current.date) - Date.parse(old.date)) / 86400000;
  const support: string[] = [],
    conflict: string[] = [],
    missing: string[] = [];
  const duplicate =
    !!old.event_id?.trim() &&
    old.event_id === current.event_id &&
    !!old.source &&
    old.source === current.source;
  const features: Record<string, number> = { days, duplicate: +duplicate };
  for (const key of ["aircraft", "component", "position", "symptom"] as const) {
    const state = !a[key] || !b[key] ? 0 : a[key] === b[key] ? 1 : -1;
    features[key] = state;
    if (!state) missing.push(key);
    else if (state === 1) support.push(key + " = " + a[key]);
    else conflict.push(key + " " + a[key] + " vs " + b[key]);
  }
  const negated = a.negated || b.negated;
  Object.assign(features, {
    negated: +negated,
    open: +a.open,
    action: +!!a.action,
  });
  if (negated) conflict.push("Negated wording");
  if (duplicate) support.push("Shared source event ID");
  if (a.open) support.push("Earlier defect open or deferred");
  if (a.action) support.push("Earlier corrective action recorded");
  let label: Label = "insufficient evidence";
  if (duplicate) label = "duplicate";
  else if (!missing.length) {
    if (conflict.length) label = "unrelated";
    else if (a.open) label = "continuing";
    else if (a.action && days <= 30) label = "potentially recurring";
    else if (!a.action)
      missing.push("Earlier disposition or corrective action");
    else conflict.push("Outside 30 days");
  }
  const counterfactual = duplicate
    ? "Without the shared event identifier, the remaining evidence would determine the class."
    : missing.length
      ? "If the missing fields were documented, the rules could check for conflicts and continuity."
      : label === "unrelated"
        ? "Without these conflicts, classification would depend on earlier status and action."
        : label === "continuing"
          ? "Without open status, a documented action and return within 30 days would suggest potential recurrence."
          : label === "potentially recurring"
            ? "A return after day 30 would leave insufficient evidence."
            : "A return within 30 days would suggest potential recurrence.";
  return {
    old: old.report_id,
    current: current.report_id,
    days,
    label,
    abstain: label === "insufficient evidence",
    support,
    conflict,
    missing,
    features,
    counterfactual,
    version,
  };
}
export type Decision = ReturnType<typeof compare>;
