import { extract } from "./extract";
import type { Report } from "./engine";

export function edges(r: Report) {
  const x = extract(r);
  const event = "Event · " + r.report_id;
  const defect = "Defect report · " + r.report_id;
  const rows: { from: string; to: string; source: string }[] = [];
  function link(from: string, kind: string, value: string) {
    if (value)
      rows.push({ from, to: kind + " · " + value, source: r.report_id });
  }
  link(event, "Aircraft", x.aircraft);
  link(event, "System ATA", x.ata);
  link(event, "Subsystem", x.subsystem);
  link(event, "Defect report", r.report_id);
  link(defect, "Component", x.component);
  link(defect, x.negated ? "Negated wording" : "Symptom", x.symptom);
  link(event, "Action", x.action);
  link(event, "History reference", x.history);
  return rows;
}
