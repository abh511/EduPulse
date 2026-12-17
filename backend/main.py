import json
import os
import sqlite3
from contextlib import asynccontextmanager, closing
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, model_validator

from ml.features import F
from ml.train import action, band

ROOT = Path(os.getenv("ARTIFACT_DIR", "artifacts"))
DB = os.getenv("REVIEW_DB", "reviews.sqlite")
state = {}


@asynccontextmanager
async def lifespan(app):
    try:
        for key in ["overview", "metrics", "students"]:
            state[key] = json.loads((ROOT / f"{key}.json").read_text())
        state["index"] = {r["id"]: r for r in state["students"]}
        for number, token in enumerate(sorted(state["index"]), start=1):
            state["index"][token]["label"] = f"Enrollment {number:04d}"
        model = joblib.load(ROOT / "model.joblib")
        if list(model.feature_names_in_) != F or state["metrics"]["features"] != F:
            raise ValueError("Incompatible model schema")
        with closing(sqlite3.connect(DB)) as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY,status TEXT NOT NULL)"
            )
            db.commit()
        state["model"] = model
    except (ValueError, OSError, KeyError, sqlite3.Error) as exc:
        state.clear()
        state["error"] = str(exc)
    yield
    state.clear()


app = FastAPI(title="EduPulse", lifespan=lifespan)


if origins := os.getenv("CORS_ORIGINS"):
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins.split(","),
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type"],
    )


@app.get("/api/health")
def health():
    if "model" not in state:
        raise HTTPException(
            503, "Demo unavailable. Verify artifacts and review database."
        )
    return {"status": "ready", "version": state["metrics"]["version"]}


@app.get("/api/overview")
def overview():
    health()
    return state["overview"]


@app.get("/api/models/comparison")
@app.get("/api/models")
@app.get("/api/models/metrics")
def models():
    health()
    return state["metrics"]


@app.get("/api/models/fairness")
def fairness():
    return models()["fairness"]


@app.get("/api/models/feature-importance")
def importance():
    return models()["importance"]


@app.get("/api/dataset/summary")
def summary():
    return overview()["quality"]


@app.get("/api/analytics/{topic}")
def analytics(topic: Literal["outcomes", "engagement", "assessments", "courses"]):
    return overview()["weekly" if topic == "engagement" else topic]


@app.get("/api/models/windows")
def windows():
    health()
    runs = [state["metrics"]] + [
        json.loads(p.read_text()) for p in sorted((ROOT / "windows").glob("day*.json"))
    ]
    return [
        {
            "day": run["day"],
            "test": run["split"]["test"],
            "model": run["selected"],
            **run["models"][run["selected"]]["test"],
        }
        for run in sorted(runs, key=lambda r: r["day"])
    ]


@app.get("/api/reports/export")
def export():
    health()
    return FileResponse(ROOT / "comparison.csv", filename="model-comparison.csv")


Status = Literal["Pending review", "Reviewed", "Support offered", "Dismissed"]


@app.get("/api/students")
@app.get("/api/interventions")
def students(
    q: str = "",
    course: str = "",
    risk: Literal["High", "Moderate", "Low", ""] = "",
    status: Status | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=100),
):
    health()
    with closing(sqlite3.connect(DB)) as db:
        statuses = dict(db.execute("SELECT id,status FROM reviews"))
    rows = [
        r
        for r in state["students"]
        if (q.strip().lower() in r["id"] or q.strip().lower() in r["label"].lower())
        and (not course or r["course"] == course)
        and (not risk or r["band"] == risk)
        and (not status or statuses.get(r["id"], "Pending review") == status)
    ]
    return {
        "total": len(rows),
        "items": [
            dict(r, status=statuses.get(r["id"], "Pending review"))
            for r in rows[(page - 1) * limit : page * limit]
        ],
    }


@app.get("/api/students/{token}")
def student(token: str):
    health()
    if token not in state["index"]:
        raise HTTPException(404, "Unknown enrollment")
    return state["index"][token]


class Review(BaseModel):
    status: Status


@app.patch("/api/interventions/{token}")
def review(token: str, r: Review):
    student(token)
    with closing(sqlite3.connect(DB)) as db:
        db.execute("INSERT OR REPLACE INTO reviews VALUES (?,?)", (token, r.status))
        db.commit()
    return r


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    clicks: int = Field(ge=0, le=10000000)
    recent_clicks: int = Field(ge=0)
    prior_clicks: int = Field(ge=0)
    active_days: int = Field(ge=0, le=57)
    submissions: int = Field(ge=0, le=100)
    missed: int = Field(ge=0, le=100)
    late: int = Field(ge=0)
    date_registration: int = Field(ge=-1000, le=56)
    num_of_prev_attempts: int = Field(ge=0, le=100)
    studied_credits: int = Field(gt=0, le=1000)

    @model_validator(mode="after")
    def consistent(self):
        day = state.get("metrics", {}).get("day", 28)
        if (
            self.recent_clicks + self.prior_clicks > self.clicks
            or self.active_days > min(self.clicks, day + 1)
            or bool(self.active_days) != bool(self.clicks)
            or self.late > self.submissions
            or self.date_registration > day
        ):
            raise ValueError(
                "Counts or registration timing conflict with the selected observation window"
            )
        return self


@app.post("/api/predict")
def predict(profile: Profile):
    health()
    row = profile.model_dump()
    meta = state["metrics"]
    frame = pd.DataFrame([row], columns=F)
    alternatives = pd.concat([frame] * (len(F) + 1), ignore_index=True)
    for i, f in enumerate(F, 1):
        alternatives[f] = alternatives[f].astype(float)
        alternatives.loc[i, f] = meta["reference"][f]
    p = state["model"].predict_proba(alternatives)[:, 1]
    model = state["model"]
    contributions = None
    if hasattr(model[-1], "coef_"):
        transformed = model[:-1].transform(frame)[0]
        contributions = dict(zip(F, transformed * model[-1].coef_[0]))
    return {
        "contributions": contributions,
        "risk": p[0],
        "band": band(p[0], meta["threshold"]),
        "action": action(row),
        "version": meta["version"],
        "day": meta["day"],
        "effects": dict(zip(F, p[0] - p[1:])),
    }


@app.get("/api/students/{token}/risk")
def enrollment_risk(token: str):
    row = student(token)
    return {k: row[k] for k in ("risk", "band", "action")}


@app.get("/api/students/{token}/explanation")
def explanation(token: str):
    return predict(Profile(**student(token)["features"]))


dist = Path("frontend/dist")
if dist.exists():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404)
        return FileResponse(dist / "index.html")
