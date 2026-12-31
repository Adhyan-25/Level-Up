#!/usr/bin/env python3
"""Verify and replay saved HoldLedger proof, with no new model calls.

Only replay a trusted benchmark archive: this executes submitted Python.
ZIP/manifest validation protects extraction, not against malicious programs.
For authenticity, pin the expected archive digest and/or the pre-run grader
manifest digest obtained independently (e.g. from the freeze commit).
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import tempfile
from zipfile import BadZipFile, ZIP_DEFLATED, ZIP_STORED, ZipFile

MAX_ARCHIVE = 8 * 1024 * 1024
MAX_TOTAL = 32 * 1024 * 1024
MAX_MEMBER = 4 * 1024 * 1024
MAX_MEMBERS = 2048
GROUPS = ("correctness", "integration", "regression")
ARMS = ("single", "team")
DIGEST = re.compile(r"[0-9a-f]{64}")
COMPONENT = re.compile(r"[a-zA-Z0-9_.-]{1,120}")
RESERVED = {"CON", "PRN", "AUX", "NUL", *("COM"+str(n) for n in range(1, 10)),
            *("LPT"+str(n) for n in range(1, 10))}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def safe_name(name):
    """Portable ASCII relative path; prevent Windows drive/ADS/device aliases."""
    require(len(name) <= 512 and name, "empty or oversized member name")
    parts = name.split("/")
    for part in parts:
        require(COMPONENT.fullmatch(part) is not None and part not in (".", "..")
                and not part.endswith(".")
                and part.split(".")[0].upper() not in RESERVED,
                f"unsafe ZIP/manifest path: {name!r}")
    return str(PurePosixPath(name))


def check_digest(got, want, label):
    require(isinstance(want, str) and DIGEST.fullmatch(want) is not None,
            f"invalid SHA-256 for {label}")
    require(got == want, f"SHA-256 mismatch: {label}")


def parse_manifest(data):
    """Canonical SHA256SUMS, two-space separator, every regular member listed."""
    records = {}
    aliases = set()
    for line in data.decode("ascii").splitlines():
        m = re.fullmatch(r"([0-9a-f]{64})  (.+)", line)
        require(m is not None, "invalid SHA256SUMS record")
        digest, name = m.groups()
        safe_name(name)
        require(name.casefold() not in aliases, f"duplicate checksum path: {name}")
        records[name] = digest
        aliases.add(name.casefold())
    require(records, "empty SHA256SUMS")
    return records


def inspect_zip(archive):
    """Preflight all entry metadata before reading, writing or running members."""
    members = {}
    nodes = {}
    total = 0
    infos = archive.infolist()
    require(0 < len(infos) <= MAX_MEMBERS, "invalid ZIP member count")
    for info in infos:
        require(info.filename == info.orig_filename, "member name was truncated")
        is_dir = info.is_dir()
        name = safe_name(info.filename[:-1] if is_dir else info.filename)
        kind = stat.S_IFMT(info.external_attr >> 16)
        require(kind in (0, stat.S_IFDIR if is_dir else stat.S_IFREG),
                f"non-regular ZIP member: {name}")
        require(info.compress_type in (ZIP_STORED, ZIP_DEFLATED), "unsupported compression")
        require(not info.flag_bits & 1, "encrypted ZIP member")
        require(0 <= info.file_size <= MAX_MEMBER and info.compress_size >= 0,
                f"oversized ZIP member: {name}")
        require(not is_dir or info.file_size == 0, "nonempty directory member")
        total += info.file_size
        require(total <= MAX_TOTAL, "oversized ZIP contents")
        parts = name.split("/")
        for i in range(1, len(parts)+1):
            prefix = "/".join(parts[:i])
            key = prefix.casefold()
            want = "dir" if i < len(parts) or is_dir else "file"
            record = nodes.get(key)
            require(record is None or record == (prefix, want),
                    f"colliding ZIP paths: {prefix}")
            nodes[key] = (prefix, want)
        require(name not in members, f"duplicate ZIP member: {name}")
        members[name] = info
    return {name: info for name, info in members.items() if not info.is_dir()}


def read_member(archive, info):
    # Bounded read *after* size preflight. ZipFile also verifies CRC at EOF.
    with archive.open(info) as stream:
        data = stream.read(MAX_MEMBER + 1)
    require(len(data) == info.file_size and len(data) <= MAX_MEMBER,
            f"actual size mismatch: {info.filename}")
    return data


def extract_verified(archive_path, target, wanted_archive=None):
    require(archive_path.is_file() and 0 < archive_path.stat().st_size <= MAX_ARCHIVE,
            "missing or oversized proof ZIP")
    # Use the same bounded bytes for digest and reading, eliminating a file race.
    from io import BytesIO
    with archive_path.open("rb") as stream:
        raw = stream.read(MAX_ARCHIVE + 1)
    require(0 < len(raw) <= MAX_ARCHIVE, "oversized proof ZIP")
    archive_digest = sha(raw)
    if wanted_archive is not None:
        check_digest(archive_digest, wanted_archive, "archive")
    with ZipFile(BytesIO(raw)) as archive:
        files = inspect_zip(archive)
        require("SHA256SUMS" in files, "missing root SHA256SUMS")
        manifest = read_member(archive, files["SHA256SUMS"])
        records = parse_manifest(manifest)
        require(set(files) - {"SHA256SUMS"} == records.keys(),
                "root SHA256SUMS does not cover every file exactly once")
        for name, expected in records.items():
            data = read_member(archive, files[name])
            check_digest(sha(data), expected, name)
            destination = target / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        (target / "SHA256SUMS").write_bytes(manifest)
    return archive_digest


def load_json(path):
    def pairs(values):
        result = {}
        for k, v in values:
            require(k not in result, f"duplicate JSON key: {k}")
            result[k] = v
        return result
    def constant(value):
        raise ValueError(f"non-finite number in {path.name}: {value}")
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=pairs,
                      parse_constant=constant)


def verify_grader(root, wanted_grader=None):
    grader = root / "grader"
    data = (grader / "SHA256SUMS").read_bytes()
    manifest_digest = sha(data)
    if wanted_grader is not None:
        check_digest(manifest_digest, wanted_grader, "frozen grader manifest")
    records = parse_manifest(data)
    files = {p.relative_to(grader).as_posix() for p in grader.rglob("*") if p.is_file()}
    # controls.json is a post-protocol proof receipt, covered by root manifest.
    require(records.keys() <= files and files - records.keys() <= {"SHA256SUMS", "controls.json"},
            "unlisted or missing grader file")
    require("grade.py" in records, "grade.py is not frozen")
    for name, expected in records.items():
        check_digest(sha((grader / name).read_bytes()), expected, f"grader/{name}")
    freeze = load_json(root / "freeze.json")
    require(isinstance(freeze, dict), "invalid freeze.json")
    frozen = freeze.get("grader_manifest_sha256")
    if frozen is not None:
        check_digest(manifest_digest, frozen, "freeze.json grader manifest")
    return manifest_digest


def counts(values, label):
    require(isinstance(values, dict), f"invalid counts: {label}")
    passed, total = values.get("passed"), values.get("total")
    require(type(passed) is int and type(total) is int and 0 <= passed <= total,
            f"invalid integer counts: {label}")
    return {"passed": passed, "total": total}


def canonical_grade(grade, grader_digest):
    """Compare exact check outcomes and partition counts, not diagnostics/paths."""
    require(isinstance(grade, dict) and type(grade.get("schema_version")) is int
            and grade["schema_version"] == 1, "unknown grade schema")
    check_digest(grader_digest, grade.get("grader_manifest_sha256"), "grade freeze")
    require(isinstance(grade.get("groups"), dict) and set(grade["groups"]) == set(GROUPS),
            "grade group mismatch")
    require(isinstance(grade.get("checks"), list), "missing check records")
    checks = {}
    for row in grade["checks"]:
        require(isinstance(row, dict), "malformed check record")
        key, group, passed = row.get("id"), row.get("group"), row.get("passed")
        require(isinstance(key, str) and bool(key) and key not in checks
                and group in GROUPS and type(passed) is bool, "malformed/duplicate check")
        checks[key] = (group, passed)
    groups = {}
    for group in GROUPS:
        outcomes = [passed for g, passed in checks.values() if g == group]
        actual = {"passed": sum(outcomes), "total": len(outcomes)}
        recorded = counts(grade["groups"][group], group)
        require(actual == recorded and actual["total"] > 0, f"grade totals mismatch: {group}")
        groups[group] = recorded
    return groups, checks


def compare_results(condition, grade, arm):
    groups, checks = grade
    for group in GROUPS:
        require(counts(condition.get(group), f"{arm}.{group}") == groups[group],
                f"results/grade counts mismatch: {arm}.{group}")
    failed = condition["integration"].get("failed_checks")
    expected = sorted(key for key, (group, passed) in checks.items()
                      if group == "integration" and not passed)
    require(isinstance(failed, list) and all(isinstance(key, str) for key in failed)
            and sorted(failed) == expected, f"results/grade integration failures mismatch: {arm}")


def run_grader(root, arm, output):
    env = {"PATH": os.defpath, "HOME": str(output.parent), "TZ": "UTC",
           "PYTHONIOENCODING": "utf-8", "PYTHONHASHSEED": "0",
           "PYTHONDONTWRITEBYTECODE": "1"}
    if "SYSTEMROOT" in os.environ:
        env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
    proc = subprocess.run([sys.executable, "-B", "-s", str(root/"grader/grade.py"),
                           str(root/arm), "--output", str(output)],
                          env=env, cwd=output.parent, timeout=600, check=False)
    require(proc.returncode == 0 and output.is_file(), f"grader did not finish: {arm}")
    require(output.stat().st_size <= MAX_MEMBER, "oversized grade output")
    return load_json(output)


def verify_proof(path, *, archive_sha256=None, grader_manifest_sha256=None, verify_only=False):
    with tempfile.TemporaryDirectory(prefix="holdledger-replay-") as tmp:
        work = Path(tmp)
        root = work / "proof"
        root.mkdir()
        archive_digest = extract_verified(path, root, archive_sha256)
        grader_digest = verify_grader(root, grader_manifest_sha256)
        results = load_json(root / "results.json")
        require(isinstance(results, dict) and isinstance(results.get("conditions"), dict),
                "invalid results.json")
        conditions = results["conditions"]
        require(set(conditions) == set(ARMS), "expected exactly single and team conditions")
        summary = {}
        # Validate both recorded conditions before executing either one.
        for arm in ARMS:
            condition = conditions[arm]
            require(isinstance(condition, dict) and isinstance(condition.get("status"), str)
                    and bool(condition["status"]), f"invalid condition status: {arm}")
            grade_path = root / f"{arm}-grade.json"
            if condition["status"] in ("not-run", "not_run"):
                reason = condition.get("reason", condition.get("error"))
                require(isinstance(reason, str) and bool(reason.strip()), f"missing not-run reason: {arm}")
                require(all(condition.get(g) is None for g in GROUPS) and not grade_path.exists(),
                        f"not-run condition has grade: {arm}")
                summary[arm] = {"status": condition["status"], "replayed": False, "reason": reason}
                continue
            require((root / arm / "holdledger").is_dir(), f"missing submission: {arm}")
            recorded = canonical_grade(load_json(grade_path), grader_digest)
            compare_results(condition, recorded, arm)
            summary[arm] = {"status": condition["status"], "groups": recorded[0], "replayed": False}
        if not verify_only:
            for arm in ARMS:
                if "groups" not in summary[arm]:
                    continue
                expected = canonical_grade(load_json(root / f"{arm}-grade.json"), grader_digest)
                output_dir = work / arm
                output_dir.mkdir()
                actual = canonical_grade(run_grader(root, arm, output_dir/"grade.json"), grader_digest)
                require(expected == actual, f"replayed score/check partition mismatch: {arm}")
                summary[arm]["replayed"] = True
        return {"verified": True, "verification_only": verify_only,
                "archive_sha256": archive_digest, "grader_manifest_sha256": grader_digest,
                "independent_archive_pin": archive_sha256 is not None,
                "independent_grader_pin": grader_manifest_sha256 is not None,
                "conditions": summary}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--archive-sha256")
    parser.add_argument("--grader-manifest-sha256")
    parser.add_argument("--verify-only", action="store_true", help="Do not execute archived Python")
    args = parser.parse_args()
    try:
        result = verify_proof(args.archive, archive_sha256=args.archive_sha256,
                              grader_manifest_sha256=args.grader_manifest_sha256,
                              verify_only=args.verify_only)
    except (ValueError, OSError, BadZipFile, RuntimeError, subprocess.TimeoutExpired) as e:
        parser.exit(1, f"Proof verification failed: {e}\n")
    print(json.dumps(result, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
