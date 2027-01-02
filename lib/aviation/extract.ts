import type { Report } from "./engine";
const abbreviations: Record<string, string> = {
  LH: "left",
  RH: "right",
  FWD: "forward",
  HYD: "hydraulic",
  ENG: "engine",
  INOP: "inoperative",
  INTMT: "intermittent",
  REPL: "replaced",
  PMP: "pump",
  VLV: "valve",
  LKG: "leaking",
  AFT: "aft",
};
const patterns = {
  registration: /\b(?:N[1-9]\d{0,4}[A-Z]{0,2}|[A-Z]{1,2}-[A-Z0-9]{3,5})\b/g,
  ata: /\bATA[ -]?\d{2}\b/gi,
  subsystem:
    /\b(?:hydraulic|hyd|pneumatic|fuel|electrical|cabin pressure|landing gear|flight control|air conditioning)\b/gi,
  component:
    /\b(?:pump|pmp|valve|vlv|display|light|latch|sensor|switch|filter|actuator|seal|engine|eng|hinge|fan|bracket)\b/gi,
  symptom:
    /\b(?:leak(?:s|ing|age)?|lkg|drip(?:s|ping)?|flicker(?:s|ing)?|crack(?:s|ed)?|inop(?:erative)?|noise|rattle|loose|stuck|jammed|vibration|overheat(?:ing)?|failed|failure)\b/gi,
  position:
    /\b(?:left|right|LH|RH|aft|forward|fwd|upper|lower|row \d+|no\.? \d+)\b/gi,
  negation:
    /\b(?:no(?!\.?\s*\d)|not|never|without|nil|denies|none|nff|absent)\b/gi,
  history:
    /\b(?:history|previous(?:ly)?|prior|historical|last week|again|repeated)\b/gi,
  action:
    /\b(?:replaced|repl|repaired|adjusted|cleaned|tightened|reset|rectified|overhauled|installed)\b/gi,
};
export function expand(text: string) {
  const spans: { start: number; end: number; value: string; kind: string }[] =
    [];
  const expanded = text.replace(/\b[A-Za-z]+\b/g, (word, start) => {
    const value = abbreviations[word.toUpperCase()];
    if (value)
      spans.push({
        start,
        end: start + word.length,
        value,
        kind: "abbreviation",
      });
    return value || word;
  });
  for (const [kind, re] of Object.entries(patterns))
    for (const m of text.matchAll(re)) {
      const start = m.index!;
      spans.push({
        kind,
        start,
        end: start + m[0].length,
        value: abbreviations[m[0].toUpperCase()] || m[0],
      });
    }
  return { expanded, spans: spans.sort((a, b) => a.start - b.start) };
}
const known = (s = "") =>
  /^(?:unknown|unk|n\/a|none|nil|null|-+)$/i.test(s.trim()) ? "" : s.trim();
export function extract(r: Report) {
  const description = expand(r.description),
    note = expand(r.action);
  const values = (kind: string) =>
    Array.from(
      new Set(
        description.spans
          .filter((x) => x.kind === kind)
          .map((x) => x.value.toLowerCase()),
      ),
    );
  const one = (kind: string) =>
    values(kind).length === 1 ? values(kind)[0] : "";
  const symptoms = new Set(
    values("symptom").map((s) =>
      s
        .replace(/^(leak|drip).*/, "leak")
        .replace(/^crack.*/, "crack")
        .replace(/^flicker.*/, "flicker")
        .replace(/^fail.*/, "failure"),
    ),
  );
  const actionText = [r.action, r.description].find(
    (t) =>
      t.match(patterns.action) &&
      !/\b(no|not|never|pending|planned|to be|previously|prior|history|recommend|will|requires?)\b/i.test(
        t,
      ),
  );

  const position =
    known(r.position) ||
    [
      ...new Set([
        ...expand(r.component)
          .spans.filter((s) => s.kind === "position")
          .map((s) => s.value.toLowerCase()),
        ...values("position"),
      ]),
    ].join(" ");
  return {
    description,
    note,
    aircraft: r.anonymous
      ? ""
      : (known(r.aircraft) || one("registration")).toUpperCase(),
    ata: known(r.ata) || one("ata").slice(-2),
    component: expand(
      known(r.component) || one("component"),
    ).expanded.toLowerCase(),
    subsystem: one("subsystem"),
    symptom: symptoms.size === 1 && !/\b(history of|previously|prior|historical|last week)\b/i.test(r.description) ? [...symptoms][0] : "",
    position: /\b(left|lh)\b/i.test(position) && /\b(right|rh)\b/i.test(position)
      ? "" : expand(position).expanded.toLowerCase(),
    negated: !!values("negation").length,
    history: values("history").join(", "),
    action: actionText || "",
    open:
      /^(open|deferred)$/i.test(r.status || "") ||
      (/\b(?:remains open|deferred|still open)\b/i.test(r.action+" "+r.description) &&
        !/\b(not|no|closed|resolved|cleared)\b/i.test(r.action+" "+r.description)),
  };
}
