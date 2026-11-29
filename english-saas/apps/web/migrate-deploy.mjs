import { spawnSync } from "node:child_process";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required for prisma migrate deploy");
}

const prismaArgs = ["--filter", "@english-saas/db", "exec", "prisma"];

function run(args, { capture = false } = {}) {
  const result = spawnSync("corepack", ["pnpm@10.12.1", ...prismaArgs, ...args], {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: process.platform === "win32",
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (capture && output) process.stdout.write(output);
  return { ok: result.status === 0, output };
}

// Production was created before Prisma migrations were introduced, so it has a
// non-empty schema but no _prisma_migrations history. Baseline 0001_init only
// when Prisma reports a missing migration history — never on SQL failures.
const first = run(["migrate", "deploy"], { capture: true });
if (first.ok) process.exit(0);

const baselineNeeded = /P3005|migrations? table|no migrations? found|migration history|not found in migrations|baseline/i.test(first.output);
if (!baselineNeeded) {
  throw new Error(`prisma migrate deploy failed:\n${first.output}`);
}

console.log("Baselining existing schema with 0001_init");
const resolve = run(["migrate", "resolve", "--applied", "0001_init"]);
if (!resolve.ok) throw new Error("prisma migrate resolve failed");
const second = run(["migrate", "deploy"]);
if (!second.ok) throw new Error("prisma migrate deploy failed after baselining");
