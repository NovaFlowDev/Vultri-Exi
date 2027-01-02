import { csv, normalize, ValidationError, type Report } from "./engine";
export function readReports(
  text: string,
  format: string,
  source: string,
  type: Report["type"],
) {
  let rows: unknown;
  if (format==="PDF" && /ASRS Database Report Set|^ACN\s*:?\s*\d{5,}/im.test(text)) format="ASRS";
  const anonymous = format === "ASRS" || format === "Zenodo";
  if (format === "JSON") {
    const parsed = JSON.parse(text);
    rows = Array.isArray(parsed) ? parsed : parsed?.records;
  }
  else if (format === "ASRS" || format === "PDF") {
    const body = text.split(/^Report Narratives\s*$/im).pop()!;
    const parts = anonymous
      ? body.split(/(?=^ACN\s*:?\s*\d{5,})/im).filter((x) => /^ACN/i.test(x))
      : [text];
    rows = (parts.length ? parts : [text]).map((description, i) => ({
      report_id:
        (anonymous && description.match(/^ACN\s*:?\s*(\d+)/i)?.[1]) ||
        "PDF-" + (i + 1),
      description,
    }));
  } else if (format === "CSV") rows = csv(text);
  else {
    const faa = format === "FAA";
    const keys = faa
      ? "operatorcontrolnumber difficultydate registrynnumber jasccode componentname partname discrepancy componentlocation partlocation"
      : "ident problem problem_part location action";
    rows = csv(text, true).map((r, i) => {
      if (
        keys.split(" ").some((k) => !Object.prototype.hasOwnProperty.call(r, k))
      )
        throw new ValidationError(
          "Unrecognized " + format + " headers. Mapping stopped.",
        );
      if (!faa)
        return {
          report_id: "ZEN-" + (r.ident || i + 1),
          description: r.problem,
          component: r.problem_part,
          position: r.location,
          action: r.action,
        };
      const d = r.difficultydate.trim().split(/[ T]/)[0];
      const date = d.replace(/^(\d\d?)\/(\d\d?)\/(\d{4})$/, (_, m, day, y) =>
        [y, m.padStart(2, "0"), day.padStart(2, "0")].join("-"),
      );
      const reg = r.registrynnumber.trim().toUpperCase();
      return {
        report_id: "SDR-" + (i + 1),
        event_id: r.operatorcontrolnumber,
        date,
        aircraft: /^N?[1-9]\d{0,4}[A-Z]{0,2}$/.test(reg)
          ? "N" + reg.replace(/^N/, "")
          : "",
        component: r.componentname.trim() || r.partname,
        position: r.componentlocation || r.partlocation,
        description: r.discrepancy,
      };
    });
  }
  if (!Array.isArray(rows))
    throw new ValidationError("Expected an array of reports.");
  return normalize(
    rows.map((r) => ({
      ...r,
      source: format==="JSON" && typeof r?.source==="string" && r.source ? r.source : format + " / " + source,
      type: format==="JSON" && ["synthetic","manual"].includes(r?.type) ? r.type : type,
      anonymous: anonymous || r?.anonymous===true || /^ASRS\s*\//i.test(r?.source||""),
    })),
    true,
  );
}
