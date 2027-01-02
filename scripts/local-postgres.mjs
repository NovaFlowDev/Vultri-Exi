// Optional private development cluster. Never connects to the system service.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";

const home = join(process.env.LOCALAPPDATA, "Vult-Exi Aviation", "postgres-18");
const bin = join(process.env.ProgramFiles, "PostgreSQL", "18", "bin");
const data = join(home, "data");
const config = join(home, "connection.json");
const adminFile = join(home, "owner.key");
const port = 55438;
function run(name, args) {
  const result = spawnSync(join(bin, name + ".exe"), args, {
    stdio: "ignore",
    encoding: "utf8",
    windowsHide: true,
    timeout: 60000,
  });
  if (result.status !== 0) {
    console.error(name, result.status, result.error?.code);
    throw new Error(
      name + " failed. Check the cluster directory and server log.",
    );
  }
}
async function start() {
  if (process.env.DATABASE_URL || process.env.PGHOST || process.env.PGDATABASE)
    throw new Error("External database configured. Skipping local setup.");
  mkdirSync(home, { recursive: true, mode: 0o700 });
  if (!existsSync(adminFile)) {
    if (existsSync(data) || existsSync(config))
      throw new Error("Existing cluster has no matching key. No changes made.");
    writeFileSync(adminFile, randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const password = readFileSync(adminFile, "utf8");
  if (!existsSync(join(data, "PG_VERSION"))) {
    if (existsSync(data) || existsSync(config))
      throw new Error("Incomplete cluster. No changes made.");
    run("initdb", [
      "-D",
      data,
      "-U",
      "aviation_owner",
      "-A",
      "scram-sha-256",
      "--pwfile=" + adminFile,
      "--encoding=UTF8",
      "--locale=C",
      "--no-clean",
    ]);
  }
  if (
    spawnSync(join(bin, "pg_ctl.exe"), ["-D", data, "status"], {
      windowsHide: true,
    }).status !== 0
  )
    run("pg_ctl", [
      "-D",
      data,
      "-l",
      join(home, "server.log"),
      "-o",
      "-h 127.0.0.1 -p " + port,
      "-w",
      "start",
    ]);
  const local = { host: "127.0.0.1", port, connectionTimeoutMillis: 5000 };
  const admin = new pg.Client({
    ...local,
    user: "aviation_owner",
    database: "postgres",
    password,
  });
  await admin.connect();
  try {
    const user = "aviation_app",
      database = "vult_exi_aviation";
    if (!existsSync(config)) {
      const key = randomBytes(32).toString("hex");
      await admin.query(
        "CREATE ROLE aviation_app LOGIN PASSWORD '" + key + "'",
      );
      writeFileSync(
        config,
        JSON.stringify({ ...local, user, database, password: key }),
        { flag: "wx", mode: 0o600 },
      );
    }
    if (
      !(
        await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [
          database,
        ])
      ).rowCount
    )
      await admin.query("CREATE DATABASE vult_exi_aviation OWNER aviation_app");
  } finally {
    await admin.end();
  }
  const client = new pg.Client(JSON.parse(readFileSync(config, "utf8")));
  await client.connect();
  await client.query("SELECT 1");
  await client.end();
  console.log("Aviation PostgreSQL ready on local port " + port);
}
start().catch((error) => {
  console.error(
    "Database setup did not finish.",
    error.code ||
      "Check PostgreSQL 18 tools, local configuration and server.log.",
  );
  process.exitCode = 1;
});
