/**
 * Runs supabase/tests on the real migrations, in a throwaway Postgres in the temp folder.
 * Needs PostgreSQL 17's bin folder on PATH; no Docker, and nothing hosted is touched.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MIGRATIONS = "supabase/migrations";
const dir = mkdtempSync(join(tmpdir(), "cowrie-rls-"));
const data = join(dir, "data");

function run(command, args) {
  const { status, error, stdout, stderr } = spawnSync(command, args, {
    encoding: "utf8",
    env: { ...process.env, PGCLIENTENCODING: "UTF8" },
  });
  if (error) throw error;
  if (status !== 0) throw new Error(`${command} failed\n${stdout}${stderr}`);
  return stdout + stderr;
}

/** pg_ctl's server keeps the output pipes open, so waiting on them would never end. */
function pgCtl(...args) {
  const { status } = spawnSync("pg_ctl", ["-D", data, "-w", ...args], {
    stdio: "ignore",
  });
  return status === 0;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

let started = false;
try {
  run("initdb", [
    "-D",
    data,
    "-U",
    "admin",
    "-A",
    "trust",
    "-E",
    "UTF8",
    "--no-sync",
  ]);
  const port = await freePort();
  const options = `-p ${port} -c listen_addresses=127.0.0.1 -c fsync=off`;
  started = pgCtl("-l", join(dir, "log"), "-o", options, "start");
  if (!started) throw new Error("Postgres didn't start");

  const psql = (user, file) =>
    run("psql", [
      ...["-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1"],
      ...["-p", String(port), "-U", user, "-d", "postgres", "-f", file],
    ]);

  psql("admin", "supabase/tests/local-supabase.sql");
  for (const file of readdirSync(MIGRATIONS).sort()) {
    psql("postgres", join(MIGRATIONS, file));
  }
  const output = ["shared_ledgers", "invites"]
    .map((name) => psql("postgres", `supabase/tests/${name}.sql`))
    .join("");
  console.log(`${output.match(/ok: /g)?.length ?? 0} RLS checks passed`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (started) pgCtl("-m", "immediate", "stop");
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
}
