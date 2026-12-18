import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import fs from "node:fs";
const db = new PGlite({ extensions: { btree_gist } });
try {
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;grant usage on schema auth to authenticated;",
  );
  for (const file of process.argv.slice(2)) {
    await db.exec(fs.readFileSync(file, "utf8"));
    console.log(file, "OK");
  }
} catch (e) {
  console.error(
    e.message,
    e.where,
    e.position,
    e.query?.slice(+e.position - 80, +e.position + 80),
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
