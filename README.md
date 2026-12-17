# EduPulse

EduPulse helps educators decide whom to check in with after four weeks of course activity. Open a pending check-in, inspect missed work and recent activity, then record the support offered. The demonstration uses anonymized historical Open University enrollments.

![Teaching overview with pending check-ins and a course directory](docs/overview.png)

**Data science case study.** The project compares six estimators using student-disjoint chronological splits. On 9,123 held-out enrollments, logistic regression achieved average precision of 0.304 against a prevalence baseline of 0.186. The chosen threshold flagged 27.2% of enrollments and captured 46.3% of subsequent withdrawals. Open **Project research** in the app for the comparisons, subgroup audit and prediction playground, or read the [model card](docs/model_card.md).

## Run locally

Use Python 3.11 and Node 20.20 or newer. Start in the repository root.

```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
make build
make serve
```

Open http://localhost:8000 and use http://localhost:8000/docs for the interactive API. The included artifacts support immediate inference. The demo runs without API keys or raw CSVs.

## What the app contains

- Teaching overview with pending high-priority check-ins and a course directory.
- Student search, pagination, course and risk filters, cutoff-limited submission histories and weekly activity.
- Learning analytics with module withdrawal rates, assessment distribution and engagement summaries.
- Model comparison with ROC, PR, calibration, confusion counts, validation threshold sensitivity and permutation importance.
- Prediction playground with cross-field checks, observed starting profiles and signed log-odds explanations.
- Check-in list with SQLite review statuses. Actions are suggestions and require an educator's decision.
- Dataset methodology, held-out group audits and cross-window evaluation.

## Architecture

```mermaid
flowchart LR
    CSV[Seven OULAD tables] --> F[Chunked aggregation and eligibility]
    F --> T[Student-disjoint temporal modeling]
    T --> A[Joblib and JSON artifacts]
    A --> API[FastAPI]
    API <--> DB[SQLite reviews]
    API --> UI[React dashboard]
```

The Python pipeline in `ml/` uses pandas, NumPy, SciPy, scikit-learn, XGBoost and LightGBM. The API in `backend/` loads one trusted pipeline at startup. TypeScript, React, Vite and responsive CSS implement the same-origin dashboard in `frontend/`. Native SVG renders charts. The `notebooks/` directory contains four executed analyses. The Docker build copies the static bundle and inference artifacts into a Python runtime.

## Data and reproduction

Kuzilek, J., Hlosta, M. and Zdrahal, Z. (2015), *Open University Learning Analytics dataset*. The data and derived demo records retain CC BY 4.0 attribution. EduPulse aggregated interactions, censored events, derived features and replaced enrollment keys with pseudonyms. The code uses Apache License 2.0. [Dataset and license](https://doi.org/10.24432/C5KK69) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

```bash
pip install -r requirements-train.txt
make data
make train
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python -m ml.train --day 14 --out data/experiments/day14
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python -m ml.train --day 56 --out data/experiments/day56
cp data/experiments/day14/metrics.json artifacts/windows/day14.json
cp data/experiments/day56/metrics.json artifacts/windows/day56.json
```

For manual download, save the UCI ZIP and run `python scripts/download_data.py --archive /path/to/oulad.zip`. Alternatively point `OULAD_DIR` at a directory containing the seven extracted CSVs. The archive used for this run has SHA-256 `f2ed1902616c1fe8d2824d872c0b7d2d72be435bf0124d077044fe4be2c6d3e4`. The training command writes private processed caches under `data/processed/`. Load only locally generated pickle and joblib files.

## Results

Across 28,785 distinct students and 32,593 enrollments, 10,156 enrollments ended in withdrawal. The pipeline processed 10,655,280 VLE rows. The 27,421 eligible day-28 enrollments averaged 282.9 clicks from course start. Across 19,888 eligible enrollments with scores, the mean enrollment-level score was 73.1 and the Spearman correlation between mean score and clicks was 0.261.

| Day 28 model | Held-out AP | ROC-AUC | Precision | Recall |
|---|---:|---:|---:|---:|
| Prior baseline | .186 | .500 | .186 | 1.000 |
| Logistic regression | .304 | .646 | .317 | .463 |
| Random forest | .271 | .614 | .190 | .948 |
| Histogram gradient boosting | .272 | .610 | .244 | .542 |
| XGBoost | .292 | .639 | .277 | .536 |
| LightGBM | .287 | .631 | .258 | .547 |

We selected the model by validation average precision and the operating threshold by validation F1. Testing used a later presentation with disjoint student IDs. Each model uses its own validation threshold. The full report includes split sizes, calibration, timings, confusion counts and fairness comparisons. [Model card](docs/model_card.md) · [Feature dictionary](docs/features.md) · [Model comparison CSV](artifacts/comparison.csv) · [Interview guide](docs/interview_guide.md)

## Verification and deployment

```bash
pip install pytest httpx2 ruff
ruff check backend ml tests scripts
make test
npm --prefix frontend run lint
make build
python scripts/smoke.py
docker build -t edupulse .
docker run --rm -p 8000:8000 -e PORT=8000 edupulse
```

For Render, commit the repository including `artifacts/` and `frontend/package-lock.json`, push it to your Git provider, and create a **New Blueprint** from that repository. Apply the root `render.yaml`. The single Docker service serves the UI and API on the assigned port. Check `/api/health` for readiness. If health returns 503, verify that the packaged artifacts match the Python dependency versions and that the review database path is writable. Rebuild the frontend if the root page returns 404. The default SQLite review database is ephemeral on Render and may reset after a deployment. [Render Blueprint reference](https://render.com/docs/blueprint-spec)

## Limitations and next experiments

The model misses 909 of 1,693 later withdrawals in the held-out cohort and flags 1,693 continuing enrollments. No retention benefit was measured. The UI serves pseudonymous historical data and shares review state across visitors. Authentication, institutional access controls and durable managed storage would be needed for private records. The default dashboard serves day 28, with the other dates available for model comparison. Further work includes capacity-constrained thresholding, institution-specific calibration, secondary academic outcome prediction, richer resource and assessment features, and prospective evaluation. Coefficient explanations are implemented for the selected model. SHAP and causal intervention evaluation are outside this release.
