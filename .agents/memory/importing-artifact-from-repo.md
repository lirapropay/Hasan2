---
name: Importing an artifact from an external repo
description: Pitfalls when bringing an externally-cloned app directory into this workspace's artifact registry.
---

- `rsync` is not installed in this environment. Use `cp -a`/`cp -r` (or `git checkout <ref> -- <path>`) to copy directory trees, not `rsync`. A shell script without `set -e` will silently continue past a failed `rsync` and proceed to delete source files — always add `set -e` (or check exit codes) before any script step that deletes/moves after a copy.
- `createArtifact` refuses to create a directory that already exists (`ARTIFACT_DIR_EXISTS`). If importing real app content into a slug that must match an existing folder, temporarily rename the real folder aside, run `createArtifact` to get a fresh scaffold + registration (including the port-bound `.replit-artifact/artifact.toml`), then merge the real content back in — but do this copy with `cp`, verify it landed, and only delete the temp folder after confirming the merge succeeded.
- The platform matches/derefs artifacts by the `id` field *inside* `.replit-artifact/artifact.toml`, not by directory path. If two directories each contain a toml with the same `id`, `listArtifacts()`/workflow generation will show duplicate entries for that one id until one of the tomls (or its containing directory) is removed.
- If a working-tree change (mv/rm) is made without committing after a `git reset --hard <ref>`, the original files are still recoverable from that ref's tree via `git checkout <ref> -- <path>` — this is a safety net worth using immediately when a destructive shell step fails partway through, rather than trying to reconstruct files by hand.
