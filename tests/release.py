"""Build the static site and reject invalid bundles or inconsistent published evidence."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
for args in [
    ["tools/catalog-usage.py"],
    ["build.py"],
    ["tests/coach-auto-kit.py"],
    ["tests/study-evidence.py"],
    ["tests/nightshift-evidence.py"],
    ["tests/rooms-evidence.py"],
    ["tests/render-queue.py"],
    ["tests/verify-arena.py", "dist/research", "--require-complete"],
]:
    subprocess.run([sys.executable, *args], cwd=root, check=True)
for bundle in sorted((root / "dist").glob("*.js")):
    subprocess.run(["node", "--check", bundle], check=True)
