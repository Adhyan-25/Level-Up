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
