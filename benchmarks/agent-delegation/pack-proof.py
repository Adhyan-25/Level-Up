#!/usr/bin/env python3
"""Create a deterministic, bounded ZIP from an explicit proof staging directory.

Never packages an entire repository/session directory. Does not launch a model,
read Codex session stores, or execute candidates. Review curated inputs before
publishing: defensive privacy checks are not a complete secret detector.
"""
import argparse
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import re
import stat
import zipfile

from replay_proof import (MAX_ARCHIVE, MAX_TOTAL, MAX_MEMBER, MAX_MEMBERS,
                          sha, safe_name, require, parse_manifest, inspect_zip)

BLOCKED = {"git", "codex", "agents", "auth", "credentials", "secrets", "cookies",
           "session", "sessions", "raw", "transcript", "transcripts", "reasoning",
           "analysis", "private-reasoning", "chain-of-thought", "thinking",
           "agent-final", "__pycache__", "node_modules"}
SENSITIVE_KEYS = {"reasoning", "analysis", "private_reasoning", "chain_of_thought",
                  "reasoning_text", "reasoning_content", "analysis_text", "thinking",
                  "raw_session", "raw_sessions", "raw_events", "raw_transcript", "raw_output",
                  "authorization", "api_key", "access_token", "refresh_token",
                  "client_secret", "password", "cookie", "session_token", "credentials",
                  "credential", "auth_json", "session_history"}
SECRET = re.compile(r"\b(?:sk-[A-Za-z0-9_-]{15,}|gh[pousr]_[A-Za-z0-9_]{15,}|"
                    r"github_pat_[A-Za-z0-9_]{15,}|Bearer\s+[A-Za-z0-9._-]{20,})")
NATIVE_ROLES = {"single": ("single",), "team": ("normalize", "allocate", "report", "integrator")}
FAILED = "infra_or_provider_failure"


def safe_source_name(name):
    safe_name(name)
    for part in name.split("/"):
        stem = part.rsplit(".", 1)[0].casefold().replace("_", "-")
        require(not part.startswith(".") and part.casefold() not in BLOCKED
                and stem not in BLOCKED and not stem.startswith(
                    ("session-", "rollout-", "transcript-", "raw-", "reasoning-",
                     "private-reasoning-", "chain-of-thought-", "auth-", "credential-")),
                f"private/raw path refused: {name}")
    require(not name.endswith((".log", ".pyc", ".pyo")), f"raw/cache file refused: {name}")


def json_value(text):
    def pairs(values):
        result = {}
        for k, v in values:
            require(k not in result, f"duplicate JSON key: {k}")
            result[k] = v
        return result
    def constant(value):
        raise ValueError(f"non-finite number: {value}")
    return json.loads(text, object_pairs_hook=pairs, parse_constant=constant)


def check_json_privacy(value, name):
    if isinstance(value, dict):
        for key, item in value.items():
            normalized = key.casefold().replace("-", "_")
            require(normalized not in SENSITIVE_KEYS or item is None,
                    f"potential private/raw field {key!r} in {name}")
            require(not (normalized in ("type", "event", "kind")
                         and item in ("reasoning", "private_reasoning", "analysis")),
                    f"private/raw event in {name}")
            check_json_privacy(item, name)
    elif isinstance(value, list):
        for item in value:
            check_json_privacy(item, name)


def scan_text(name, data):
    text = data.decode("utf-8")
    require(not SECRET.search(text), f"possible credential in {name}")
    if name.endswith(".json"):
        check_json_privacy(json_value(text), name)
    elif name.endswith(".jsonl"):
        for line in text.splitlines():
            check_json_privacy(json_value(line), name)


def collect_staging(source):
    """Capture only explicitly staged regular text files; reject rather than skip."""
    require(source.is_dir() and not source.is_symlink(), "staging must be a real directory")
    source = source.resolve()
    files, aliases = {}, {}
    total = 0
    for folder, dirs, names in os.walk(source, followlinks=False):
        for member in sorted(dirs + names):
            path = Path(folder) / member
            name = path.relative_to(source).as_posix()
            safe_source_name(name)
            require(name.casefold() not in aliases, f"case-colliding staged path: {name}")
            aliases[name.casefold()] = name
            mode = path.lstat().st_mode
            if member in dirs:
                require(stat.S_ISDIR(mode), f"staged symlink/non-directory refused: {name}")
                continue
            require(stat.S_ISREG(mode), f"staged symlink/non-file refused: {name}")
            with path.open("rb") as stream:
                data = stream.read(MAX_MEMBER + 1)
            require(len(data) <= MAX_MEMBER, f"oversized staged file: {name}")
            total += len(data)
            require(total <= MAX_TOTAL and len(files) < MAX_MEMBERS - 2,
                    "oversized staging directory")
            scan_text(name, data)
            files[name] = data
    require(files, "empty staging directory")
    return files


def stamp(value):
    require(isinstance(value, str), "missing timestamp")
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    require(dt.tzinfo is not None and dt.utcoffset() is not None, "timestamp lacks timezone")
    return dt.astimezone(timezone.utc)


def json_file(files, path):
    require(path in files, f"missing {path}")
    return json_value(files[path].decode("utf-8"))


def snapshot(files, prefix):
    return {name[len(prefix):]: sha(data) for name, data in files.items()
            if name.startswith(prefix)}


def verify_native_abort(files, native, starter, freeze_commit, freeze_utc):
    """Validate archived native CLI failure receipts without launching CLI."""
    safe_source_name(native)
    safe_source_name(starter)
    require(isinstance(freeze_commit, str) and re.fullmatch(r"[0-9a-f]{40}", freeze_commit),
            "provide the native protocol's full freeze commit SHA")
    freeze_at = stamp(freeze_utc)
    manifest_freeze = None
    if "freeze.json" in files:
        manifest_freeze = stamp(json_file(files, "freeze.json")["frozen_at_utc"])
        require(abs((manifest_freeze-freeze_at).total_seconds()) < 2,
                "Git and freeze manifest timestamps materially disagree")
    prefix = native + "/"
    baseline = snapshot(files, starter + "/")
    require("TASK.md" in baseline and "holdledger/pipeline.py" in baseline,
            "missing frozen starter")
    expected_files = set()
    previous_end = freeze_at
    participants = []
    arms = {}
    for arm, roles in NATIVE_ROLES.items():
        arm_prefix = f"{prefix}{arm}/"
        arm_path = arm_prefix + "arm.json"
        patch_path = arm_prefix + "submission.patch"
        expected_files.update((arm_path, patch_path))
        receipt = json_file(files, arm_path)
        begin, end = stamp(receipt["start_utc"]), stamp(receipt["end_utc"])
        require(previous_end <= begin <= end and freeze_at < begin,
                f"native arm precedes freeze or overlaps earlier arm: {arm}")
        require(manifest_freeze is None or manifest_freeze < begin,
                f"native arm precedes manifest freeze: {arm}")
        previous_end = end
        expected_files.update(arm_prefix + "submission/" + name for name in baseline)
        require(snapshot(files, arm_prefix + "submission/") == baseline,
                f"native submission differs from frozen starter: {arm}")
        require(files.get(patch_path) == b"" and receipt["patch_sha256"] == sha(b""),
                f"nonempty/unmatched native patch: {arm}")
        require(receipt["arm"] == arm and receipt["status"] == FAILED
                and receipt["participant_count"] == len(roles)
                and receipt["per_role_status"] == {role: FAILED for role in roles},
                f"incorrect native arm status/count: {arm}")
        require(receipt["usage_complete"] is False and receipt["cost_usd"] is None
                and all(v is None for v in receipt["tokens"].values())
                and all(v is None for v in receipt["observed_usage_partial_sums"].values()),
                f"native arm contains unobserved usage claims: {arm}")
        require(receipt["child_delegation_observed"] is False,
                f"native child delegation reported: {arm}")
        coordination = receipt["coordination"]
        require(coordination["accepted_specialist_source_bytes"] == 0
                and coordination["factual_worker_notes"] == 0
                and coordination["scope_rejections"] == 0
                and coordination["merge_conflicts"] == []
                and coordination["integrator_changed_worker_files"] == [],
                f"native arm had unexpected edits/coordination: {arm}")
        handoffs = coordination["handoff_records"]
        if arm == "single":
            require(handoffs == [] and coordination["serialized_handoff_bytes"] == 0,
                    "unexpected single-arm handoffs")
        else:
            require(handoffs == [{"from": role, "to": "integrator", "status": FAILED,
                                  "files": [], "factual_note": None} for role in roles[:-1]]
                    and coordination["serialized_handoff_bytes"] ==
                        len(json.dumps(handoffs, sort_keys=True).encode()),
                    "native team handoff receipt mismatch")
        worker_ends, active = [], 0.0
        readonly = 0
        for role in roles:
            part_prefix = arm_prefix + "participants/" + role + "/"
            expected_files.update(part_prefix + name for name in
                                  ("participant.json", "participant.patch", "events.jsonl",
                                   "prompt.txt", "common-prompt.txt"))
            part = json_file(files, part_prefix + "participant.json")
            start, finish = stamp(part["start_utc"]), stamp(part["end_utc"])
            require(begin <= start <= finish <= end,
                    f"native participant out of arm bounds: {arm}/{role}")
            if role == "integrator":
                require(all(t <= start for t in worker_ends), "integrator preceded native specialists")
            worker_ends.append(finish)
            require(part["role"] == role and part["status"] == FAILED
                    and type(part["exit_code"]) is int and part["exit_code"] != 0
                    and part["thread_started"] is False and part["turns_completed"] == 0
                    and part["turn_usage"] == [] and part["usage_complete"] is False
                    and part["timed_out"] is False and part["model_served"] is None
                    and part["effort_served"] is None and part["cost_usd"] is None
                    and part["changed_files"] == [] and part["handoff"] is None
                    and part["json_file_answer_valid"] is False
                    and part["observed_child_agent_tool"] is False
                    and part["cli_item_counts"] == {} and part["rejected_edits"] == []
                    and part["rejected_symlinks"] == [],
                    f"native participant did not establish pre-thread abort: {arm}/{role}")
            errors = part["stderr_or_error_categories"]
            require(errors == {"readonly": 2}, f"native abort category mismatch: {arm}/{role}")
            readonly += errors["readonly"]
            require(files.get(part_prefix+"participant.patch") == b"",
                    f"nonempty native participant patch: {arm}/{role}")
            prompt = files[part_prefix+"prompt.txt"]
            require(part["prompt_sha256"] == sha(prompt) and part["prompt_utf8_bytes"] == len(prompt),
                    f"native prompt mismatch: {arm}/{role}")
            events = [json_value(line) for line in
                      files[part_prefix+"events.jsonl"].decode().splitlines()]
            require(len(events) == 2 and events[0]["event"] == "participant.start"
                    and events[0]["role"] == role and events[1]["event"] == "participant.end"
                    and events[1]["exit_code"] == part["exit_code"]
                    and events[1]["timed_out"] is False
                    and 0 <= events[0]["at_s"] <= events[1]["at_s"],
                    f"native abort event stream mismatch: {arm}/{role}")
            require(abs(part["active_s"]-(finish-start).total_seconds()) < 0.02,
                    f"native active time mismatch: {arm}/{role}")
            active += part["active_s"]
            participants.append({"arm": arm, "role": role, "exit_code": part["exit_code"],
                                 "thread_started": False, "turns_completed": 0,
                                 "readonly_records": errors["readonly"],
                                 "seconds_after_freeze": (start-freeze_at).total_seconds()})
        require(abs(receipt["aggregate_active_s"]-active) < 0.001
                and abs(receipt["wall_s"]-(end-begin).total_seconds()) < 0.02,
                f"native arm time mismatch: {arm}")
        arms[arm] = {"status": FAILED, "participant_count": len(roles),
                     "wall_s": receipt["wall_s"], "aggregate_active_s": receipt["aggregate_active_s"],
                     "readonly_records": readonly, "unchanged_starter_files": len(baseline),
                     "start_after_freeze_s": (begin-freeze_at).total_seconds(),
                     "start_after_manifest_freeze_s": (begin-manifest_freeze).total_seconds()
                         if manifest_freeze is not None else None,
                     "quality_score": None, "total_tokens": None, "cost_usd": None}
    require({p for p in files if p.startswith(prefix)} == expected_files,
            "unexpected or missing native proof files")
    return {"schema_version": 1, "verification": "archived receipts and unchanged snapshots only",
            "note": "No CLI was rerun; the supplied Git commit timestamp is a chronology anchor, not an independent timestamp authority.",
            "freeze_commit": freeze_commit, "freeze_utc": freeze_at.isoformat(),
            "manifest_frozen_at_utc": manifest_freeze.isoformat() if manifest_freeze is not None else None,
            "native_participants": len(participants), "native_threads_started": 0,
            "native_turns_completed": 0, "native_readonly_error_records": sum(a["readonly_records"] for a in arms.values()),
            "arms": arms, "participants": participants}


def make_manifest(files):
    return "".join(f"{sha(data)}  {name}\n" for name, data in sorted(files.items())).encode()


def pack(source, output, *, native=None, starter="starter", freeze_commit=None, freeze_utc=None):
    require(not output.exists() and not output.is_symlink(), "output already exists; refusing overwrite")
    require(not output.resolve().is_relative_to(source.resolve()), "output must be outside staging")
    files = collect_staging(source)
    old_manifest = files.pop("SHA256SUMS", None)
    if native is not None:
        receipt = verify_native_abort(files, native, starter, freeze_commit, freeze_utc)
        encoded = (json.dumps(receipt, sort_keys=True, indent=2, allow_nan=False)+"\n").encode()
        prior = files.get("native-cli-verification.json")
        if prior is not None:
            require(prior == encoded, "staged native verification disagrees with freshly checked receipt")
        files["native-cli-verification.json"] = encoded
    elif any(p.startswith("native-cli/") for p in files):
        raise ValueError("native CLI records require explicit --native-relpath and freeze anchor")
    manifest = make_manifest(files)
    if old_manifest is not None:
        require(parse_manifest(old_manifest) == parse_manifest(manifest), "staged SHA256SUMS is stale")
    files["SHA256SUMS"] = manifest
    require(len(files) <= MAX_MEMBERS and sum(map(len, files.values())) <= MAX_TOTAL,
            "proof exceeds archive content limits")
    mem = io.BytesIO()
    with zipfile.ZipFile(mem, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    raw = mem.getvalue()
    require(len(raw) <= MAX_ARCHIVE, "compressed proof exceeds budget")
    # Reopen actual bytes and verify them against memory before publication.
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries = inspect_zip(archive)
        require(entries.keys() == files.keys(), "archive member mismatch")
        for name, data in files.items():
            require(archive.read(name) == data, f"packed data mismatch: {name}")
    with output.open("xb") as fh:
        fh.write(raw)
    return {"archive_bytes": len(raw), "archive_sha256": sha(raw), "members": len(files),
            "uncompressed_bytes": sum(map(len, files.values())),
            "native_verified": native is not None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("staging", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--native-relpath")
    parser.add_argument("--starter-relpath", default="starter")
    parser.add_argument("--freeze-commit")
    parser.add_argument("--freeze-utc")
    args = parser.parse_args()
    try:
        result = pack(args.staging, args.output, native=args.native_relpath,
                      starter=args.starter_relpath, freeze_commit=args.freeze_commit,
                      freeze_utc=args.freeze_utc)
    except (ValueError, OSError, KeyError, TypeError, zipfile.BadZipFile) as exc:
        parser.exit(1, f"Proof packaging failed: {exc}\n")
    print(json.dumps(result, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
