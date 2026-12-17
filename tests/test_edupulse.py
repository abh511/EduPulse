"""Small synthetic records exclusively for testing temporal invariants."""

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend import main
from ml.features import F, K, prepare
from ml.train import band, split


def test_future_events_leave_early_features_unchanged(tmp_path):
    key = dict(zip(K, ["AAA", "2014J", 1]))
    tables = {
        "studentInfo": [
            dict(key, final_result="Pass", studied_credits=60, num_of_prev_attempts=0),
            dict(
                key,
                id_student=2,
                final_result="Withdrawn",
                studied_credits=30,
                num_of_prev_attempts=0,
            ),
            dict(
                key,
                id_student=3,
                final_result="Withdrawn",
                studied_credits=30,
                num_of_prev_attempts=0,
            ),
        ],
        "studentRegistration": [
            dict(key, id_student=i, date_registration=-5, date_unregistration=date)
            for i, date in [(1, None), (2, 35), (3, 28)]
        ],
        "courses": [
            {
                "code_module": "AAA",
                "code_presentation": "2014J",
                "module_presentation_length": 250,
            }
        ],
        "assessments": [
            {
                "code_module": "AAA",
                "code_presentation": "2014J",
                "id_assessment": i,
                "date": d,
                "assessment_type": "TMA",
            }
            for i, d in [(7, 15), (8, 32)]
        ],
        "studentAssessment": [
            {
                "id_student": 1,
                "id_assessment": i,
                "date_submitted": d,
                "score": 60,
                "is_banked": 0,
            }
            for i, d in [(7, 15), (8, 32)]
        ],
        "studentVle": [dict(key, date=d, id_site=4, sum_click=12) for d in [4, 28, 29]],
        "vle": [{"id_site": 4}],
    }
    for name, rows in tables.items():
        pd.DataFrame(rows).to_csv(tmp_path / f"{name}.csv", index=False)
    before, _ = prepare(tmp_path, 28)
    assert list(before.id_student) == [1, 2]
    assert before.clicks.tolist() == [24, 0]
    assert before.submissions.tolist() == [1, 0]
    for table, col in [("studentAssessment", "score"), ("studentVle", "sum_click")]:
        tables[table][-1][col] = 99
        pd.DataFrame(tables[table]).to_csv(tmp_path / f"{table}.csv", index=False)
    after, _ = prepare(tmp_path, 28)
    pd.testing.assert_frame_equal(before[F], after[F])


def test_split_is_disjoint():
    df = pd.DataFrame(
        {
            "id_student": [1, 2, 2, 3, 3, 4],
            "code_presentation": ["2013B", "2013B", "2013J", "2013J", "2014J", "2014J"],
        }
    )
    train, val, test = split(df)
    assert [list(t.id_student) for t in (train, val, test)] == [[1], [2], [3, 4]]


@pytest.mark.parametrize(
    "score,expected", [(0.09, "Low"), (0.1, "Moderate"), (0.2, "High")]
)
def test_band(score, expected):
    assert band(score, 0.2) == expected


def test_api(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", str(tmp_path / "reviews.sqlite"))
    with TestClient(main.app) as api:
        assert api.get("/api/health").status_code == 200
        row = api.get("/api/students?risk=High&limit=1").json()["items"][0]
        assert (
            api.get("/api/students?page=2&risk=High&limit=1").json()["items"][0]["id"]
            != row["id"]
        )
        assert api.get("/api/students", params={"q": row["label"]}).json()["items"][0]["id"] == row["id"]
        assert api.get("/api/students/missing").status_code == 404
        assert api.get("/api/students?limit=0").status_code == 422
        res = api.post("/api/predict", json=row["features"]).json()
        assert res["risk"] == pytest.approx(row["risk"])
        assert (
            api.post(
                "/api/predict", json={**row["features"], "active_days": 40}
            ).status_code
            == 422
        )
        assert (
            api.patch(
                "/api/interventions/" + row["id"], json={"status": "Reviewed"}
            ).status_code
            == 200
        )
        assert (
            api.get("/api/students?q=" + row["id"]).json()["items"][0]["status"]
            == "Reviewed"
        )
        assert api.get("/api/students", params={"q": row["label"], "status": "Pending review"}).json()["total"] == 0
        assert api.get("/api/students", params={"q": row["label"], "status": "Reviewed"}).json()["total"] == 1


def test_missing_artifacts_return_503(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "ROOT", tmp_path)
    with TestClient(main.app) as api:
        assert api.get("/api/health").status_code == 503
