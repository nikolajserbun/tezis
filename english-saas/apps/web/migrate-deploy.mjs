import { spawnSync } from "node:child_process";

const prismaArgs = ["--filter", "@english-saas/db", "exec", "prisma"];

function run(args) {
  const result = spawnSync("corepack", ["pnpm@10.12.1", ...prismaArgs, ...args], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`prisma ${args.join(" ")} failed`);
  }
}

// Production was created before Prisma migrations were introduced, so it has a
// non-empty schema but no _prisma_migrations history. Baseline 0001_init once,
// then apply pending migrations. Databases with history take the first branch.
try {
  run(["migrate", "deploy"]);
} catch {
  console.log("Baselining existing schema with 0001_init");
  run(["migrate", "resolve", "--applied", "0001_init"]);
  run(["migrate", "deploy"]);
}
