import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import fs from "node:fs";
const db = new PGlite({ extensions: { btree_gist } });
try {
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create table auth.sessions(id uuid,user_id uuid,created_at timestamptz,updated_at timestamptz,user_agent text);create table auth.mfa_factors(user_id uuid,status text);create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$;create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;grant usage on schema auth to authenticated;",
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
