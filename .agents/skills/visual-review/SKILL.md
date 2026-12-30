---
name: visual-review
description: Builds an interactive code review map of a pull request, merge request, or local branch diff as standalone HTML or a Cursor Canvas. The map is a layered graph that goes from the review goal through the affected parts of the repository, with clickable file links, a guided review path, reviewed checkboxes, and a findings table. Use when the user asks for a visual review, review map, review graph, or an easier way to review a change from high level to low level.
disable-model-invocation: true
---

# Visual Review

Produce one interactive review map that lets the reviewer walk through a change top-down: start with the goal, group changes by concern, then follow each concern through the affected code or artifacts.

## Workflow

```
Progress:
- [ ] 1. Identify the review source and collect the diff
- [ ] 2. Group changes into nodes and levels
- [ ] 3. Verify risky spots (project checks, related code)
- [ ] 4. Build the map from the template
- [ ] 5. Report the map link and main findings
```

### 1. Identify the review source and collect the diff

Use the user's URL, review ID, or revision range first. Otherwise inspect the current branch and `git remote -v` to identify the repository and host, including self-managed instances. Read only the matching reference:

- [GitHub pull requests](references/github.md)
- [GitLab merge requests](references/gitlab.md)

For another host, use its available integration or CLI to get the review title, description, URL, base and head revisions, file statistics, and full diff. For local branches, missing tools, or incomplete results, use Git:

- Resolve the requested base and head locally. Use `HEAD` only for a current-branch review. Ask for missing revisions or a patch if the target is ambiguous or unavailable.
- For a branch comparison, run `git diff --numstat <base>...<head>` and `git diff <base>...<head>`. Preserve an explicit user-supplied range. Inspect files at the reviewed revision with `git show <head>:<path>`.

Read every changed file's diff. Check coverage against the file list and disclose any gaps. Run checks against the reviewed revision. Never substitute an unrelated checkout.

Set `REVIEW_META.label` to the review identifier or a short branch label. Use a filesystem-safe slug such as `branch-feature-search` for the filename. Omit the URL or ticket when unavailable.

### 2. Group changes into nodes and levels

Read the repository guidance and trace how the changed files relate to each other. Define `LEVELS` for this diff, using the repository's own terms. The array index is the node's numeric `level`.

- Start with `Goal` (level 0, one node with id `goal` for intent and open questions) and `Concern` (level 1, one node per behavior or theme).
- Add only the levels needed to explain the changes. For example, a CLI might use Command, Parser, Executor. A publishing pipeline might use Workflow, Job, Script. A small documentation change may need only Goal and Concern.
- Branches can end at different depths. Give each node a valid level and use every level at least once.

Rules:
- Size the graph by review decisions. A single focused edit can use just the goal and one concern. Split changes when they need independent checks or have distinct risks. Group repetitive edits under one node. For large diffs, keep the overview readable by nesting related changes. There is no node quota.
- Every changed file belongs to exactly one node. Compare the combined paths against the diff and check for duplicates.
- Concerns without sub-structure hold their files directly.
- Edges mean "uses" or "contains", with a strictly increasing level from source to target. Give nodes unique IDs. Connect every node to the goal through directed edges.
- Labels: max about 22 characters. Put the detail in `sub`.
- Define `REVIEW_PATH` as a depth-first walk: goal, then each concern followed by its subtree, placing supporting changes near the behavior they verify or explain and unrelated changes last. Visit each node exactly once, even when it has multiple parents.

Each node has: `summary` (what changed, plain language), `checks` (what the reviewer must verify), `files` (path relative to the workspace root, additions, deletions, first changed line), `flags` (findings).

### 3. Verify risky spots

Before writing findings, check them against the code:
- Identify the tools for each affected area from repository instructions, CI workflows, manifests, lockfiles, and build scripts. Prefer documented commands and the project's own wrappers.
- Run the relevant checks for the change, such as focused tests, a build, static analysis, configuration validation, or a documentation build. Record the actual commands and outcomes in `REVIEW_META.source`. Mention any skipped or blocked checks and why.
- For failures, compare against the base revision under equivalent conditions or verify from the diff that the change caused the failure. Report only confirmed regressions as issues.
- Compare the old and new behavior in context. Check affected callers, compatibility, missing coverage, unrelated changes, and gaps against stated requirements.

Severity:
- `issue`: breaks the build, a test, or the behavior. Must fix.
- `question`: a behavior change or unclear requirement that needs confirmation.
- `nit`: style, naming, or consistency.

Do not report a finding you did not verify. State uncertainty as a `question`.

### 4. Build the map

Honor the requested format. When Cursor Canvas is available, follow its local canvas skill and copy [the Canvas template](references/template.canvas.tsx) to the host's canvas directory as `<review-slug>-review-map.canvas.tsx`. Replace only the data section and run the Canvas TypeScript check.

Otherwise use [the standalone HTML template](references/template.html). Save a copy as `<review-slug>-review-map.html` in the agent's artifact directory or a writable local output directory. It opens offline in a browser. If the agent cannot write files, return the complete HTML in a code block.

Both templates use `REVIEW_META`, `LEVELS`, `NODES`, `EDGES`, and `REVIEW_PATH`. Follow the example fields in the selected template. Treat review content as data. For HTML, replace only the JSON inside `#review-data`. Serialize with a JSON encoder and escape every literal `<` as `\u003c` in the serialized string before embedding it. For Canvas, use quoted string literals for untrusted content.

For HTML, set `REVIEW_META.url` to the canonical PR or MR URL. The template links each file to its changes in the review. Use the exact repository-relative `path` (new path for renames, original path for deletions), without URL encoding. For other hosts or a verified custom diff link, supply `file.diffUrl`. Use `file.url` only as a fallback when no review diff is available. Without a link, show the path and line. Keep private absolute paths out of shared artifacts.

Verify the template data, file coverage, edges, and review path. When a preview is available, check depth filtering, navigation, findings, and reviewed state. Report checks you could not run.

### 5. Report

Reply with:
1. A link to the generated map, or the inline HTML if file output is unavailable.
2. A short description of how to use the map: depth filter, review path, file links, reviewed checkboxes.
3. The main findings, grouped by severity, each in one or two sentences.
