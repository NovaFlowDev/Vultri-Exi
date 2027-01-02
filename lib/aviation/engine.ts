import { classify, version, type Classification, type Family } from "./model";

export const fields = [
  "report_id",
  "date",
  "aircraft",
  "ata",
  "component",
  "description",
  "action",
] as const;
export const MAX_BYTES = 2_000_000;
export const windows = [7, 30, 90, 0] as const;
export type Days = (typeof windows)[number];
export type Report = Record<(typeof fields)[number], string> & {
  source?: string;
  type?: "real" | "synthetic" | "manual";
  position?: string;
  status?: string;
  anonymous?: boolean;
  event_id?: string;
};
export type Finding = Report & Classification;
export type Group = Pick<Report, "aircraft" | "ata" | "component"> & {
  key: string;
  family: Family | null;
  items: Finding[];
  dates: string[];
  span: number;
  kind: "manual" | "single" | "repeat";
};
export type FleetPattern = Pick<Report, "ata" | "component"> & {
  family: Family;
  tails: string[];
  ids: string[];
};
export type Dataset = { records: Report[]; warnings: string[] };
export type Analysis = ReturnType<typeof analyze>;

export class ValidationError extends Error {}
function fail(reason: string): never {
  throw new ValidationError(reason);
}
export function csv(text: string, external = false): Record<string, string>[] {
  if (
    typeof text !== "string" ||
    new TextEncoder().encode(text).length > (external ? 80000000 : MAX_BYTES)
  )
    fail("Choose a UTF-8 CSV up to 2 MB.");
  text = text.replace(/^\uFEFF/, "");
  const lines: string[][] = [];
  let row: string[] = [],
    value = "",
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === "," || ch === "\n" || ch === "\r") {
      row.push(value);
      value = "";
      closed = false;
      if (row.length > 150)
        fail("Too many fields. Use quotes around text containing commas.");
      if (ch !== ",") {
        if (row.some(Boolean) || row.length > 1) lines.push(row);
        row = [];
      }
      if (lines.length > 100001) fail("Limit the file to 5,000 reports.");
    } else if (closed) {
      if (!/[ \t]/.test(ch))
        fail("Unexpected characters after a quoted field.");
    } else if (ch === '"') {
      if (value.trim()) fail("Unexpected quote inside an unquoted field.");
      value = "";
      quoted = true;
    } else value += ch;
  }
  if (quoted) fail("Unclosed quotation mark in the CSV.");
  const header = (lines.shift() || []).map((s) => s.trim().toLowerCase());
  if (
    new Set(header).size !== header.length ||
    (!external && fields.slice(0, 6).some((f) => !header.includes(f))) ||
    (!external &&
      header.some(
        (f) => ![...fields, "position", "status", "event_id"].includes(f),
      ))
  )
    fail("Use these column names, with action optional: " + fields.join(", "));
  return lines.map((line, i) => {
    if (line.length !== header.length)
      fail(
        "Record " +
          (i + 1) +
          " has a different number of fields from its header.",
      );
    return Object.fromEntries(header.map((h, n) => [h, line[n]]));
  });
}

const lengths = {
  report_id: 48,
  aircraft: 48,
  ata: 48,
  date: 48,
  component: 110,
  description: 1800,
  action: 1400,
};

export function normalize(input: unknown, partial = false): Dataset {
  if (
    !Array.isArray(input) ||
    !input.length ||
    input.length > (partial ? 100000 : 5000)
  )
    fail(partial?"Supply 1 to 100,000 reports.":"Supply 1 to 5,000 reports.");
  const ids = new Map<string, Report>();
  const warnings: string[] = [];
  input.forEach((item: unknown, index) => {
    const prefix = "Record " + (index + 1) + " — ";
    if (!item || typeof item !== "object" || Array.isArray(item))
      fail(prefix + "Expected a report.");
    const r = {} as Report;
    for (const f of fields) {
      const value =
        (item as Record<string, unknown>)[f] ??
        (partial || f === "action" ? "" : null);
      if (
        typeof value !== "string" ||
        (!value.trim() &&
          (partial ? ["description", "report_id"].includes(f) : f !== "action"))
      )
        fail(prefix + "Missing or invalid " + f + ". Supply text.");
      if (
        value.length >
        (partial && ["description", "action"].includes(f) ? 500000 : lengths[f])
      )
        fail(prefix + f + " exceeds the length limit.");
      r[f] = f === "description" || f === "action" ? value : value.trim();
    }
    const extra = item as Report;
    for (const k of ["status", "position", "event_id", "source"] as const)
      if (typeof extra[k] === "string") r[k] = extra[k];
    if (extra.type && ["real", "synthetic", "manual"].includes(extra.type))
      r.type = extra.type;
    if (extra.anonymous === true) {
      r.anonymous = true;
      r.aircraft = "";
    }
    if(partial){
      for(const key of ["aircraft","component","ata","date","event_id"] as const)
        if(/^(unknown|none|unk|n\/a|nil|null|-+)$/i.test(r[key]?.trim()||""))r[key]="";
    }
    if (r.date > new Date().toISOString().slice(0, 10))
      fail(prefix + "Future dates are excluded.");
    if (
      (!partial || r.date) &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
        !Number.isFinite(Date.parse(r.date)) ||
        new Date(r.date).toISOString().slice(0, 10) !== r.date)
    )
      fail(prefix + "Use a real date in YYYY-MM-DD format.");
    if ((!partial || r.ata) && !/^\d{2}$/.test(r.ata))
      fail(prefix + "Use a two-digit ATA chapter.");
    for (const f of ["aircraft", "report_id"] as const) {
      if (partial && !r[f]) continue;
      if (!/^[a-z0-9][a-z0-9._/-]{0,47}$/i.test(r[f]))
        fail(prefix + "Invalid " + f + " identifier.");
      r[f] = r[f].toUpperCase();
    }
    r.component = r.component.replace(/\s+/g, " ");
    const prior = ids.get(r.report_id);
    if (prior) {
      if (JSON.stringify(prior) !== JSON.stringify(r))
        fail(prefix + "Conflicting report ID " + r.report_id + ".");
      warnings.push("Ignored duplicate ID " + r.report_id + ".");
    } else ids.set(r.report_id, r);
  });
  const records = [...ids.values()].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.report_id.localeCompare(b.report_id),
  );
  return { records, warnings };
}

export function analyze(input: unknown, days: unknown = 30) {
  if (!windows.some((d) => d === days)) fail("Use 7, 30, 90, or 0 (all) days.");
  return analyzeDataset(normalize(input), days as Days);
}

// Windows end on the latest supplied report, independent of the computer clock.
export function analyzeDataset({ records, warnings }: Dataset, days: Days) {
  const end = records[0].date;
  const start =
    days && end
      ? new Date(
          Math.max(
            Date.parse("0000-01-01"),
            Date.parse(end) - (days - 1) * 86400000,
          ),
        )
          .toISOString()
          .slice(0, 10)
      : records[records.length - 1].date;
  const reports = records
    .filter((r) => r.date >= start)
    .map((r) => ({ ...r, ...classify(r.description) }));
  const sets = new Map<string, Group>();
  const patterns = new Map<
    string,
    Omit<FleetPattern, "tails"> & { tails: Set<string> }
  >();
  for (const r of reports) {
    const { aircraft, ata, component, family, report_id } = r;
    // Unclassified records must remain isolated, even if their other fields agree.
    const key = JSON.stringify([
      aircraft,
      ata,
      component.toLowerCase(),
      family,
      family && aircraft && component && r.date ? null : report_id,
    ]);
    let group = sets.get(key);
    if (!group) {
      group = {
        key,
        aircraft,
        ata,
        component,
        family,
        items: [],
        dates: [],
        span: 0,
        kind: family ? "single" : "manual",
      };
      sets.set(key, group);
    }
    group.items.push(r);
    if (group.dates[group.dates.length - 1] !== r.date)
      group.dates.push(r.date);
    if (!family || !aircraft || !component || !r.date) continue;
    if (group.dates.length > 1) {
      group.kind = "repeat";
      group.span = (Date.parse(group.dates[0]) - Date.parse(r.date)) / 86400000;
    }
    const pk = JSON.stringify([ata, component.toLowerCase(), family]);
    let pattern = patterns.get(pk);
    if (!pattern) {
      pattern = { ata, component, family, tails: new Set(), ids: [] };
      patterns.set(pk, pattern);
    }
    pattern.tails.add(aircraft);
    pattern.ids.push(report_id);
  }
  const groups = [...sets.values()].sort(
    (a, b) =>
      b.dates.length - a.dates.length ||
      b.dates[0].localeCompare(a.dates[0]) ||
      a.key.localeCompare(b.key),
  );
  const fleet = [...patterns.values()]
    .filter((p) => p.tails.size > 1)
    .map((p) => ({ ...p, tails: [...p.tails].sort() }))
    .sort(
      (a, b) => b.tails.length - a.tails.length || b.ids.length - a.ids.length,
    );
  return {
    model: version,
    days,
    start,
    end,
    uniqueRecords: records.length,
    warnings,
    reports,
    groups,
    fleet,
    notice:
      "Research prototype. Report similarity is not a diagnosis or a measure of risk. No inspection, dispatch, or airworthiness decisions.",
  };
}
