"""Verify archived grades and recompute the two-ready-attempt decision offline."""
import argparse
import hashlib
import json
import sys
import zipfile
from pathlib import Path


NAMES = {
    "default": "Prompt alone", "12": "Frontend Design", "15": "Prototype",
    "23": "Web Design Guidelines", "47": "Taste Skill", "97": "Emil Design Eng",
    "100": "UI UX Pro Max", "127": "Impeccable", "151": "High-End Visual Design",
}
ARCHIVED = {"15-1", "47-2"}
CORE = (
    "Labels, headings and live count", "Offline load and no errors",
    "Navigation and browse link", "Category and workshop count",
    "Title and category intersection", "Empty state and reset",
    "Keyboard and focus", "Overflow, clipping and overlap", "Six text contrast samples",
)
EXTRA = (
    "16px primary copy", "16px fields", "44px actions", "Spaced targets",
    "Heading hierarchy", "Visible focus change",
)
VIEWS = {"desktop": {"width": 1280, "height": 720}, "mobile": {"width": 390, "height": 844}}
STARTER = {
    "app.js": "061f2f7f4de5fab169d51630e9a2e433a88510e5fe3ab6161fe505117ffb02ba",
    "index.html": "b84cbf35ef971b0cfb9522154f976c0cb900938da20efa5e1f9c4d4365a07122",
    "style.css": "bddbd5edb528ed7be26dc5999e40f67b75d8a7953b99e7dd59a54ab7d49df228",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(value):
    return sha(json.dumps(value, sort_keys=True).encode())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_run(z, key, row, criteria):
    receipt, protocol = row["receipt"], row["protocol"]
    ident = receipt["id"]
    rank, number = ident.split("-")
    allowed = {"1", "2", "3"} if rank in {"15", "47"} else {"1", "2"}

    def check(condition, field):
        require(condition, f"{key} invalid {field}")

    check(key == "run" + ident and rank in NAMES and number in allowed, "attempt ID")
    ready = receipt["status"] == "ready"
    check(not ready or ident not in ARCHIVED, "archive status")
    check(not ready or receipt["turnStatus"] == "completed", "turn status")
    check(receipt["isolated"] and receipt["integrity"] and receipt["promptEchoMatches"]
          and not receipt["rerouted"], "session integrity")
    check(receipt["model"] == protocol["model"] == "gpt-6.3-astra", "model")
    check(receipt["effort"] == protocol["effort"] == "medium", "effort")
    check(protocol["sizes"] == [[1280, 720], [390, 844]], "sizes")
    check(sha(protocol["prompt"].encode()) == protocol["promptSha256"]
          == receipt["promptSha256"] == criteria["prompt"], "prompt")
    check(fingerprint(protocol["tools"]) ==
          "6df165d9a0852a67097f5f8bd470b81e043e05f33d197e3f9a047708a7a58bd9", "tools")
    spec = protocol["runs"][ident]
    check(receipt["filesBefore"] == spec["files"] == STARTER, "starter")
    for field in ("developerSha256", "guidanceSha256"):
        check(receipt[field] == spec[field], field)
    css = z.read(ident + ".css")
    trace = receipt["trace"]
    check(len(trace) == 1 and trace[0]["tool"] == "save_css" and trace[0]["success"]
          and trace[0]["bytes"] == len(css) <= protocol["cssLimit"] == 6000
          and trace[0]["sha256"] == sha(css), "CSS save")
    grade = json.loads(z.read(ident + ".json"))
    check(grade["hashes"] == receipt["filesAfter"] == {**STARTER, "style.css": sha(css)}, "output")
    check(grade["grader"] == protocol["checker"]["design-check.cjs"] == criteria["core"], "grader")
    check(grade["viewports"] == VIEWS, "viewports")
    core, extra = grade["checks"], row["extra"]["rows"]
    check([x["name"] for x in core] == [f"{v} / {c}" for v in VIEWS for c in CORE], "core labels")
    check([x["label"] for x in extra] == [f"{v} / {c}" for v in VIEWS for c in EXTRA], "extra labels")
    check([x["id"] for x in extra] == [f"{w}-{i}" for w in (1280, 390) for i in range(1, 7)], "extra IDs")
    tests = [[x["name"], x["pass"]] for x in core] + [[x["label"], x["pass"]] for x in extra]
    check(all(type(flag) is bool for _, flag in tests + row["tests"]) and row["tests"] == tests, "checks")
    check(grade["total"] == 18 and grade["passed"] == sum(x["pass"] for x in core), "core score")
    functionality = sum(x["pass"] for i, x in enumerate(core) if i % 9 < 6)
    return rank, number, ready, sum(flag for _, flag in tests), functionality


def verify(folder):
    raw = (folder / "skill-checks.json").read_bytes()
    data = json.loads(raw)
    criteria = data["criteria"]
    # Pin the original plan, decision, timestamps, prompt and grader hashes as a unit.
    require(fingerprint(criteria) == "6fe68a361c5f2e3c013760cac7b11061b978eb380d7a74cdd6d4cc661d93ef7e",
            "Frozen criteria changed")
    scores = {rank: {} for rank in NAMES}
    guidance = {}
    with zipfile.ZipFile(folder / "skill-checks.zip") as z:
        require(len(z.namelist()) == len(set(z.namelist())), "Duplicate ZIP entries")
        require(z.read("skill-checks.json") == raw, "Evidence differs from ZIP")
        # Packaging rewrites each grader's relative starter path for offline use.
        for filename, prefix, suite in (("design-check.cjs", b"../", "core"),
                                        ("arena-check.cjs", b"../../", "extra")):
            original = z.read(filename).replace(b"'starter'", b"'" + prefix + b"outputs/level-up/starter/frontend'")
            require(sha(original) == criteria[suite], f"{filename} differs from frozen grader")
        require({f: sha(z.read("starter/" + f)) for f in STARTER} == STARTER, "ZIP starter changed")
        require({n for n in z.namelist() if n.endswith(".css") and not n.startswith("starter/")}
                == {k[3:] + ".css" for k in data["runs"]}, "ZIP run inventory mismatch")
        for key, row in data["runs"].items():
            rank, number, ready, total, functional = check_run(z, key, row, criteria)
            advice = (row["receipt"]["guidanceSha256"], row["receipt"]["developerSha256"])
            require(guidance.setdefault(rank, advice) == advice, f"{key} guidance changed")
            if ready:
                scores[rank][number] = (total, functional)
            else:
                print(f"Archived {key}  {total}/30  excluded")
    require(all("run" + i in data["runs"] for i in ARCHIVED), "Missing archived receipt")
    require(all(len(attempts) <= 2 for attempts in scores.values()), "Too many ready attempts")

    def totals(rank):
        return tuple(sum(s[i] for s in scores[rank].values()) for i in (0, 1))

    baseline, base_function = totals("default")
    for rank, attempts in scores.items():
        total, functional = totals(rank)
        if len(attempts) != 2 or len(scores["default"]) != 2:
            verdict = "INCONCLUSIVE"
        elif rank == "default":
            verdict = "BASELINE"
        else:
            verdict = "YES" if total > baseline and functional >= base_function else "NO"
        runs = " ".join(f"{rank}-{n}={attempts[n][0]}" for n in sorted(attempts))
        print(f"{NAMES[rank]:24} {runs:28} total {total:2}  functional {functional:2}  {verdict}")
    return all(len(attempts) == 2 for attempts in scores.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path,
                        default=Path(__file__).resolve().parent / "public-site" / "research")
    parser.add_argument("--require-complete", action="store_true")
    args = parser.parse_args()
    try:
        complete = verify(args.folder)
        if args.require_complete and not complete:
            sys.exit("Incomplete evidence. Two ready attempts required per variant.")
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile) as error:
        sys.exit(f"Verification failed: {error}")
