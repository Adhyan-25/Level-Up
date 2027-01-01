"""The two opt-in files must exactly match the measured Codex project."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

public = Path(__file__).resolve().parents[1] / "dist"
kit = public / "downloads/level-up-coach-auto"
study = json.loads((public / "research/coach-auto.json").read_bytes())
files = {
    "coach-auto/AGENTS.md": ("project-rule.md", study["ruleSha256"]),
    "coach-auto/.agents/skills/level-up-coach-auto/SKILL.md": ("SKILL.md", study["autoSha256"]),
}
with ZipFile(kit / "coach-auto.zip") as archive:
    assert sorted(archive.namelist()) == sorted(files)
    for name, (file, digest) in files.items():
        data = archive.read(name)
        assert data == (kit / file).read_bytes()
        assert hashlib.sha256(data).hexdigest() == digest
assert (kit / "project-rule.md").read_text(encoding="utf8").strip() == study["pointer"]
assert (kit / "readme-rule.md").read_text(encoding="utf8").strip() == study["controlRule"]
assert (kit / "SKILL.md").read_bytes().startswith(b"---\nname: level-up-coach-auto\n")
print("Coach Auto archive and measured project instructions match")

baseline = hashlib.sha256((kit / "readme-rule.md").read_bytes()).hexdigest()
for version in ("focus", "check"):
    name = "level-up-coach-" + version
    evidence = json.loads((public / f"research/coach-{version}.json").read_bytes())
    assert evidence["baselineSha256"] == baseline
    measured = {
        f"{name}/AGENTS.md": evidence["ruleSha256"],
        f"{name}/.agents/skills/{name}/SKILL.md": evidence["skillSha256"],
    }
    with ZipFile(public / "downloads" / name / f"{name}.zip") as archive:
        assert sorted(archive.namelist()) == sorted(measured)
        for entry, digest in measured.items():
            assert hashlib.sha256(archive.read(entry)).hexdigest() == digest
    print(name, "matches study")
