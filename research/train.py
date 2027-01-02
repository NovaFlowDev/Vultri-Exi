"""Offline evaluation on explicitly confirmed pair reviews from one exported workspace."""
import json
import sys
from collections import Counter
from pathlib import Path

LABELS = ["duplicate", "insufficient evidence", "unrelated", "continuing", "potentially recurring"]


def eligible(events):
    latest = {}
    for event in events:
        pair = event["decision"]
        latest[pair["old"], pair["current"]] = event
    rows = [r for r in latest.values() if r.get("engineer") and r.get("label") in LABELS
            and all(r["aircraft"]) and r["type"] == "real"]
    counts = Counter(r["label"] for r in rows)
    if any(counts[label] < 200 for label in LABELS):
        raise ValueError("Need 200 unique real engineer-labelled pairs per class with known aircraft")
    return rows


def evaluate(rows):
    import numpy as np
    import shap
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import balanced_accuracy_score
    from sklearn.model_selection import GroupShuffleSplit
    from interpret.glassbox import ExplainableBoostingClassifier
    import sklearn
    import interpret

    # Keep connected aircraft together, including pairs spanning two aircraft.
    parent = {}
    def root(a):
        while parent.setdefault(a, a) != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b in (row["aircraft"] for row in rows):
        parent[root(a)] = root(b)
    groups = [root(row["aircraft"][0]) for row in rows]
    keys = sorted(rows[0]["decision"]["features"])
    X = np.array([[row["decision"]["features"][k] for k in keys] for row in rows])
    y = np.array([row["label"] for row in rows])
    for train, test in GroupShuffleSplit(100, test_size=.2, random_state=42).split(X, y, groups):
        if len(set(y[train])) == len(set(y[test])) == len(LABELS):
            break
    else:
        raise ValueError("No disjoint aircraft split covering all classes")
    result = {}
    for name, model in [("Logistic Regression "+sklearn.__version__, LogisticRegression(max_iter=2000)),
                        ("EBM "+interpret.__version__, ExplainableBoostingClassifier(interactions=0, n_jobs=1))]:
        model.fit(X[train], y[train])
        pred = model.predict(X[test])
        linear = isinstance(model, LogisticRegression)
        if linear:
            contributions = shap.LinearExplainer(model, X[train]).shap_values(X[test])
        else:
            contributions = model.eval_terms(X[test])
        result[name] = dict(balancedAccuracy=balanced_accuracy_score(y[test], pred),
                            method="Linear SHAP" if linear else "EBM additive terms",
                            pairs=[dict(old=rows[i]["decision"]["old"], current=rows[i]["decision"]["current"],
                                        predicted=p, contributions=dict(zip(keys, values[:,list(model.classes_).index(p)].tolist())))
                                   for i,p,values in zip(test,pred,contributions)])
    return result


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    print(json.dumps(dict(workspace=data["workspace"], models=evaluate(eligible(data["feedback"])))))
