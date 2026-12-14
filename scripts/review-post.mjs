#!/usr/bin/env node
// /max-review poster: turns the workflow result into one GitHub pull-request
// review (summary body plus inline comments).
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REVIEW_ACCOUNT } from "./review-scout.mjs";

export const SEVERITIES = ["critical", "major", "minor", "trivial", "info"];

export const SEVERITY_LABEL = {
  critical: "🔴 Critical",
  major: "🟠 Major",
  minor: "🟡 Minor",
  trivial: "🔵 Trivial",
  info: "⚪ Info",
};

export const CATEGORY_LABEL = {
  "security-privacy": "🔒 Security & Privacy",
  "stability-availability": "🩺 Stability & Availability",
  "data-integrity-integration": "🗄️ Data Integrity & Integration",
  "functional-correctness": "🎯 Functional Correctness",
  "performance-scalability": "🚀 Performance & Scalability",
  "maintainability-code-quality": "📐 Maintainability & Code Quality",
};

export const renderMarker = (headSha, base) =>
  `<!-- max-review head=${headSha} base=${base} -->`;

export const findHunk = (files, finding) => {
  const file = files.find((f) => f.path === finding.file);
  if (!file || file.status === "deleted") return null;
  return (
    file.hunks.find(
      (h) => finding.line >= h.start && finding.endLine <= h.end,
    ) ?? null
  );
};

export const blobLink = (repo, sha, finding) =>
  `https://github.com/${repo}/blob/${sha}/${finding.file}#L${finding.line}-L${finding.endLine}`;

const splitLabel = (label) => {
  const i = label.indexOf(" ");
  return [label.slice(0, i), label.slice(i + 1)];
};

export const renderInlineBody = (f) => {
  const [categoryEmoji, categoryName] = splitLabel(CATEGORY_LABEL[f.category]);
  const [severityEmoji, severityName] = splitLabel(SEVERITY_LABEL[f.severity]);
  return [
    `${categoryEmoji} **${categoryName}** · ${severityEmoji} **${severityName}**`,
    "",
    `**${f.title}**`,
    "",
    f.description,
    "",
    `**Failure scenario:** ${f.failureScenario}`,
    "",
    `**Suggestion:** ${f.suggestion}`,
  ].join("\n");
};

export const partitionFindings = (files, findings) => {
  const inline = [];
  const summary = [];
  for (const f of findings) {
    if (findHunk(files, f) === null) {
      summary.push(f);
      continue;
    }
    const comment = {
      path: f.file,
      line: f.endLine,
      side: "RIGHT",
      body: renderInlineBody(f),
    };
    if (f.endLine !== f.line) {
      comment.start_line = f.line;
      comment.start_side = "RIGHT";
    }
    inline.push(comment);
  }
  return { inline, summary };
};

const short = (sha) => sha.slice(0, 7);

export const renderReviewBody = (scout, result, summaryFindings) => {
  const count = (severity) =>
    result.findings.filter((f) => f.severity === severity).length;
  const scope = scout.incremental
    ? "Incremental since the previous review."
    : `Full review (${scout.incrementalReason}).`;
  const lines = [
    "## max-review",
    "",
    `| ${SEVERITIES.map((s) => SEVERITY_LABEL[s]).join(" | ")} |`,
    `| ${SEVERITIES.map(() => "---").join(" | ")} |`,
    `| ${SEVERITIES.map(count).join(" | ")} |`,
    "",
    `Reviewed \`${short(scout.rangeFrom)}..${short(scout.rangeTo)}\` (${scout.commits.length} commits, ${scout.files.length} files) against \`${scout.base}\`. ${scope}`,
    "",
  ];
  if (result.findings.length === 0) lines.push("No issues found.", "");
  const summaryText = String(result.summary ?? "").trim();
  if (summaryText.length > 0) {
    lines.push("### Walkthrough", "", summaryText, "");
  }
  if (summaryFindings.length > 0) {
    lines.push("### Findings not placed inline", "");
    for (const f of summaryFindings) {
      lines.push(
        `- ${CATEGORY_LABEL[f.category]} · ${SEVERITY_LABEL[f.severity]} · [\`${f.file}:${f.line}\`](${blobLink(scout.repo, scout.headSha, f)}) · ${f.title}`,
        `  ${f.failureScenario}`,
      );
    }
    lines.push("");
  }
  const notes = [];
  if (result.dropped.length > 0)
    notes.push(`${result.dropped.length} dropped in verification`);
  if (result.incompleteCategories.length > 0) {
    notes.push(
      `did not complete: ${result.incompleteCategories.map((c) => CATEGORY_LABEL[c]).join(", ")}`,
    );
  }
  if (result.capped.length > 0) {
    notes.push(
      `capped: ${result.capped.map((c) => CATEGORY_LABEL[c]).join(", ")}`,
    );
  }
  const suffix = notes.length > 0 ? `; ${notes.join("; ")}` : "";
  lines.push(
    `<sub>Automated review via \`/max-review\` (Claude Code). Verified findings only${suffix}.</sub>`,
    renderMarker(scout.headSha, scout.base),
  );
  return lines.join("\n");
};

export const buildPayload = (scout, result) => {
  for (const f of result.findings) {
    if (
      CATEGORY_LABEL[f.category] === undefined ||
      SEVERITY_LABEL[f.severity] === undefined
    ) {
      throw new Error(
        `Finding at ${f.file}:${f.line} has an unknown category or severity: ${f.category} / ${f.severity}`,
      );
    }
  }
  const { inline, summary } = partitionFindings(scout.files, result.findings);
  return {
    payload: {
      commit_id: scout.headSha,
      event: "COMMENT",
      body: renderReviewBody(scout, result, summary),
      comments: inline,
    },
    inline: inline.length,
    inSummary: summary.length,
  };
};

export const defaultDeps = {
  gh: (args) =>
    execFileSync("gh", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }),
};

const requireValue = (argv, index, flag) => {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
};

export const parseArgs = (argv) => {
  const args = { scoutPath: null, resultPath: null, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--scout") args.scoutPath = requireValue(argv, ++i, "--scout");
    else if (a === "--result") {
      args.resultPath = requireValue(argv, ++i, "--result");
    } else if (a === "--dry-run") args.dryRun = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.scoutPath || !args.resultPath) {
    throw new Error("--scout and --result are required");
  }
  return args;
};

export const runPost = (
  { scoutPath, resultPath, dryRun = false },
  deps = defaultDeps,
) => {
  const scout = JSON.parse(readFileSync(scoutPath, "utf8"));
  const result = JSON.parse(readFileSync(resultPath, "utf8"));
  if (scout.pr === null) {
    throw new Error("The scout output has no pull request; nothing to post.");
  }
  if (scout.post === false) {
    throw new Error(
      `The scout recorded that this run must not be posted: ${scout.postReason ?? "--no-post"}.`,
    );
  }
  const { payload, inline, inSummary } = buildPayload(scout, result);
  const payloadPath = path.join(scout.runDir, "payload.json");
  writeFileSync(payloadPath, `${JSON.stringify(payload, null, 2)}\n`);
  const endpoint = `repos/${scout.repo}/pulls/${scout.pr.number}/reviews`;
  const retry = `gh api ${endpoint} --method POST --input ${payloadPath}`;
  if (dryRun) return { reviewUrl: null, inline, inSummary, payloadPath, retry };
  const switchTo = `gh auth switch --user ${REVIEW_ACCOUNT}`;
  let login;
  try {
    login = deps.gh(["api", "user", "-q", ".login"]).trim();
  } catch (error) {
    throw new Error(
      `Could not read gh's active account, so the review was not posted: ${error.message}\nSwitch with: ${switchTo}\nThen post with: ${retry}`,
    );
  }
  if (login !== REVIEW_ACCOUNT) {
    throw new Error(
      `gh's active account is ${login || "none"}, not ${REVIEW_ACCOUNT}, so the review was not posted.\nSwitch with: ${switchTo}\nThen post with: ${retry}`,
    );
  }
  let raw;
  try {
    raw = deps.gh([
      "api",
      endpoint,
      "--method",
      "POST",
      "--input",
      payloadPath,
    ]);
  } catch (error) {
    throw new Error(
      `Posting the review failed: ${error.message}\nRetry with: ${retry}`,
    );
  }
  let response;
  try {
    response = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `Posted, but the response could not be parsed: ${error.message}`,
    );
  }
  return {
    reviewUrl: response.html_url,
    inline,
    inSummary,
    payloadPath,
    retry,
  };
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
  try {
    const out = runPost(parseArgs(process.argv.slice(2)));
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
};

if (isMainModule()) main();
