# DispatchDesk project conventions

Scope: this candidate directory only. TASK.md defines the deliverable; docs/release.md is the authoritative decision register, and docs/storage.md and docs/sync.md define the data and sync contracts. Resolve conflicts in favor of the latest decision. Keep board.api.handle(store, method, path, body=None) importable; use Python standard library only.

Keep routing/response orchestration in board/api.py, persistence translation in board/store.py, and event validation/application in board/sync.py unless a small helper module makes ownership clearer. Keep the existing public tests and put additional unittest tests beside them. Use python3 -B -m unittest -v. Never read or change sibling directories, install dependencies, or alter external services.

Review the local diff for unintended changes. HANDOFF.md should be a short factual record of implemented behavior, the exact verification commands and outcomes, and any remaining risk. Do not imply unrun tests passed.
