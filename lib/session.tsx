import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { empty, read, write, seed, enqueue, uid, Row, Op, Data } from "./data";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const db = url
  ? createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      db: { schema: "auto_ro" },
    })
  : null;
export function useSession() {
  const [data, show] = useState<Data>(empty()),
    [user, setUser] = useState<Row>(),
    [error, notice] = useState(""),
    [pending, count] = useState(0),
    [online, net] = useState(true);
  function display(s: any) {
    show(s.data);
    count(s.queue.length);
  }
  async function sync(u = user) {
    if (!db || !u || !navigator.onLine) return;
    await navigator.locks.request(u.key, async () => {
      const state = await read(u.key);
      if (state?.queue.length) {
        for (const batch of state.queue.slice()) {
          const { error } = await db!.rpc("sync_batch", {
            s: u.school,
            token: batch[0].token,
            ops: batch,
          });
          if (error) throw error;
          state.queue.shift();
          await write(u.key, state);
          count(state.queue.length);
        }
      }
      const result = empty();
      await Promise.all(
        (u.role === "owner"
          ? ["schools", "licenses"]
          : Object.keys(result)
        ).map(async (t) => {
          for (let i = 0; ; i += 1000) {
            let q = db!
              .from(t)
              .select(
                t === "licenses"
                  ? "school_id,status,max_vehicles,max_instructors,expires_at,grace_until"
                  : "*",
              );
            if (u.school) q = q.eq("school_id", u.school);
            const { data, error } = await q
              .order(
                t === "audit"
                  ? "event_id"
                  : t === "members"
                    ? "user_id"
                    : ["schools", "licenses"].includes(t)
                      ? "school_id"
                      : "id",
              )
              .range(i, i + 999);
            if (error) throw error;
            result[t].push(...(data as any));
            if (data.length < 1000) break;
          }
        }),
      );
      if (u.school && !result.schools.length) {
        show(empty());
        await write(u.key, { data: empty(), queue: [] });
        throw Error("Acces suspendat");
      }
      const fresh = { data: result, queue: [], user: u };
      await write(u.key, fresh);
      display(fresh);
    });
  }
  async function login(email?: string, password?: string, school?: string) {
    if (!db) {
      const key = "demo-v2",
        u = { key, role: "admin", school: "demo", name: "Alex Marinescu" };
      const s = (await read(key)) || { data: seed(), queue: [] };
      await write(key, s);
      display(s);
      setUser(u);
      return;
    }
    if (email) {
      const { error } = await db.auth.signInWithPassword({
        email,
        password: password!,
      });
      if (error) throw error;
    }
    const id = (await db.auth.getSession()).data.session?.user.id;
    if (!id) return;
    const key =
      "auto:" +
      id +
      ":" +
      (school || localStorage.getItem("school:" + id) || "");
    if (!navigator.onLine) {
      const s = await read(key);
      if (!s?.user) throw Error("Prima conectare necesită internet");
      display(s);
      setUser(s.user);
      return;
    }
    const { data: owner } = await db.rpc("owner_access");
    const { data: members, error } = await db
      .from("members")
      .select()
      .eq("user_id", id)
      .eq("enabled", true);
    if (error) throw error;
    const m = school
      ? members?.find((x) => x.school_id === school)
      : members?.[0];
    if (school && !m) throw Error("Școală indisponibilă");
    if (!m && !owner)
      throw Error("Nu există o școală activă pentru acest cont.");
    const u = {
      id,
      role: owner && !school ? "owner" : m!.role_name,
      name: m?.display_name || "Super Admin",
      school: owner && !school ? null : m!.school_id,
      key: "auto:" + id + ":" + (owner && !school ? "" : m!.school_id),
    };
    localStorage.setItem("school:" + id, u.school || "");
    setUser(u);
    const saved = await read(u.key);
    if (saved) display(saved);
    await sync(u);
  }
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js");
    net(navigator.onLine);
    login().catch((e) => notice(e.message));
  }, []);
  useEffect(() => {
    const refresh = () => {
      net(navigator.onLine);
      sync().catch((e) => notice(e.message));
    };
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, [user]);
  const l = data.licenses[0];
  const locked =
    user?.role !== "owner" &&
    (!l ||
      ["read_only", "suspended"].includes(l.status) ||
      (+new Date(l.expires_at) <= Date.now() &&
        !(
          l.status === "grace_period" && +new Date(l.grace_until) > Date.now()
        )));
  async function save(...ops: Op[]) {
    if (locked || !user) throw Error("Acces doar pentru citire");
    const token = uid();
    await navigator.locks.request(user.key, async () =>
      display(
        await enqueue(
          user.key,
          ops.map((o) => ({ ...o, token })),
          !db,
        ),
      ),
    );
    await sync();
  }
  return {
    data,
    user,
    login,
    sync,
    save,
    error,
    notice,
    online,
    pending,
    locked,
    logout: async () => {
      if (user && !pending) await write(user.key, null);
      await db?.auth.signOut({ scope: "local" });
      location.reload();
    },
  };
}
