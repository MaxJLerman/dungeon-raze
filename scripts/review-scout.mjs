#!/usr/bin/env node
// /max-review scouting: resolves the target, the commit range and the diff that
// the review workflow consumes. Standalone version with no external dependencies.
import { execFileSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isExcluded } from "./review-scout-filters.mjs";

export { isExcluded } from "./review-scout-filters.mjs";

export const EXIT = { OK: 0, ERROR: 1, NOTHING: 2, INVALID_TARGET: 3 };

// --- Customise these for your project ---
export const DEFAULT_BASE = "main";
export const PROTECTED_BRANCHES = ["main"];
// The GitHub account reviews are posted as. The scout finds the previous
// review by this account, and review-post.mjs refuses to post as any other.
export const REVIEW_ACCOUNT = "MaxJLerman";
// -----------------------------------------

export const PR_BODY_LIMIT = 4000;

const requireValue = (argv, index, flag) => {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
};

export const parseArgs = (argv) => {
  const args = { pr: null, base: null, full: false, post: true, outDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--pr") {
      const n = Number(requireValue(argv, ++i, "--pr"));
      if (!Number.isInteger(n) || n <= 0) {
        throw new Error("--pr must be a positive integer");
      }
      args.pr = n;
    } else if (a === "--base") args.base = requireValue(argv, ++i, "--base");
    else if (a === "--full") args.full = true;
    else if (a === "--no-post") args.post = false;
    else if (a === "--out-dir") {
      args.outDir = requireValue(argv, ++i, "--out-dir");
    } else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.outDir) throw new Error("--out-dir is required");
  return args;
};

const STATUS_LABEL = {
  A: "added",
  M: "modified",
  D: "deleted",
  R: "renamed",
  C: "copied",
  T: "type-changed",
};

export const parseNameStatus = (text) =>
  text
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => {
      const parts = line.split("\t");
      const code = parts[0][0];
      const renamed = code === "R" || code === "C";
      return {
        status: STATUS_LABEL[code] ?? "modified",
        path: parts[parts.length - 1],
        previousPath: renamed ? parts[1] : null,
      };
    });

const scanDiff = function* (diffText) {
  let inHeader = false;
  for (const line of diffText.split("\n")) {
    if (line.startsWith("diff --git ")) {
      inHeader = true;
      yield { line, header: true, target: null };
    } else if (inHeader && line.startsWith("+++ ")) {
      inHeader = false;
      yield { line, header: true, target: line.slice(4).trim() };
    } else if (inHeader && line.startsWith("--- ")) {
      yield { line, header: true, target: null };
    } else {
      yield { line, header: false, target: null };
    }
  }
};

export const parseHunks = (diffText) => {
  const hunks = new Map();
  let current = null;
  for (const { line, header, target } of scanDiff(diffText)) {
    if (target !== null) {
      current = target === "/dev/null" ? null : target.replace(/^b\//, "");
      if (current !== null && !hunks.has(current)) hunks.set(current, []);
      continue;
    }
    if (header) {
      if (line.startsWith("diff --git ")) current = null;
      continue;
    }
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (m !== null && current !== null) {
      const start = Number(m[1]);
      const count = m[2] === undefined ? 1 : Number(m[2]);
      if (count > 0) hunks.get(current).push({ start, end: start + count - 1 });
    }
  }
  return hunks;
};

export const countChangedLines = (diffText) => {
  let count = 0;
  for (const { line, header } of scanDiff(diffText)) {
    if (header) continue;
    if (line.startsWith("+") || line.startsWith("-")) count++;
  }
  return count;
};

export const MARKER_RE =
  /<!-- max-review head=([0-9a-f]{40}) base=(\S+) -->/;

export const findMarker = (reviews, login) => {
  const mine = reviews
    .filter(
      (r) => r.user && r.user.login === login && typeof r.body === "string",
    )
    .map((r) => ({ review: r, match: MARKER_RE.exec(r.body) }))
    .filter(({ match }) => match !== null)
    .sort(
      (a, b) =>
        Date.parse(b.review.submitted_at) - Date.parse(a.review.submitted_at),
    );
  if (mine.length === 0) return null;
  const { review, match } = mine[0];
  return {
    headSha: match[1],
    base: match[2],
    submittedAt: review.submitted_at,
  };
};

export const resolveRange = ({
  mergeBaseSha,
  headSha,
  marker,
  full,
  isAncestor,
}) => {
  const fullRange = { from: mergeBaseSha, to: headSha, incremental: false };
  if (full) return { ...fullRange, reason: "--full requested" };
  if (marker === null) return { ...fullRange, reason: "no previous review" };
  const short = marker.headSha.slice(0, 7);
  if (!isAncestor(marker.headSha, headSha)) {
    return {
      ...fullRange,
      reason: `previous review at ${short} is not an ancestor of head (rebase or force-push)`,
    };
  }
  if (!isAncestor(mergeBaseSha, marker.headSha)) {
    return {
      ...fullRange,
      reason: `base merged since the previous review at ${short}`,
    };
  }
  return {
    from: marker.headSha,
    to: headSha,
    incremental: true,
    reason: `previous review at ${short} is an ancestor of head`,
  };
};

export const withoutGitHooks = (env = process.env) => {
  const count = Number(env.GIT_CONFIG_COUNT) || 0;
  return {
    ...env,
    GIT_CONFIG_COUNT: String(count + 1),
    [`GIT_CONFIG_KEY_${count}`]: "core.hooksPath",
    [`GIT_CONFIG_VALUE_${count}`]: "/dev/null",
  };
};

export const defaultDeps = {
  git: (args, cwd) =>
    execFileSync("git", args, {
      cwd,
      env: withoutGitHooks(),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }),
  gh: (args, cwd) =>
    execFileSync("gh", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }),
  now: () => new Date().toISOString(),
};

const PR_FIELDS = "number,title,body,headRefName,headRefOid,baseRefName,state";

const openPrForBranch = (gh, cwd, branch) => {
  let pr;
  try {
    pr = JSON.parse(gh(["pr", "view", branch, "--json", PR_FIELDS], cwd));
  } catch {
    return null;
  }
  return pr.state === "OPEN" && pr.headRefName === branch ? pr : null;
};

const fail = (message, exitCode) => {
  const error = new Error(message);
  error.exitCode = exitCode;
  return error;
};

const removeWorktree = (git, cwd, worktreePath) => {
  if (worktreePath === null) return;
  try {
    git(["worktree", "remove", "--force", worktreePath], cwd);
  } catch {
    // nothing registered
  }
};

export const listReviews = (gh, cwd, repo, number) => {
  const all = [];
  for (let page = 1; ; page++) {
    const chunk = JSON.parse(
      gh(
        [
          "api",
          `repos/${repo}/pulls/${number}/reviews?per_page=100&page=${page}`,
        ],
        cwd,
      ),
    );
    all.push(...chunk);
    if (chunk.length < 100) return all;
  }
};

export const runScout = (args, cwd, deps = defaultDeps) => {
  const { git, gh } = deps;
  const g = (...gitArgs) => git(gitArgs, cwd).trim();
  const repo = gh(
    ["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"],
    cwd,
  ).trim();
  const login = gh(["api", "user", "-q", ".login"], cwd).trim();

  let pr = null;
  let root = cwd;
  let worktreePath = null;
  let headSha;
  let dirty = false;
  let branch;

  if (args.pr !== null) {
    pr = JSON.parse(
      gh(["pr", "view", String(args.pr), "--json", PR_FIELDS], cwd),
    );
    branch = pr.headRefName;
    headSha = pr.headRefOid;
    g("fetch", "origin", `refs/pull/${args.pr}/head`);
    worktreePath = path.join(args.outDir, `worktree-pr-${args.pr}`);
    removeWorktree(git, cwd, worktreePath);
    g("worktree", "add", "--detach", worktreePath, headSha);
    root = worktreePath;
  } else {
    branch = g("rev-parse", "--abbrev-ref", "HEAD");
    if (PROTECTED_BRANCHES.includes(branch)) {
      throw fail(
        `On ${branch}: nothing to review. Pass --pr <number> to review a pull request.`,
        EXIT.INVALID_TARGET,
      );
    }
    pr = openPrForBranch(gh, cwd, branch);
    headSha = g("rev-parse", "HEAD");
    dirty = g("status", "--porcelain").length > 0;
  }

  try {
    const base = pr !== null ? pr.baseRefName : (args.base ?? DEFAULT_BASE);
    g("fetch", "origin", base);
    const mergeBaseSha = g("merge-base", `origin/${base}`, headSha);

    const marker =
      pr !== null && !args.full
        ? findMarker(listReviews(gh, cwd, repo, pr.number), REVIEW_ACCOUNT)
        : null;
    const isAncestor = (sha, head) => {
      try {
        git(["merge-base", "--is-ancestor", sha, head], cwd);
        return true;
      } catch {
        return false;
      }
    };
    const range = resolveRange({
      mergeBaseSha,
      headSha,
      marker,
      full: args.full,
      isAncestor,
    });
    if (range.from === range.to) {
      throw fail(
        marker === null
          ? `Nothing to review: head is the merge base with ${base}.`
          : "No commits since the previous review.",
        EXIT.NOTHING,
      );
    }

    const changed = parseNameStatus(
      g(
        "-c",
        "core.quotePath=false",
        "diff",
        "--name-status",
        "-M50",
        range.from,
        range.to,
      ),
    );
    const excluded = changed
      .filter((f) => isExcluded(f.path))
      .map((f) => f.path);
    const kept = changed.filter((f) => !isExcluded(f.path));
    if (kept.length === 0)
      throw fail("Nothing to review after path filters.", EXIT.NOTHING);

    const pathspec = kept.flatMap((f) =>
      f.previousPath ? [f.path, f.previousPath] : [f.path],
    );
    const diffText = git(
      [
        "-c",
        "diff.mnemonicPrefix=false",
        "-c",
        "core.quotePath=false",
        "diff",
        "--no-ext-diff",
        "--src-prefix=a/",
        "--dst-prefix=b/",
        "-M50",
        range.from,
        range.to,
        "--",
        ...pathspec,
      ],
      cwd,
    );
    const hunks = parseHunks(diffText);
    const files = kept.map((f) => ({ ...f, hunks: hunks.get(f.path) ?? [] }));
    const commits = g("log", "--format=%h%x09%s", `${range.from}..${range.to}`)
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => {
        const [sha, ...subject] = line.split("\t");
        return { sha, subject: subject.join("\t") };
      });

    let postReason = null;
    if (!args.post) postReason = "--no-post";
    else if (pr === null) postReason = "the branch has no open pull request";
    else if (pr.state !== "OPEN") {
      postReason = `pull request #${pr.number} is ${pr.state.toLowerCase()}`;
    } else if (headSha !== pr.headRefOid) {
      postReason = `local head ${headSha.slice(0, 7)} is not the pull request head ${pr.headRefOid.slice(0, 7)}; push and re-run`;
    }

    const runDir = path.join(args.outDir, headSha);
    mkdirSync(runDir, { recursive: true });
    const diffPath = path.join(runDir, "diff.patch");
    writeFileSync(diffPath, diffText);
    const scoutPath = path.join(runDir, "scout.json");

    const out = {
      mode: args.pr !== null ? "pr" : "branch",
      repo,
      login,
      reviewAccount: REVIEW_ACCOUNT,
      root,
      worktreePath,
      pr:
        pr === null
          ? null
          : {
              number: pr.number,
              title: pr.title,
              body: (pr.body ?? "").slice(0, PR_BODY_LIMIT),
              headRefName: pr.headRefName,
              baseRefName: pr.baseRefName,
            },
      branch,
      base,
      mergeBaseSha,
      headSha,
      rangeFrom: range.from,
      rangeTo: range.to,
      incremental: range.incremental,
      incrementalReason: range.reason,
      commits,
      files,
      excluded,
      diffPath,
      scoutPath,
      runDir,
      dirty,
      changedLines: countChangedLines(diffText),
      smallDiffLines: 100,
      incrementalFinderEffort: "high",
      incrementalSummary: false,
      post: postReason === null,
      postReason,
      generatedAt: deps.now(),
    };
    writeFileSync(scoutPath, `${JSON.stringify(out, null, 2)}\n`);
    return out;
  } catch (error) {
    removeWorktree(git, cwd, worktreePath);
    throw error;
  }
};

const isMainModule = () => {
  if (!process.argv[1]) return false;
  const thisFile = fileURLToPath(import.meta.url);
  try {
    return realpathSync(process.argv[1]) === realpathSync(thisFile);
  } catch {
    return path.resolve(process.argv[1]) === thisFile;
  }
};

const main = () => {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(EXIT.ERROR);
  }
  try {
    const out = runScout(args, process.cwd());
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  } catch (error) {
    console.error(error.message);
    process.exit(error.exitCode ?? EXIT.ERROR);
  }
};

if (isMainModule()) main();
