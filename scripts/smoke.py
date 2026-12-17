"""Check the built UI and API over a loopback socket."""

import os
import subprocess
import sys
import time
from urllib.request import urlopen


def main():
    env = {**os.environ, "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1"}
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "18761",
        ],
        env=env,
    )
    try:
        for _ in range(50):
            if process.poll() is not None:
                raise RuntimeError("Server exited before readiness")
            try:
                with urlopen("http://127.0.0.1:18761/api/health", timeout=2) as r:
                    print(r.read().decode())
                break
            except OSError:
                time.sleep(0.2)
        for path in ["/", "/api/overview", "/api/students?limit=1", "/api/models"]:
            with urlopen("http://127.0.0.1:18761" + path) as r:
                print(path, r.status, r.headers.get_content_type())
    finally:
        process.terminate()
        process.wait(timeout=10)


if __name__ == "__main__":
    main()
