/**
 * Compiles pure TypeScript rules modules + unit tests into an OS temp directory
 * using the repo's installed TypeScript compiler, then runs Node's built-in
 * test runner (`node --test`). Leaves the workspace clean.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const outDir = mkdtempSync(join(tmpdir(), "xtrack-rules-tests-"));
const tscBin = resolve("node_modules/typescript/bin/tsc");

try {
  const compile = spawnSync(
    process.execPath,
    [
      tscBin,
      "--outDir",
      outDir,
      "--rootDir",
      ".",
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "--target",
      "es2022",
      "--esModuleInterop",
      "--strict",
      "--skipLibCheck",
      "tests/rules.test.ts",
    ],
    { stdio: "inherit" },
  );

  if (compile.status !== 0) {
    process.exit(compile.status ?? 1);
  }

  const testRun = spawnSync(
    process.execPath,
    ["--test", join(outDir, "tests/rules.test.js")],
    { stdio: "inherit" },
  );

  process.exit(testRun.status ?? 1);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
