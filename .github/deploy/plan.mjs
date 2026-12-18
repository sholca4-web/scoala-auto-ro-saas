import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const base = [
  "20261218084539",
  "20261218084559",
  "20261218084627",
  "20261218111309",
  "20261218170127",
];
const hash = (text) => createHash("sha256").update(text).digest("hex");
export function files() {
  const dir = "supabase/migrations/";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((file) => {
      const m = /^(\d{14})_([a-z][a-z0-9_]*)\.sql$/.exec(file);
      if (!m || m[1] <= base.at(-1)) throw Error("Nume de migrare invalid");
      const sql = readFileSync(dir + file, "utf8");
      if (
        !sql.trim() ||
        /^\s*(begin|commit|rollback|end|start transaction)\s*;/im.test(sql)
      )
        throw Error(
          "Migrarea trebuie să lase tranzacția în gestiunea fluxului",
        );
      return { file, version: m[1], name: m[2], sql };
    });
}
export function plan(local, history, approved) {
  const done = history.slice(base.length);
  if (
    base.some((v, i) => history[i]?.version !== v) ||
    done.length > local.length
  )
    throw Error("Istoric Supabase neașteptat");
  let previous = base.at(-1);
  for (const [i, row] of local.entries()) {
    if (row.version <= previous)
      throw Error("Versiune SQL duplicată sau neordonată");
    previous = row.version;
    const old = done[i];
    if (
      old &&
      (old.version !== row.version ||
        old.name !== row.name ||
        hash(old.sql) !== hash(row.sql))
    )
      throw Error("Istoricul SQL diferă de GitHub");
  }
  const next = local[done.length];
  if (!next && !approved) return null;
  if (!next || next.file !== approved || local.length !== done.length + 1)
    throw Error("Este necesară aprobarea unei singure migrări noi din Actions");
  return next;
}
