/**
 * Compiles pure TypeScript rules modules + unit tests into an OS temp directory
 * using the repo's installed TypeScript compiler, then runs Node's built-in
 * test runner (`node --test`). Leaves the workspace clean.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const outDir = mkdtempSync(join(tmpdir(), "xtrack-rules-tests-"));
const tscBin = resolve("node_modules/typescript/bin/tsc");
const tsconfigPath = join(outDir, "tsconfig.json");
const rootDir = resolve(".");

writeFileSync(
  tsconfigPath,
  JSON.stringify({
    compilerOptions: {
      outDir,
      rootDir,
      baseUrl: rootDir,
      paths: { "@/*": ["src/*"] },
      typeRoots: [resolve("node_modules/@types")],
      module: "commonjs",
      moduleResolution: "node",
      target: "es2022",
      esModuleInterop: true,
      strict: true,
      skipLibCheck: true,
    },
    files: [
      resolve("tests/rules.test.ts"),
      resolve("tests/agent-state-machine.test.ts"),
      resolve("tests/drafts-and-reminders.test.ts"),
    ],
  }),
);

try {
  const compile = spawnSync(process.execPath, [tscBin, "-p", tsconfigPath], {
    stdio: "inherit",
  });

  if (compile.status !== 0) {
    process.exit(compile.status ?? 1);
  }

  const testRun = spawnSync(
    process.execPath,
    [
      "--test",
      join(outDir, "tests/rules.test.js"),
      join(outDir, "tests/agent-state-machine.test.js"),
      join(outDir, "tests/drafts-and-reminders.test.js"),
    ],
    { stdio: "inherit" },
  );

  process.exit(testRun.status ?? 1);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
