import argparse
import hashlib
import json
import os
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
from sklearn import metrics as m
from sklearn.calibration import calibration_curve
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .features import F, K, prepare


def split(df):
    test = df[df.code_presentation.eq("2014J")]
    val = df[df.code_presentation.eq("2013J") & ~df.id_student.isin(test.id_student)]
    train = df[
        df.code_presentation.eq("2013B")
        & ~df.id_student.isin(pd.concat([val, test]).id_student)
    ]
    return train, val, test


def assess(y, p, t):
    label = p >= t
    return {
        "accuracy": m.accuracy_score(y, label),
        "precision": m.precision_score(y, label, zero_division=0),
        "recall": m.recall_score(y, label),
        "f1": m.f1_score(y, label),
        "balanced_accuracy": m.balanced_accuracy_score(y, label),
        "roc_auc": m.roc_auc_score(y, p),
        "average_precision": m.average_precision_score(y, p),
        "brier": m.brier_score_loss(y, p),
        "confusion": m.confusion_matrix(y, label).tolist(),
        "workload": float(label.mean()),
    }


def curve(x, y):
    idx = np.linspace(0, len(x) - 1, min(100, len(x)), dtype=int)
    return np.column_stack([x[idx], y[idx]]).tolist()


def band(p, t):
    return "High" if p >= t else "Moderate" if p >= t / 2 else "Low"


def action(row):
    if row["missed"] > 0:
        return "Offer help with overdue work"
    if row["recent_clicks"] == 0:
        return "Check in about learning access"
    if row["recent_clicks"] < row["prior_clicks"]:
        return "Discuss the recent engagement decline"
    return "Review progress with the learner"


def train(args):
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    df, overview = prepare(args.data, args.day)
    cache = Path("data/processed")
    cache.mkdir(parents=True, exist_ok=True)
    df.to_pickle(cache / f"day{args.day}.pkl.gz")
    tr, va, te = split(df)
    candidates = {
        "Prior baseline": DummyClassifier(),
        "Logistic regression": LogisticRegression(max_iter=500),
        "Random forest": RandomForestClassifier(
            n_estimators=48,
            min_samples_leaf=22,
            max_depth=9,
            n_jobs=1,
            random_state=args.seed,
        ),
        "Gradient boosting": HistGradientBoostingClassifier(
            max_iter=80, max_leaf_nodes=15, random_state=args.seed
        ),
    }
    from lightgbm import LGBMClassifier
    from xgboost import XGBClassifier

    candidates["XGBoost"] = XGBClassifier(
        n_estimators=65,
        max_depth=3,
        learning_rate=0.06,
        n_jobs=1,
        random_state=args.seed,
    )
    candidates["LightGBM"] = LGBMClassifier(
        n_estimators=65,
        num_leaves=12,
        learning_rate=0.06,
        n_jobs=1,
        verbosity=-1,
        random_state=args.seed,
    )
    fitted, scores, failures = {}, {}, {}
    for name, estimator in candidates.items():
        start = perf_counter()
        try:
            model = make_pipeline(SimpleImputer(), StandardScaler(), estimator).fit(
                tr[F], tr.target
            )
        except (ValueError, RuntimeError) as error:
            failures[name] = str(error)
            continue
        duration = perf_counter() - start
        p = model.predict_proba(va[F])[:, 1]
        grid = [
            dict(threshold=float(t), **assess(va.target, p, t))
            for t in np.arange(0.05, 0.96, 0.025)
        ]
        best = max(grid, key=lambda r: r["f1"])
        scores[name] = {
            "validation": best,
            "thresholds": grid,
            "train_seconds": duration,
        }
        fitted[name] = model
    selected = max(scores, key=lambda n: scores[n]["validation"]["average_precision"])
    for name, model in fitted.items():
        start = perf_counter()
        p = model.predict_proba(te[F])[:, 1]
        scores[name]["inference_seconds"] = perf_counter() - start
        scores[name]["test"] = assess(
            te.target, p, scores[name]["validation"]["threshold"]
        )
        fpr, tpr, _ = m.roc_curve(te.target, p)
        prec, rec, _ = m.precision_recall_curve(te.target, p)
        obs, pred = calibration_curve(te.target, p, n_bins=10)
        scores[name].update(
            roc=curve(fpr, tpr), pr=curve(rec, prec), calibration=curve(pred, obs)
        )
    model = fitted[selected]
    t = scores[selected]["validation"]["threshold"]
    p = model.predict_proba(te[F])[:, 1]
    importance = permutation_importance(
        model,
        va[F],
        va.target,
        scoring="average_precision",
        n_repeats=3,
        random_state=args.seed,
    )
    audit = []
    for field in ["gender", "age_band", "disability"]:
        for group, ix in te.reset_index(drop=True).groupby(field).groups.items():
            y = te.target.iloc[ix]
            if len(y) < 50 or y.value_counts().min() < 10 or y.nunique() < 2:
                continue
            r = assess(y, p[ix], t)
            (tn, fp), (fn, tp) = r["confusion"]
            audit.append(
                {
                    "field": field,
                    "group": group,
                    "n": len(ix),
                    "precision": r["precision"],
                    "recall": r["recall"],
                    "fpr": fp / (fp + tn),
                    "fnr": fn / (fn + tp),
                    "brier": r["brier"],
                }
            )
    meta = {
        "version": f"oulad-d{args.day}-v1",
        "day": args.day,
        "selected": selected,
        "threshold": t,
        "seed": args.seed,
        "evaluated": datetime.now(UTC).isoformat(),
        "split": {"train": len(tr), "validation": len(va), "test": len(te)},
        "failures": failures,
        "features": F,
        "reference": tr[F].median().to_dict(),
        "importance": dict(zip(F, importance.importances_mean)),
        "models": scores,
        "fairness": audit,
    }
    records = []
    for (_, row), risk in zip(te.iterrows(), p):
        token = hashlib.sha256("|".join(str(row[k]) for k in K).encode()).hexdigest()[
            :12
        ]
        records.append(
            {
                "id": token,
                "course": row[K[0]],
                "presentation": row[K[1]],
                "risk": risk,
                "band": band(risk, t),
                "weekly": [
                    int(row.get(f"week_{i}", 0))
                    if pd.notna(row.get(f"week_{i}"))
                    else 0
                    for i in range(args.day // 7 + 1)
                ],
                "history": row.history if isinstance(row.history, list) else [],
                "features": {f: int(row[f]) for f in F},
                "score": None if pd.isna(row.score) else row.score,
                "action": action(row),
            }
        )
    records.sort(key=lambda r: -r["risk"])
    overview["high"] = sum(r["band"] == "High" for r in records)
    for name, obj in [("overview", overview), ("metrics", meta), ("students", records)]:
        (out / f"{name}.json").write_text(json.dumps(obj, allow_nan=False, default=int))
    pd.DataFrame({k: v["test"] for k, v in scores.items()}).T.to_csv(
        out / "comparison.csv"
    )
    joblib.dump(model, out / "model.joblib", compress=3)
    print(meta["split"], selected, scores[selected]["test"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--day", type=int, choices=[14, 28, 56], default=28)
    parser.add_argument("--data", type=Path, default=os.getenv("OULAD_DIR", "data/raw"))
    parser.add_argument("--out", type=Path, default=Path("artifacts"))
    parser.add_argument("--seed", type=int, default=42)
    train(parser.parse_args())
