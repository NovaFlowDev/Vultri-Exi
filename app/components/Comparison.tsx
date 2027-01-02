import { useState } from "react";
import type { Feedback } from "../../lib/aviation/archive";
import { classes, version } from "../../lib/aviation/pairs";
type Result = {
  method: string;
  balancedAccuracy: number;
  pairs: {
    old: string;
    current: string;
    predicted: string;
    contributions: Record<string, number>;
  }[];
};
export default function Comparison({
  events,
  workspace,
}: {
  events: Feedback[];
  workspace: string;
}) {
  const latest = [
    ...new Map(
      events.map((f) => [
        JSON.stringify([f.decision.old, f.decision.current]),
        f,
      ]),
    ).values(),
  ];
  const counts = classes.map(
    (k) =>
      latest.filter(
        (f) =>
          f.label === k &&
          f.type === "real" &&
          f.engineer &&
          f.aircraft.every(Boolean),
      ).length,
  );
  const [models, set] = useState<Record<string, Result>>({});
  const [error, fail] = useState("");
  return (
    <section className="panel lab">
      <h2>{version} · Ordered rules</h2>
      <p>
        Rule explanations show source agreement, contradiction and missing
        evidence. Logistic regression uses linear SHAP and EBM shows additive
        term contributions to the predicted class.
      </p>
      {classes.map((k, i) => (
        <div key={k}>
          {k} · {counts[i]} / 200 engineer labels
        </div>
      ))}
      {counts.some((n) => n < 200) ? (
        <p>
          Training withheld. Only the latest labelled review per real pair with
          identified aircraft is eligible.
        </p>
      ) : (
        <>
          <p>
            Export the review and run{" "}
            <code>
              python research/train.py review.json &gt; comparison.json
            </code>{" "}
            with the research dependencies. Training and testing use separate
            aircraft.
          </p>
          <label>
            Load evaluation JSON
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                try {
                  const output = JSON.parse(await e.target.files![0].text());
                  if (
                    output.workspace !== workspace ||
                    !Object.values(
                      output.models as Record<string, Result>,
                    ).every(
                      (m) =>
                        typeof m.method === "string" &&
                        Number.isFinite(m.balancedAccuracy) &&
                        Array.isArray(m.pairs) &&
                        m.pairs.every(
                          (p) =>
                            typeof p.predicted === "string" &&
                            p.contributions &&
                            latest.some(
                              (f) =>
                                f.decision.old === p.old &&
                                f.decision.current === p.current,
                            ),
                        ),
                    )
                  )
                    throw Error();
                  set(output.models);
                  fail("");
                } catch {
                  set({});
                  fail("Invalid evaluation or mismatched workspace.");
                }
              }}
            />
          </label>
          <p role="alert">{error}</p>
          <div className="duo">
            {Object.entries(models).map(([name, m]) => (
              <article key={name}>
                <h2>{name}</h2>
                <p>
                  Held-out balanced accuracy {m.balancedAccuracy} · {m.method}
                </p>
                {m.pairs.map((p) => (
                  <details key={JSON.stringify([p.old, p.current])}>
                    <summary>
                      {p.old} → {p.current} · {p.predicted}
                    </summary>
                    <code>{JSON.stringify(p.contributions)}</code>
                    <p>
                      Rule evidence ·{" "}
                      {JSON.stringify(
                        latest.find(
                          (f) =>
                            f.decision.old === p.old &&
                            f.decision.current === p.current,
                        )?.decision.features,
                      )}
                    </p>
                  </details>
                ))}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
