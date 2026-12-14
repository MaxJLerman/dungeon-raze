#!/usr/bin/env node
// /max-review step 4: copies the Workflow tool's output file into
// <runDir>/result.json.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const saveResult = (outputFile, runDir) => {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(outputFile, "utf8"));
  } catch (error) {
    throw new Error(
      `Cannot read the workflow output at ${outputFile}: ${error.message}`,
    );
  }
  const result =
    parsed && typeof parsed === "object" ? parsed.result : undefined;
  if (
    !result ||
    typeof result !== "object" ||
    !Array.isArray(result.findings)
  ) {
    throw new Error(
      `The workflow output at ${outputFile} has no result.findings array`,
    );
  }
  const resultPath = path.join(runDir, "result.json");
  writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  return resultPath;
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
  const [outputFile, runDir] = process.argv.slice(2);
  if (!outputFile || !runDir) {
    console.error("Usage: node scripts/review-save.mjs <output-file> <runDir>");
    process.exit(1);
  }
  try {
    const resultPath = saveResult(outputFile, runDir);
    process.stdout.write(`${JSON.stringify({ resultPath })}\n`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
};

if (isMainModule()) main();
