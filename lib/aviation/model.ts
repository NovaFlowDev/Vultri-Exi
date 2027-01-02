/* Offline demonstration model. All phrases are synthetic, not approved terminology.
 Multinomial naive Bayes uses uniform priors and Laplace smoothing. */
const training = {
  "Intermittent signal": [
    "display blanks intermittently then returns",
    "indication flickers on and off",
    "readout cuts out briefly then recovers",
    "intermittent indication dropout",
    "display flickering at intervals",
    "signal drops out momentarily and returns",
    "indication briefly disappears then reappears",
    "intermittent blank screen",
    "flicker observed on readout and light flickers",
    "digits blink intermittently",
  ],
  "Fluid leak": [
    "traces of fluid leakage",
    "slow drip from fitting",
    "damp patch with visible seepage",
    "leaking fluid at joint",
    "fluid stain and wet streak on panel",
    "seal weeping fluid",
    "fresh droplets below coupling",
    "fluid leak at connection",
    "wet spot with drips",
    "fluid seeping near fitting",
  ],
  "Abnormal noise": [
    "unusual rattling noise",
    "persistent high pitched whine",
    "buzzing noise heard",
    "rattle heard near vent",
    "loud hum",
    "squealing sound reported",
    "grinding noise heard",
    "unusual rumbling sound",
    "audible buzzing sound",
    "rattles during operation",
  ],
  "Surface damage": [
    "visible crack in cover",
    "hairline fracture in housing",
    "scratches across surface",
    "chipped edge on panel",
    "surface appears scratched",
    "dented corner",
    "covers cracked at edge",
    "small dent on cover",
    "paint chipped on housing",
    "split panel edge",
  ],
  "Loose fitting": [
    "loose mounting fastener",
    "excessive play at hinge",
    "handle feels loose",
    "mounting screw backing out",
    "fitting moves freely",
    "fasteners found loose",
    "noticeable movement at bracket",
    "excess play on mount",
    "unsecured trim fitting",
    "wobbly bracket",
  ],
  "Unresponsive control": [
    "switch unresponsive when pressed",
    "indicator remains inoperative",
    "fails to respond to input",
    "stuck in position",
    "button unresponsive to input",
    "control will not activate",
    "selector jammed",
    "button fails to operate",
    "inoperative control button",
    "input unresponsive",
  ],
};
const stop = new Set(
  "an the near on and during not from then with was when appears feels observed at below found reported to for after will does off out in same small visible only unusual".split(
    " ",
  ),
);
const words = (text: string) =>
  (text.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !stop.has(w));
const vocabulary = new Set<string>();
const classes = Object.entries(training).map(([name, sentences]) => {
  const counts = new Map<string, number>();
  const tokens = sentences.flatMap(words);
  for (const t of tokens) {
    vocabulary.add(t);
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return { name: name as Family, counts, total: tokens.length };
});
export function classify(text: string): Classification {
  const unknown = (reason: string): Classification => ({
    family: null,
    terms: [],
    reason,
  });
  if (
    /\b(no|none|without|negative|denies|not|never|cannot|couldn't|wasn't|isn't|didn't|unable|nil|normal|nff|absent|resolved|rectified|repaired|serviceable|satisfactory|history|historical|prior|previous|check only)\b/i.test(
      text,
    )
  )
    return unknown("Possible negation, history or status language");
  const tokens = words(text).filter((w) => vocabulary.has(w));
  const contextOnly = new Set(
    "display readout indication signal screen panel edge fitting cover surface housing mounting mount bracket input button control switch position selector handle hinge operation joint digits coupling intervals remains fastener screw hinge report connection corner momentarily briefly control nearby feels movement heard".split(
      " ",
    ),
  );
  if (!tokens.some((t) => !contextOnly.has(t)))
    return unknown("No recognized symptom wording");
  const ranked = classes
    .map((c) => {
      const score = tokens.reduce(
        (v, t) =>
          v +
          Math.log((1 + (c.counts.get(t) || 0)) / (c.total + vocabulary.size)),
        0,
      );
      return { c, score };
    })
    .sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  const terms = [...new Set(tokens.filter((t) => winner.c.counts.has(t)))];
  const weak = winner.score - ranked[1].score < Math.log(2.5);
  const mixed = ranked
    .slice(1)
    .some(({ c }) =>
      tokens.some(
        (t) => !winner.c.counts.has(t) && (c.counts.get(t) || 0) >= 2,
      ),
    );
  if (weak || mixed || !terms.length) return unknown("Mixed or weak wording");
  return { family: winner.c.name, terms, reason: "Local text classifier" };
}
export const version = "synthetic-mnb-1.0";
export type Family = keyof typeof training;
export type Classification = {
  family: Family | null;
  terms: string[];
  reason: string;
};
