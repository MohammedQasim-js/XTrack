/**
 * Compiles pure TypeScript rules, agent, draft, reminder, AI validator, and
 * file validator modules + unit tests into an OS temp directory using the
 * repo's installed TypeScript compiler, then runs Node's built-in test runner.
 * Stubs `server-only` cleanly inside the temp run without touching src/.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const outDir = mkdtempSync(join(tmpdir(), "xtrack-unit-tests-"));
const tscBin = resolve("node_modules/typescript/bin/tsc");
const tsconfigPath = join(outDir, "tsconfig.json");
const preloadPath = join(outDir, "stub-server-only.cjs");
const rootDir = resolve(".");

// Stub `server-only` and map `@/` alias strictly inside the unit-test process.
writeFileSync(
  preloadPath,
  `const Module = require("node:module");
const path = require("node:path");
const outSrc = ${JSON.stringify(join(outDir, "src"))};
const origLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "server-only") return {};
  if (typeof request === "string" && request.startsWith("@/")) {
    return origLoad.call(this, path.join(outSrc, request.slice(2)), parent, isMain);
  }
  return origLoad.apply(this, arguments);
};
`,
);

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
      resolve("tests/audit-provider-and-schemas.test.ts"),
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
      "--require",
      preloadPath,
      "--test",
      join(outDir, "tests/rules.test.js"),
      join(outDir, "tests/agent-state-machine.test.js"),
      join(outDir, "tests/drafts-and-reminders.test.js"),
      join(outDir, "tests/audit-provider-and-schemas.test.js"),
    ],
    {
      stdio: "inherit",
      env: { ...process.env, NODE_PATH: resolve("node_modules") },
    },
  );

  process.exit(testRun.status ?? 1);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
