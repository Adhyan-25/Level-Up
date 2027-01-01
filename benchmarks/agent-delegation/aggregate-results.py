#!/usr/bin/env python3
"""Combine already-sealed Dot solver receipts and frozen grader results.

This is an *offline reporting script*: it neither launches nor grades agents.
It must only be called after BOTH attempts have been sealed and graded.
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import sys
from datetime import datetime

HERE = Path(__file__).resolve().parent
BRANCH = "benchmark/agent-delegation-holdledger"
BASE_COMMIT = "4a3c035188c05814d6dff33cd88448ad17222bb5"
FREEZE_COMMIT = "f61adcf353e6f5e460fe16c79b7acb7dddb6b13c"
FALLBACK_COMMIT = "332e873667efc6f47965d1e429b163d30eaec849"
FREEZE_DIGEST = "e31d52e60b53c2145376b714d2636286fdf295441641205cd4e3ba584b3c3cdb"
FALLBACK_DIGEST = "196af3a5fa0db91a02de678766e671f911d934d5923ce5319e6420abd5a7a498"
GRADER_DIGEST = "405d4abf9ca3969ab0c331788b6da9c7c245f5e952fd4a5340f06a14304d4cb5"
MODEL, EFFORT = "gpt-6.2-astra", "ultra"
GROUP_IDS = {
    "correctness": {*(f"N{i:02}" for i in range(1, 6)),
                    *(f"A{i:02}" for i in range(1, 8)),
                    *(f"S{i:02}" for i in range(1, 4))},
    "integration": {f"I{i:02}" for i in range(1, 6)},
    "regression": {f"R{i:02}" for i in range(5)},
}
ROLES = {"single": ("single",), "team": ("normalize", "allocate", "report", "integrator")}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest_file(path):
    return sha256(path.read_bytes()).hexdigest()


def canonical_digest(obj):
    return sha256(json.dumps(obj, sort_keys=True, separators=(",", ":"),
                             ensure_ascii=True, allow_nan=False).encode("utf-8")).hexdigest()


def load(path):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            require(key not in obj, f"duplicate JSON key in {path.name}: {key}")
            obj[key] = value
        return obj
    def invalid_constant(s):
        raise ValueError(f"invalid JSON constant: {s}")
    obj = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique,
                     parse_constant=invalid_constant)
    require(isinstance(obj, dict), f"expected JSON object: {path}")
    return obj


def time_secs(value, label):
    require(isinstance(value, (float, int)) and type(value) is not bool and
            math.isfinite(value) and value >= 0, f"invalid interval: {label}")
    return value


def int_count(value, label):
    require(type(value) is int and value >= 0, f"invalid count: {label}")
    return value


def timestamp(value):
    result = datetime.fromisoformat(value.replace("Z", "+00:00"))
    require(result.utcoffset() is not None, "timestamps require timezone")
    return result


def verified_inputs(freeze_file, fallback_file):
    require(digest_file(freeze_file) == FREEZE_DIGEST, "freeze.json digest mismatch")
    require(digest_file(fallback_file) == FALLBACK_DIGEST, "fallback protocol digest mismatch")
    freeze = load(freeze_file)
    require(freeze["base_commit"] == BASE_COMMIT and
            freeze["grader_manifest_sha256"] == GRADER_DIGEST,
            "freeze provenance mismatch")
    return {"branch": BRANCH, "base_commit": BASE_COMMIT, "freeze_commit": FREEZE_COMMIT,
            "fallback_commit": FALLBACK_COMMIT, "frozen_at_utc": freeze["frozen_at_utc"],
            "freeze_json_sha256": FREEZE_DIGEST, "fallback_protocol_sha256": FALLBACK_DIGEST,
            "grader_manifest_sha256": GRADER_DIGEST}


def load_grade(grade_file):
    grade = load(grade_file)
    require(grade.get("schema_version") == 1 and
            grade.get("grader_manifest_sha256") == GRADER_DIGEST,
            f"grade freeze/schema mismatch: {grade_file}")
    observed = {}
    for row in grade["checks"]:
        key, group, passed = row["id"], row["group"], row["passed"]
        require(group in GROUP_IDS and key in GROUP_IDS[group] and key not in observed
                and type(passed) is bool, f"invalid/duplicate check: {key}")
        observed[key] = passed
    require(set(observed) == set.union(*GROUP_IDS.values()) and
            set(grade["groups"]) == set(GROUP_IDS), "grade missing frozen checks")
    scores = {}
    for group, ids in GROUP_IDS.items():
        failures = sorted(k for k in ids if not observed[k])
        score = {"passed": len(ids) - len(failures), "total": len(ids)}
        require(grade["groups"][group] == score, f"invalid score: {group}")
        scores[group] = dict(score, failed_checks=failures)
    killed = sorted(key for key in GROUP_IDS["regression"] - {"R00"} if observed[key])
    require(not killed or observed["R00"], "mutant credit requires R00")
    scores["regression"].update(
        baseline_passed=observed["R00"],
        mutants={"passed": len(killed), "total": 4,
                 "killed_ids": killed, "survived_ids": sorted(GROUP_IDS["regression"] - {"R00", *killed})},
    )
    return scores


def fingerprint_candidate(candidate):
    require(candidate.is_dir() and not candidate.is_symlink(),
            f"missing sealed candidate directory: {candidate}")
    hashes = {}
    for path in sorted(candidate.rglob("*")):
        relative = path.relative_to(candidate)
        if "__pycache__" in relative.parts or path.suffix in {".pyc", ".pyo"}:
            continue
        require(not path.is_symlink(), f"symlink in candidate: {relative}")
        if path.is_dir():
            continue
        require(path.is_file(), f"not a regular candidate file: {relative}")
        hashes[relative.as_posix()] = digest_file(path)
    require("TASK.md" in hashes and "holdledger/__init__.py" in hashes,
            f"not a sealed HoldLedger candidate: {candidate}")
    return {"algorithm": "sha256 of canonical JSON map of relative file path to sha256; ignore Python bytecode caches",
            "sha256": canonical_digest(hashes), "files": hashes}


def prestart_receipts(proof):
    conditions = {}
    for arm, roles in ROLES.items():
        root = proof / arm
        metadata = load(root / "arm.json")
        participants = []
        for role in roles:
            path = root / "participants" / role / "participant.json"
            record = load(path)
            require(record["role"] == role and record["exit_code"] == 1 and
                    record["thread_started"] is False and record["turns_completed"] == 0
                    and not record["changed_files"] and not record["turn_usage"]
                    and record["stderr_or_error_categories"].get("readonly", 0) > 0,
                    "not a verified CLI pre-start failure")
            participants.append({
                "role": role, "exit_code": record["exit_code"],
                "thread_started": False, "turns_completed": 0,
                "error_categories": record["stderr_or_error_categories"],
                "changed_files": [], "elapsed_seconds": record["active_s"],
                "receipt_sha256": digest_file(path),
            })
        conditions[arm] = {
            "launcher_wall_seconds": metadata["wall_s"],
            "launcher_participant_seconds": metadata["aggregate_active_s"],
            "launches": len(participants), "participants": participants,
            "arm_receipt_sha256": digest_file(root / "arm.json"),
            "actual_solver_attempts": 0, "tokens_total": None, "cost_usd": None,
        }
    return {"status": "failed before solver start", "launches": 5,
            "actual_solver_attempts": 0, "conditions": conditions,
            "reason": "Native Codex CLI returned exit 1 and read-only error categories with no started thread, completed turn, or code changes. Usage not reported.",
            "interpretation": "Infrastructure receipts only, excluded from Dot score and timing comparison. They cannot support native Codex delegation claims."}


def condition(root, name):
    arm_file = root / "arm.json"
    grade_file = root / "grade.json"
    m = load(arm_file)
    require(m["status"] in ("completed", "timed_out", "incomplete", "failed"),
            f"invalid status for {name}")
    require(m["participant_count"] == len(ROLES[name]), f"participant count mismatch for {name}")
    participants = m["participants"]
    require(isinstance(participants, list) and len(participants) == m["participant_count"],
            f"participant receipts mismatch for {name}")
    start, end = timestamp(m["start_utc"]), timestamp(m["end_utc"])
    require(start <= end, "condition end precedes start")
    wall = time_secs(m["wall_s"], "wall_s")
    active = time_secs(m["aggregate_active_s"], "aggregate_active_s")
    c = m["coordination"]
    require(isinstance(c, dict), "coordination missing")
    coord = dict(c)
    coord["messages"] = int_count(c["messages"], "coordination message count")
    coord["agent_seconds"] = active
    notes = c["notes"]
    require(isinstance(notes, list) and all(isinstance(x, str) for x in notes),
            "coordination notes must be string array")
    for option in ("merge_seconds",):
        if c.get(option) is not None:
            time_secs(c[option], option)
    # Latency and agent-s are observed, not inferred from timestamps with subsecond precision.
    run_notes = [
        "Fresh Dot subagents. Requested gpt-6.2-astra / ultra; served model and effort not attested.",
        "Timing from recorded dispatch/finalization and sealing, at second-resolution; elapsed intervals are not CPU/inference time.",
        "No token, cache, or billed-cost counters were exposed; null means unavailable.",
    ]
    if wall > 720 or active > 720:
        run_notes.append("Observed elapsed budget overshoot; inspect the participant receipts. Timing is not clipped.")
    if m["status"] != "completed":
        run_notes.append("Sealed result graded as-is; no corrective retry.")
    scores = load_grade(grade_file)
    return {
        "status": m["status"], "agent_count": m["participant_count"],
        "attempts": 1, "start_utc": m["start_utc"], "end_utc": m["end_utc"],
        "wall_seconds": wall, "participant_seconds": active, "coordination": coord,
        "model_requested": MODEL, "effort_requested": EFFORT,
        "model_served": None, "effort_served": None,
        "tokens_total": None,
        "tokens": {"input": None, "output": None, "cached_input": None,
                   "reasoning_output": None},
        "cost_usd": None, "notes": run_notes, "participants": participants,
        "metadata_sha256": digest_file(arm_file), "grade_sha256": digest_file(grade_file),
        "candidate_manifest": fingerprint_candidate(root / "candidate"),
        **scores,
    }


def aggregate(dot_root, cli_root, freeze_file, fallback_file):
    provenance = verified_inputs(freeze_file, fallback_file)
    # Caller must seal both submissions first. Check existence of all four
    # metadata/grade files before processing either submission.
    for arm in ROLES:
        for entry in ("arm.json", "grade.json"):
            require((dot_root / arm / entry).is_file(), f"missing sealed {arm} {entry}")
    conditions = {arm: condition(dot_root / arm, arm) for arm in ROLES}
    a, b = conditions["single"], conditions["team"]
    require(timestamp(a["end_utc"]) <= timestamp(b["start_utc"]), "attempt order not single then team")
    require(timestamp(provenance["frozen_at_utc"]) <= timestamp(a["start_utc"]),
            "grader was not frozen before solver start")
    # Deltas are descriptive only. No winner inferred or statistical claim.
    deltas = {group: b[group]["passed"] - a[group]["passed"] for group in GROUP_IDS}
    deltas.update(wall_seconds=round(b["wall_seconds"] - a["wall_seconds"], 6),
                  participant_seconds=round(b["participant_seconds"] - a["participant_seconds"], 6))
    return {
        "schema_version": 1, "benchmark": "HoldLedger · Level Up agent delegation",
        "status": "Dot-only fallback; one sealed attempt per condition; native Codex launch failed before solver start",
        "execution": "Dot collaboration fallback", "provenance": provenance,
        "protocol": {
            "model": f"{MODEL} (requested; served identity unavailable)",
            "effort": f"{EFFORT} (requested; served effort unavailable)",
            "model_requested": MODEL, "effort_requested": EFFORT,
            "model_served": None, "effort_served": None,
            "wall_budget_seconds": 720, "participant_budget_seconds": 720,
            "participant_caps_seconds": {"single": {"single": 720},
                "team": {"normalize": 150, "allocate": 150, "report": 150, "integrator": 270}},
            "order": ["single", "team"], "attempts_per_condition": 1,
            "grader_sha256": GRADER_DIGEST,
            "resource_budget": [
                "Matched requested model and effort; one attempt each, no retries or hidden-test feedback.",
                "Equal 720 agent-second and 720 s wall caps, not equal tokens, billed compute, or elapsed critical path.",
                "Second-resolution timing; participant durations include tools and waits and may overlap.",
                "Procedural workspace isolation, not an OS security boundary; no additional delegation permitted.",
                "Codex launcher failed before any thread or turn. This is the preregistered-before-fallback-start Dot experiment, not native Codex performance.",
                f"Frozen source {FREEZE_COMMIT}; fallback protocol commit {FALLBACK_COMMIT}.",
            ],
        },
        "conditions": conditions,
        "comparison": {"team_minus_single": deltas, "sample_size_per_condition": 1,
            "conclusion": "Descriptive comparison of one paired observation on this task; no general claim about better agent counts, speedup, model-served identity, or compute/cost efficiency is supported.",
            "limitations": ["No replicated trials or randomized order.",
                "Native Codex itself never started either solver condition.",
                "Served model/effort and tokens/cost unavailable.",
                "Nominal budget is equal but team concurrency changes the critical path.",
                "Clock granularity and potential service-load differences confound timing.",
                "Mutation score measures the submitted regression suite's ability to detect four faults; not source-line coverage.",
                "An end-to-end mismatch can reflect a component defect or composition defect; it is not necessarily a distinct integration bug.",
                "Procedure restricts candidates to their workspaces and public files; no adversarial isolation attestation."]},
        "codex_prestart_failure": prestart_receipts(cli_root),
        "artifacts": {"results": "results.json", "handoff": "HANDOFF.md", "replay": "proof.zip"},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dot-proof", default=HERE / "dot-proof", type=Path)
    parser.add_argument("--cli-proof", default=HERE / "proof", type=Path)
    parser.add_argument("--freeze", default=HERE / "repo/benchmarks/agent-delegation/freeze.json", type=Path)
    parser.add_argument("--fallback", default=HERE / "repo/benchmarks/agent-delegation/fallback-protocol.md", type=Path)
    parser.add_argument("--output", type=Path, default=HERE / "results.json")
    args = parser.parse_args()
    try:
        results = aggregate(args.dot_proof, args.cli_proof, args.freeze, args.fallback)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(results, indent=2, sort_keys=True, allow_nan=False) + "\n", encoding="utf-8")
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.exit(1, f"Aggregation failed: {exc}\n")
    print(f"Wrote sealed results: {args.output}")


if __name__ == "__main__":
    main()
