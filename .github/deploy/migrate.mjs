import pg from "pg";
import { files, plan } from "./plan.mjs";
const ref = "konlpagykgyxnqemqscx";
async function run() {
  const local = files();
  if (!process.env.DB_URL) throw Error("missing");
  const u = new URL(process.env.DB_URL);
  if (
    !["postgresql:", "postgres:"].includes(u.protocol) ||
    !/^aws-\d+-eu-central-1\.pooler\.supabase\.com$/.test(u.hostname) ||
    u.username !== "postgres." + ref ||
    u.port !== "5432" ||
    u.pathname !== "/postgres" ||
    !u.password
  )
    throw Error("target");
  const db = new pg.Client({
    host: u.hostname,
    user: u.username,
    password: decodeURIComponent(u.password),
    database: "postgres",
    port: 5432,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 15000,
  });
  await db.connect();
  try {
    await db.query(
      "begin; set local lock_timeout='5s'; set local statement_timeout='90s'; select pg_advisory_xact_lock(82734166)",
    );
    const { rows } = await db.query(
      "select version,name,case when version > '20261218084627' then statements[1] end as sql from supabase_migrations.schema_migrations order by version",
    );
    const next = plan(local, rows, process.env.APPROVED_FILE);
    if (next) {
      await db.query(next.sql);
      await db.query(
        "insert into supabase_migrations.schema_migrations(version,name,statements) values ($1,$2,array[$3]::text[])",
        [next.version, next.name, next.sql],
      );
    }
    await db.query("commit");
    console.log(next ? "Migrare aplicată " + next.file : "Istoric verificat");
  } catch (e) {
    await db.query("rollback");
    throw e;
  } finally {
    await db.end();
  }
}
run().catch((e) => {
  console.error(
    "Verificarea Supabase a oprit publicarea.",
    e.code || "Verifică secretul, istoricul și aprobarea fișierului.",
  );
  process.exitCode = 1;
});
