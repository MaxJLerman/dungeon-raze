# max-review

A multi-agent code review skill for Claude Code. Runs six specialised review agents in parallel across your diff, verifies each finding adversarially, then reports in chat and optionally posts a GitHub PR review with inline comments.

## What it does

`/max-review` in a Claude Code session:

1. **Scouts** the target: resolves the branch or PR, the commit range (incremental or full), and generates the diff.
2. **Finds** issues: 6 category agents (or 3 pair agents on small diffs) run in parallel, each focused on one review dimension.
3. **Verifies** each finding: a separate verifier agent checks every finding against the code before it is reported.
4. **Reports** in the chat with severity-grouped findings.
5. **Posts** to the GitHub PR as one review with inline comments (optional).

### Review categories

| Badge | Category                       | Focus                                          |
| ----- | ------------------------------ | ---------------------------------------------- |
| 🔒    | Security & Privacy             | Auth, input validation, secrets, data exposure |
| 🩺    | Stability & Availability       | Crashes, error handling, resource leaks        |
| 🗄️    | Data Integrity & Integration   | Schema, migrations, cross-system contracts     |
| 🎯    | Functional Correctness         | Logic errors, edge cases, wrong behaviour      |
| 🚀    | Performance & Scalability      | N+1 queries, unbounded fetches, render perf    |
| 📐    | Maintainability & Code Quality | Conventions, structure, naming, dead code      |

## Requirements

- Claude Code with Workflow tool support
- `git` and `gh` (GitHub CLI, authenticated) on PATH
- Node.js 18+

## Customisation

### Path exclusion filters

Edit `scripts/review-scout-filters.mjs` to exclude paths you never want reviewed (generated files, lockfiles, build output). The default set covers common patterns; add your own.

### Agent checklists (recommended)

Each of the 6 category agents in `.claude/agents/review/` has a **Repo checklist** section with example items. Replace these with rules specific to your codebase. The more specific your checklist, the fewer false positives.

Good checklist items:

- Reference a specific file, convention or rule in your project
- Name the consequence of getting it wrong
- Are things a linter or type checker would not catch

The 3 pair agents (for small diffs) reference the category agents and need no separate customisation.

### Protected branches

The scout refuses to review when you are on a protected branch. Edit the `PROTECTED_BRANCHES` array in `scripts/review-scout.mjs` (default: `["main"]`; set at install with `--base`).

### Review account

Reviews are posted as one GitHub account, set by `REVIEW_ACCOUNT` in `scripts/review-scout.mjs`. The scout looks for the previous review by that account, and warns when `gh`'s active account is another one. `review-post.mjs` posts nothing under any other account: it saves the review and prints the `gh auth switch` command, then the `gh api` command that posts it.

The `max-review` script in `package.json` names the same account, so change it there too.

### Default base branch

The scout diffs against the base branch. Edit `DEFAULT_BASE` in `scripts/review-scout.mjs` (default: `"main"`; set at install with `--base`). When a PR exists, the PR's base branch is used instead.

### Workflow tuning

The workflow has constants at the top of `.claude/workflows/review-pipeline.js`:

| Constant               | Default   | Effect                                        |
| ---------------------- | --------- | --------------------------------------------- |
| `MAX_PER_CATEGORY`     | 15        | Cap findings per category before verification |
| `CONFIDENCE_THRESHOLD` | 80        | Minimum verifier confidence to keep a finding |
| `SMALL_DIFF_LINES`     | 100       | Below this, 3 pair finders run instead of 6   |
| `FINDER_MODEL`         | undefined | Pin a specific model for finder agents        |
| `VERIFIER_MODEL`       | undefined | Pin a specific model for verifier agents      |

## Usage

In a Claude Code session:

```zsh
/max-review                    # Review current branch against default base
/max-review 123                # Review PR #123
/max-review --base main        # Review against main instead of default base
/max-review --full             # Force a full review (skip incremental detection)
/max-review --no-post          # Don't post to GitHub, just report in chat
/max-review 123 --full         # Full review of PR #123
```

From a terminal, this switches `gh` to the review account and starts Claude Code with the review. npm needs the `--` to pass flags through:

```zsh
npm run max-review -- 123 --full
```

### Incremental reviews

When reviewing a PR that already has a previous `/max-review` review posted, only the commits since that review are examined. Use `--full` to force a complete review.

## Architecture

```zsh
/max-review (skill)
  |
  +--> review-scout.mjs         Resolves target, generates diff
  |
  +--> review-pipeline.js       Workflow: parallel finders + serial verifiers
  |     |
  |     +--> 6 category agents  (or 3 pair agents on small diffs)
  |     +--> 1 summary agent    (walkthrough, skipped on incremental)
  |     +--> N verifier agents  (one per deduplicated finding)
  |
  +--> review-save.mjs          Copies workflow output to run directory
  |
  +--> review-post.mjs          Posts review to GitHub PR
```

## File manifest

```zsh
.claude/
  skills/max-review/SKILL.md         Skill definition (orchestrator)
  workflows/review-pipeline.js       Multi-agent workflow script
  agents/review/
    security-privacy.md              🔒 Security finder
    stability-availability.md        🩺 Stability finder
    data-integrity-integration.md    🗄️ Data Integrity finder
    functional-correctness.md        🎯 Functional Correctness finder
    performance-scalability.md       🚀 Performance finder
    maintainability-code-quality.md  📐 Maintainability finder
    correctness-stability.md         🎯🩺 Pair finder (small diffs)
    security-data-integrity.md       🔒🗄️ Pair finder (small diffs)
    performance-maintainability.md   🚀📐 Pair finder (small diffs)
scripts/
  review-scout.mjs                   Target resolution and diff generation
  review-scout-filters.mjs           Path exclusion filters
  review-save.mjs                    Workflow output saver
  review-post.mjs                    GitHub PR review poster
```
