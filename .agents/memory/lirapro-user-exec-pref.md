---
name: LiraPro user execution preference
description: User requires careful reading and confirmation of intent before implementing UI changes — especially for positioning, color semantics, and text wording.
---

## Rule
Before implementing any UI change, re-read the requirement fully and confirm the exact intent:
- **Positioning**: "أسفل نص X" = directly below element X in the same column. "في الوسط" = horizontally centered within that column (use `self-center` on a flex-col child).
- **Color semantics**: "أبيض غامق" = off-white / near-white (e.g. `#e2e8f0`) — NOT golden, NOT gray-blue. On colored gradient backgrounds (metal cards) use `#f1f5f9`.
- **Text changes**: if user says change wording, change the exact string as stated — don't abbreviate or reinterpret.

**Why:** User explicitly flagged that requirements were not being executed correctly and asked for careful understanding to be saved.

**How to apply:** On any LiraPro UI task, pause and map each sub-requirement to a specific code location before writing a single edit. If placement is ambiguous, prefer re-reading the relevant JSX rather than guessing.
