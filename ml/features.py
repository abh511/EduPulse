"""Build one row per eligible enrollment from cutoff-censored event streams."""

import numpy as np
import pandas as pd
from scipy.stats import mannwhitneyu, spearmanr

K = ["code_module", "code_presentation", "id_student"]
F = [
    "clicks",
    "recent_clicks",
    "prior_clicks",
    "active_days",
    "submissions",
    "missed",
    "late",
    "date_registration",
    "num_of_prev_attempts",
    "studied_credits",
]


def daily_events(events, day):
    events = events[events.date.between(0, day)]
    return events.groupby(K + ["date"]).sum_click.sum()


def prepare(root, day):
    quality = {}

    def read(name):
        df = pd.read_csv(root / (name + ".csv"), na_values=["?"])
        quality[name] = {
            "rows": len(df),
            "duplicates": int(df.duplicated().sum()),
            "missing": df.isna().sum().to_dict(),
            "schema": df.dtypes.astype(str).to_dict(),
        }
        return df

    info, reg, courses, assessments, subs, _sites = map(
        read,
        [
            "studentInfo",
            "studentRegistration",
            "courses",
            "assessments",
            "studentAssessment",
            "vle",
        ],
    )
    cohort = info.merge(reg, on=K, validate="1:1").merge(
        courses, on=K[:2], validate="m:1"
    )
    withdrawn = cohort.final_result.eq("Withdrawn")
    eligible = cohort.date_registration.le(day) & (
        (withdrawn & cohort.date_unregistration.gt(day))
        | (~withdrawn & cohort.date_unregistration.isna())
    )
    cohort = cohort[eligible].copy()
    cohort["target"] = cohort.final_result.eq("Withdrawn").astype(int)
    pieces = []
    weekly = []
    rows = 0
    missing = 0
    for chunk in pd.read_csv(root / "studentVle.csv", chunksize=400000):
        rows += len(chunk)
        missing += int(chunk.isna().sum().sum())
        pieces.append(daily_events(chunk, day))
        weekly.append(
            chunk.assign(week=chunk.date // 7).groupby("week").sum_click.sum()
        )
    quality["studentVle"] = {"rows": rows, "missing_cells": missing}
    daily = pd.concat(pieces).groupby(level=list(range(4))).sum().reset_index()
    daily = daily[daily.sum_click.gt(0)]
    daily["recent_clicks"] = daily.sum_click.where(daily.date.gt(day - 7), 0)
    daily["prior_clicks"] = daily.sum_click.where(
        daily.date.between(day - 13, day - 7), 0
    )
    activity = daily.groupby(K).agg(
        clicks=("sum_click", "sum"),
        active_days=("date", "size"),
        recent_clicks=("recent_clicks", "sum"),
        prior_clicks=("prior_clicks", "sum"),
    )
    a = subs.merge(assessments, on="id_assessment", validate="m:1")
    a = a[a.date_submitted.le(day) & a.is_banked.eq(0)].copy()
    a["due"] = a.date.le(day)
    a["late"] = a.date_submitted.gt(a.date)
    academic = a.groupby(K).agg(
        submissions=("id_assessment", "nunique"),
        completed=("due", "sum"),
        late=("late", "sum"),
        score=("score", "mean"),
    )
    due = assessments[assessments.date.le(day)].groupby(K[:2]).size().rename("due")
    frame = (
        cohort.join(activity, on=K, validate="1:1")
        .join(academic, on=K, validate="1:1")
        .join(due, on=K[:2], validate="m:1")
    )
    counts = [
        "clicks",
        "active_days",
        "recent_clicks",
        "prior_clicks",
        "submissions",
        "completed",
        "due",
        "late",
    ]
    frame[counts] = frame[counts].fillna(0)
    frame["missed"] = frame.due - frame.completed
    overview = {
        "enrollments": len(info),
        "students": info.id_student.nunique(),
        "active": len(frame),
        "outcomes": info.final_result.value_counts().to_dict(),
        "clicks": round(frame.clicks.mean(), 1),
        "score": round(frame.score.mean(), 1),
        "courses": info.assign(w=info.final_result.eq("Withdrawn"))
        .groupby("code_module")
        .w.mean()
        .to_dict(),
        "weekly": pd.concat(weekly).groupby(level=0).sum().to_dict(),
        "quality": quality,
        "assessments": a.score.dropna()
        .groupby(
            pd.cut(a.score.dropna(), bins=np.arange(-1, 101, 10).tolist() + [100]),
            observed=True,
        )
        .size()
        .rename(index=str)
        .to_dict(),
    }
    outcomes = [group.clicks for _, group in frame.groupby("target")]
    u, p_value = mannwhitneyu(*outcomes, alternative="two-sided")
    scored = frame.dropna(subset=["score"])
    rho = spearmanr(scored.clicks, scored.score)
    overview["statistics"] = {
        "click_score_spearman": float(rho.statistic),
        "scored_enrollments": len(scored),
        "click_withdrawal_u": float(u),
        "p_value": float(p_value),
        "rank_biserial": float(2 * u / (len(outcomes[0]) * len(outcomes[1])) - 1),
    }
    frame = frame.join(
        daily.assign(week=daily.date // 7)
        .groupby(K + ["week"])
        .sum_click.sum()
        .unstack(fill_value=0)
        .add_prefix("week_"),
        on=K,
        validate="1:1",
    )
    history = a.sort_values("date_submitted").assign(
        event=lambda d: list(
            zip(
                d.date_submitted.astype(int),
                d.assessment_type,
                d.id_assessment.astype(int),
            )
        )
    )
    frame = frame.join(
        history.groupby(K).event.agg(list).rename("history"), on=K, validate="1:1"
    )
    return frame, overview
