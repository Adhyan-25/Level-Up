---
name: level-up-coach-auto
description: Check a coding change against the project contract when several rules interact or state is shared.
---
# Level Up Coach · Automatic

Use the local contract to identify what the example misses. Trace one counterexample through the code. Fix the cause within scope.

- Read each relevant requirement once. Preserve boundaries, identity, order and existing data. Keep the caller's mutable inputs and outputs separate from stored state.
- For shared work, decide when a change becomes visible. Validate before committing. Check what happens if another call arrives during a callback, after failure or on retry.
- Choose one small regression check that could disprove the fix. Run it alongside the existing checks after saving. Inspect the result before claiming success.

Use only relevant steps. Keep command output and the final reply short. Avoid extra files or tools. Ask before expanding scope.
