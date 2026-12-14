// Review scout: paths a review never covers. Customise for your project.
import path from "node:path";

// Add patterns for generated files, build output, lockfiles, etc.
export const PATH_FILTERS = [
  { pattern: "**/*.lock", test: (p) => p.endsWith(".lock") },
  {
    pattern: "**/package-lock.json",
    test: (p) => path.posix.basename(p) === "package-lock.json",
  },
  // Example: exclude generated route trees
  // {
  //   pattern: "**/routeTree.gen.ts",
  //   test: (p) => path.posix.basename(p) === "routeTree.gen.ts",
  // },
  // Example: exclude migration SQL files
  // {
  //   pattern: "migrations/**",
  //   test: (p) => p.startsWith("migrations/"),
  // },
  // Example: exclude build output
  // { pattern: "dist/**", test: (p) => p.startsWith("dist/") },
];

export const isExcluded = (filePath) =>
  PATH_FILTERS.some((filter) => filter.test(filePath));
