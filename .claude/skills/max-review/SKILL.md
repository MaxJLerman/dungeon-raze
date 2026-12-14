---
name: max-review
description: Multi-agent code review of the current branch or a pull request with CodeRabbit-style categories and severities, reported in chat and posted to GitHub as one review with inline comments. Runs only when the user types /max-review.
argument-hint: "[pr-number] [--base <branch>] [--full] [--no-post] [--from-scout <path>] [--headless]"
disable-model-invocation: true
---

# /max-review

Run the review pipeline end to end: scout, workflow, result file, chat report, post, cleanup. Follow the steps in order; do not skip, merge or reorder them, and do not invent findings.

## 1. Parse the arguments

`$ARGUMENTS` may contain, in any order: a bare positive integer (the PR number), `--base <branch>`, `--full`, `--no-post`, `--from-scout <path>`, `--headless`. Translate the integer to `--pr <n>` and pass `--base`, `--full` and `--no-post` through to the scout unchanged. Anything else is an error: say what was not understood and stop.

`--from-scout <path>` means the scout already ran: step 2 is replaced by reading the JSON at that path. Combining it with a PR number, `--base`, `--full` or `--no-post` is an error, since those belong to the scout that already ran. `--headless` requires `--from-scout` and changes steps 5 and 6 as described there.

## 2. Scout

With `--from-scout <path>`, do not run the scout. Read the JSON at `<path>`; it is the scout output and `<path>` is its `scoutPath`. Print the same `dirty` and `changedLines` warnings as below, then continue to step 3.

Use the session scratchpad directory named in your system prompt as `<scratch>`.

```bash
mkdir -p <scratch>/review
node scripts/review-scout.mjs <flags> --out-dir <scratch>/review
```

Exit codes: `0` continue; `2` nothing to review (print the stderr line and stop); `3` invalid target (print the stderr line and stop); anything else is an error (print stderr and stop). On `0` the JSON on stdout is the scout output. Read the same object back from its `scoutPath` field when you need it later.

Before continuing, warn in one line each when `dirty` is true (uncommitted changes are not reviewed) and when `changedLines` exceeds 3000 (large diff, the run will be slow). When `post` is true and `login` is not `reviewAccount`, also warn: `gh's active account is <login>, not <reviewAccount>. Run gh auth switch --user <reviewAccount> before the review ends, or it will not be posted.`

## 3. Run the workflow

Call the `Workflow` tool with `name: "review-pipeline"` and `args` built from the scout output: every field except `files` and `commits`, as a JSON value, not a string. The agents read those two arrays from `scoutPath` themselves, so do not retype them. Wait for its task notification. Do not poll, and never predict or fabricate the result.

If the workflow fails or is stopped, report its run id and this resume command, then stop without the step 6 cleanup:

`Workflow({ scriptPath: "<script path from the tool result>", resumeFromRunId: "<runId>" })`

When `worktreePath` is not null, add that the worktree at that path is kept for the resume and must be removed afterwards with `git worktree remove --force <worktreePath>`.

## 4. Save the result

The Workflow tool's completion notification names an output file (`<output-file>` in the notification, in a session `tasks` directory; use the path exactly as given, since after a `/clear` it is not the scratchpad's session). It is JSON whose `result` field is the workflow's return value. Copy it without retyping:

```bash
node scripts/review-save.mjs <output-file> <runDir>
```

The script parses the file with `JSON.parse` (it ends in `.output`, so `require()` would fail), checks that `result.findings` is an array, and writes `<runDir>/result.json`. On failure it prints the reason and exits 1: print that reason and stop.

`runDir` comes from the scout output. Only if the output file is missing, write the workflow's return value by hand, unchanged, to `<runDir>/result.json`.

## 5. Chat report

With `--headless`, skip this step and step 6 entirely: the caller posts the review and removes the worktree. After step 4 succeeds print exactly one line, `{"resultPath": "<runDir>/result.json"}`, and stop. If step 3 failed, print `{"error": "<message>", "runId": "<runId>", "scriptPath": "<scriptPath>"}` on one line instead and stop, keeping the worktree as step 3 says. Print nothing else in headless mode.

Render this shape from the scout output and the result, then continue to step 6 without waiting for the user:

```txt
Reviewed <branch> -> <base>, <n> commits <since the last review | full review: incrementalReason> (<rangeFrom first 7>..<rangeTo first 7>), <m> files.

🔴 Critical
- <badge> <Category> · <file>:<line> · <title>
  <failureScenario> Suggestion: <suggestion>
🟠 Major
...
🟡 Minor
...
🔵 Trivial
...
⚪ Info
...

<footer lines>
```

Badges and names: 🔒 Security & Privacy, 🩺 Stability & Availability, 🗄️ Data Integrity & Integration, 🎯 Functional Correctness, 🚀 Performance & Scalability, 📐 Maintainability & Code Quality. Omit severity groups with no findings. With no findings at all, print `No issues found.` in place of the groups.

The result's `category` values are keys; render them as: security-privacy 🔒 Security & Privacy, stability-availability 🩺 Stability & Availability, data-integrity-integration 🗄️ Data Integrity & Integration, functional-correctness 🎯 Functional Correctness, performance-scalability 🚀 Performance & Scalability, maintainability-code-quality 📐 Maintainability & Code Quality. `incompleteCategories` and `capped` also carry keys; print their names in the footer.

Footer, one line each, in this order and only when applicable:

- `<k> findings, <d> dropped by verification.` (always)
- `Did not complete: <category names>.` when `incompleteCategories` is non-empty.
- `Capped at 15: <category names>.` when `capped` is non-empty.
- `Skipped generated paths: <excluded, comma-separated>.` when `excluded` is non-empty.
- The posting line from step 6.

## 6. Post and clean up

If `post` is true in the scout output:

```bash
node scripts/review-post.mjs --scout <scoutPath> --result <runDir>/result.json
```

On success append `Posted to PR #<pr.number>: <reviewUrl> (<inline> inline, <inSummary> in the summary).` On failure print the script's stderr, which ends with the exact `gh api` retry command, and carry on. When gh's active account is not `reviewAccount` the script posts nothing and its stderr also gives the `gh auth switch` command to run before the retry.

If `post` is false append `Not posted: <postReason>.` with the scout's `postReason` string verbatim.

Finally, when `worktreePath` is not null:

```bash
git worktree remove --force <worktreePath>
```

Run this cleanup even when an earlier step failed, except after a workflow failure in step 3, where the worktree is kept for the resume.
