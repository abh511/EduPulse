.PHONY: data train build test serve
data:
	python scripts/download_data.py
train:
	OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python -m ml.train
build:
	npm --prefix frontend ci
	npm --prefix frontend run build
test:
	OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python -m pytest -q
serve:
	OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 uvicorn backend.main:app --host 0.0.0.0 --port 8000
