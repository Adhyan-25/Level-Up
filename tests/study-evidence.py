"""Check published study claims against the bundled evidence without rerunning models."""
import json
from pathlib import Path
import re

dist = Path(__file__).resolve().parents[1] / "dist"
page = (dist / "index.html").read_text(encoding="utf-8")
booking = dist / "evidence" / "booking-02"
summary = json.loads((booking / "summary.json").read_text())
logs = re.findall(r'<ol class="run-log">(.*?)</ol>', page.split('id="booking-02"')[1])
for arm, log in zip(("reserve-default", "reserve-tdd"), logs[:2], strict=True):
    receipt = json.loads((booking / f"{arm}-receipt.json").read_text())
    results = [t for t in receipt["trace"] if t["tool"] == "run_tests"]
    assert len(results) == 2
    for event in results:
        report = event["report"]
        expected = f"<time>{event['endMs']/1000:.3f} s</time>{report['passed']}/{report['total']} passed"
        assert expected in log, (arm, expected)
    row = summary[arm]
    assert row["passed"] == row["total"] == 35
    assert row["elapsedMs"] - row["manualWaitMs"] == row["elapsedWithoutWaitMs"]
    assert f"{row['elapsedWithoutWaitMs']/1000:.2f} s" in page
delta = summary["reserve-tdd"]["usage"]["totalTokens"] - summary["reserve-default"]["usage"]["totalTokens"]
assert f"{delta} more tokens" in page
print("Verified both booking runs and all four test completion times")
