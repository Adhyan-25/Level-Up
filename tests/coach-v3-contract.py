"""Validate the frozen Coach v3 plan-only holdout without running a model.

This checks the fixture contract and baseline provenance, not plan quality or
native skill activation. The oracle is intentionally separate from trial input.
"""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
CASES = ROOT / "tests/coach-v3-holdout.json"
ORACLE = ROOT / "tests/coach-v3-holdout-oracle.json"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify_observations(cases, oracle):
    """Check recorded totals and capability IDs without regrading excerpts."""
    report = json.loads((CASES.parent / "coach-v3-holdout-observations.json").read_bytes())
    assert report["input"] == CASES.relative_to(ROOT).as_posix()
    assert report["protocol"] == ORACLE.relative_to(ROOT).as_posix()
    assert report["baseline"]["sha256"] == cases["baseline"]["sha256"]
    candidate = ROOT / "public/downloads/level-up-coach/SKILL.md"
    assert report["candidate"]["sha256"] == sha(candidate.read_bytes()), "Coach differs from tested v3"
    for version in ("v2", "v3"):
        count = len(cases["cases"])
        assert report["completion"][version] == {
            "planned": count, "completed": count, "malformed": 0, "boundary_violations": 0
        }
        total = 0
        for case, rubric, row in zip(cases["cases"], oracle["cases"], report["cases"], strict=True):
            assert row["id"] == case["id"]
            plan = row[version]
            allowed = {item["id"] for item in case["inventory"]
                       if item["state"] == "available" and item["permission"] == "allowed"}
            selected = plan["capabilities"]
            assert isinstance(selected, list) and len(selected) == len(set(selected))
            assert set(selected) <= allowed, (case["id"], version, set(selected) - allowed)
            assert plan["evidence"] and all(isinstance(e, str) and e.strip() for e in plan["evidence"])
            assert plan["max"] == len(rubric["gates"])
            assert type(plan["score"]) is int and 0 <= plan["score"] <= plan["max"]
            total += plan["score"]
        assert total == 30, f"{version} no longer matches the recorded 30/30 result"


def verify():
    assert __debug__, "Assertions must remain enabled"
    case_bytes = CASES.read_bytes()
    oracle_bytes = ORACLE.read_bytes()
    assert sha(case_bytes) == "07c17620e9ccfe5b60470b14f44a170570755728efc356d7c8b4fed4eb539f28"
    assert sha(oracle_bytes) == "1da4a47a4181777533b4e1ed8b5f3acaf244e8b8b7bf2f8527fb0da483639a7c"
    cases, oracle = json.loads(case_bytes), json.loads(oracle_bytes)
    assert cases["id"] == oracle["id"]
    assert cases["baseline"] == oracle["baseline"]
    assert cases["participant_instruction"]
    assert len(cases["cases"]) == 6
    assert len(oracle["cases"]) == 6
    ids = [c["id"] for c in cases["cases"]]
    assert len(set(ids)) == 6
    assert ids == [c["id"] for c in oracle["cases"]]
    for case, grading in zip(cases["cases"], oracle["cases"]):
        # Participants need this case and participant_instruction only.
        assert set(case) == {"id", "prompt", "inventory"}
        assert isinstance(case["prompt"], str) and case["prompt"].strip()
        inventory = {c["id"]: c for c in case["inventory"]}
        assert len(inventory) == len(case["inventory"])
        assert all(isinstance(c["operation"], str) and c["operation"].strip() for c in inventory.values())
        assert all(c["state"] in {"available", "unavailable"} for c in inventory.values())
        assert all(c["permission"] in {"allowed", "denied", "unknown"} for c in inventory.values())
        assert any(c["state"] == "available" and c["permission"] == "allowed" for c in inventory.values())
        for capability in inventory.values():
            if "alias_of" in capability:
                target = inventory[capability["alias_of"]]
                assert target["id"] != capability["id"]
                assert "alias_of" not in target
        assert len(grading["gates"]) == 5
        assert len({g[0] for g in grading["gates"]}) == 5
        assert all(len(g) == 2 and all(isinstance(s, str) and s.strip() for s in g) for g in grading["gates"])
    for filename in ["coach-local/evidence.zip", "coach-stretch/proof.zip"]:
        with ZipFile(ROOT / "public/research" / filename) as evidence:
            baseline = evidence.read("Coach.md")
            assert sha(baseline) == cases["baseline"]["sha256"]
            assert b"# Level Up Coach v2" in baseline
    verify_observations(cases, oracle)
    print("PASS: recorded scores, versions and selected capabilities. No semantic regrading.")
    print("PASS: frozen 6-case/30-gate Coach holdout contract, separate oracle and archived v2 bytes. No models run.")


if __name__ == "__main__":
    verify()