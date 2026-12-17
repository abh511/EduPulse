"""Download the UCI distribution or unpack an existing archive."""

import argparse
import os
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

URL = "https://archive.ics.uci.edu/static/public/349/open+university+learning+analytics+dataset.zip"
TABLES = [
    "courses",
    "assessments",
    "studentAssessment",
    "studentInfo",
    "studentRegistration",
    "studentVle",
    "vle",
]


def extract(path, destination, scratch):
    with zipfile.ZipFile(path) as archive:
        for entry in archive.infolist():
            name = Path(entry.filename).name
            if name in [f"{t}.csv" for t in TABLES]:
                with archive.open(entry) as src, (destination / name).open("wb") as dst:
                    shutil.copyfileobj(src, dst)
            elif name.endswith(".zip"):
                nested = Path(scratch) / name
                with archive.open(entry) as src, nested.open("wb") as dst:
                    shutil.copyfileobj(src, dst)
                extract(nested, destination, scratch)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--data", type=Path, default=os.getenv("OULAD_DIR", "data/raw"))
    args = parser.parse_args()
    args.data.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        archive = args.archive or Path(scratch) / "uci.zip"
        if not args.archive:
            urllib.request.urlretrieve(URL, archive)
        extract(archive, args.data, scratch)
    for table in TABLES:
        with (args.data / f"{table}.csv").open() as f:
            print(table, f.readline().strip())
