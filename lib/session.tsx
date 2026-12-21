import { isolate } from "./conflict";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useState, useRef } from "react";
import { empty, read, write, seed, enqueue, uid, Row, Op, Data } from "./data";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const db = url
  ? createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: {
        storage:
          typeof window === "undefined" ? undefined : window.sessionStorage,
        storageKey: "auto-ro-auth",
        detectSessionInUrl: false,
      },
      db: { schema: "auto_ro" },
    })
  : null;
function validateRows(data: Data, school: string) {
  if (
    Object.values(data).some((rows) =>
      rows.some((row) => row.school_id !== school),
    )
  )
    throw Error("Datele nu corespund școlii active.");
}
async function memberships() {
  const [{ data, error }, owner] = await Promise.all([
    db!.rpc("my_schools"),
    db!.rpc("owner_access"),
  ]);
  if (error || owner.error) throw error || owner.error;
  const list: Row[] = data || [];
  if (owner.data)
    list.unshift({
      school_id: "owner",
      role_name: "owner",
      display_name: "Super Admin",
      name: "Platformă SaaS",
    });
  return list;
}
export function useSession() {
  const [gate, deny] = useState("");
  async function authorize(id: string, code = "") {
    const key = "auto-device:" + id;
    const secret = await navigator.locks.request(key, () => {
      const value = localStorage.getItem(key) || uid() + uid();
      localStorage.setItem(key, value);
      return value;
    });
    const ua = navigator.userAgent;
    const browser = /Edg/.test(ua)
      ? "Edge"
      : /Firefox|FxiOS/.test(ua)
        ? "Firefox"
        : /Chrome|CriOS/.test(ua)
          ? "Chrome"
          : /Safari/.test(ua)
            ? "Safari"
            : "Browser";
    const os =
      ua.match(/Android|iPhone|iPad|Windows|Macintosh|Linux/)?.[0] || "";
    const { data: state, error } = await db!.rpc("register_device", {
      secret,
      label_in: browser + " · " + os,
      code,
    });
    if (error) throw error;
    if (state !== "approved") {
      sessionStorage.removeItem("active-school");
      sessionStorage.removeItem("device-checked");
      setUser(undefined);
      show(empty());
      setChoices([]);
      deny(state || "expired");
      if (code && state?.startsWith("pending:"))
        notice("Cod incorect sau expirat.");
      return false;
    }
    sessionStorage.setItem("device-checked", id);
    deny("");
    return true;
  }
  const [challenge, ask] = useState("");
  const [choices, setChoices] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    inFlight = useRef(false);
  async function check(u: Row) {
    const session = (await db!.auth.getSession()).data.session;
    if (
      session?.user.id !== u.id ||
      sessionStorage.getItem("active-school") !== (u.school || "owner")
    ) {
      location.reload();
      throw Error("Sesiunea s-a schimbat.");
    }
  }

  const [data, show] = useState<Data>(empty()),
    [user, setUser] = useState<Row>(),
    [error, notice] = useState(""),
    [pending, count] = useState(0),
    [conflicts, review] = useState<Row[]>([]),
    [online, net] = useState(true);
  function display(s: any) {
    show(s.data);
    count(s.queue.length);
    review((s.conflicts || []).filter((c: Row) => c.role === s.user?.role));
  }
  async function sync(u = user) {
    if (!db || !u || !navigator.onLine) return;
    let blocked = false;
    await navigator.locks.request(u.key, async () => {
      await check(u);
      if (!(await authorize(u.id))) return;
      const list = await memberships();
      const membership = list.find(
        (m) => m.school_id === (u.school || "owner") && m.role_name === u.role,
      );
      const state = await read(u.key);
      if (!membership) {
        await write(u.key, {
          user: state?.user,
          data: empty(),
          queue: state?.queue || [],
          conflicts: state?.conflicts || [],
        });
        sessionStorage.removeItem("active-school");
        location.reload();
        throw Error("Acces modificat");
      }
      if (state?.queue.length && state.user?.role !== u.role)
        throw Error("Rolul s-a schimbat. Verifică loturile nesincronizate.");
      setChoices(list);
      if (state?.queue.length) {
        for (const batch of state.queue.slice()) {
          await check(u);
          if (
            batch.some(
              (o: Op) => o.row.school_id && o.row.school_id !== u.school,
            )
          )
            throw Error("Lotul aparține altei școli.");
          const { error } = await db!.rpc("sync_batch", {
            s: u.school,
            token: batch[0].token,
            ops: batch,
          });
          if (error) {
            state.conflicts = isolate(state, error, u.role);
            blocked = true;
            break;
          }
          state.queue.shift();
          await write(u.key, state);
          count(state.queue.length);
        }
      }
      const result = empty();
      if (u.role === "owner") {
        result.receipts = [];
        result.admin_invites = [];
        const { data: ids, error } = await db!.rpc("managed_school_ids");
        if (error) throw error;
        result.managed = (ids || []).map((school_id: string) => ({
          school_id,
        }));
      }
      await Promise.all(
        (u.role === "owner"
          ? [
              "schools",
              "licenses",
              "receipts",
              "audit",
              "admin_invites",
              "templates",
            ]
          : Object.keys(result)
        ).map(async (t) => {
          for (let i = 0; ; i += 1000) {
            let q = db!
              .from(t)
              .select(
                t === "licenses"
                  ? "school_id,status,max_vehicles,max_instructors,expires_at,grace_until,archived_status,plan_name,monthly_ron,cycle_months"
                  : "*",
              );
            if (!u.school && t === "templates") q = q.like("kind", "scan-%");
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
        await write(u.key, {
          data: empty(),
          queue: state?.queue || [],
          conflicts: state?.conflicts || [],
          user: state?.user,
        });
        throw Error("Acces suspendat");
      }
      await check(u);
      if (u.school) {
        validateRows(result, u.school);
        if (!result.licenses.length) {
          const { school_id, status, expires_at, grace_until } = membership;
          result.licenses = [{ school_id, status, expires_at, grace_until }];
        }
      }
      const fresh = {
        data: result,
        conflicts: state?.conflicts || [],
        queue: [],
        user: u,
        checkedAt: Date.now(),
      };
      if (u.school) await write(u.key, fresh);
      else {
        const { del } = await import("idb-keyval");
        await del(u.key);
      }
      display(fresh);
    });
    if (blocked && u === user)
      throw Error("Verifică modificările locale nesincronizate.");
  }
  async function connect(
    email?: string,
    password?: string,
    school?: string,
    code?: string,
  ) {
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
      sessionStorage.removeItem("device-checked");
      const { error } = await db.auth.signInWithPassword({
        email,
        password: password!,
      });
      if (error) throw error;
      sessionStorage.removeItem("active-school");
    }
    const session = (await db.auth.getSession()).data.session;
    if (!session) return;
    const id = session.user.id;
    const chosen = school || sessionStorage.getItem("active-school");
    const scope = (schoolId: string) =>
      "auto:" + id + ":" + (schoolId === "owner" ? "" : schoolId);
    if (!navigator.onLine) {
      if (
        sessionStorage.getItem("device-checked") !== id ||
        !localStorage.getItem("auto-device:" + id) ||
        !chosen ||
        chosen === "owner" ||
        !session.expires_at ||
        session.expires_at * 1000 <= Date.now()
      )
        throw Error("Reconectează-te pentru a verifica accesul.");
      const key = scope(chosen),
        s = await read(key);
      if (
        !s?.user ||
        s.user.id !== id ||
        s.user.school !== chosen ||
        s.user.key !== key ||
        !s.checkedAt ||
        Date.now() - s.checkedAt > 86400000
      )
        throw Error("Prima conectare sau revalidarea necesită internet.");
      validateRows(s.data, chosen);
      display(s);
      setUser(s.user);
      return;
    }
    const level = await db.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level.error) throw level.error;
    if (level.data.nextLevel === "aal2" && level.data.currentLevel !== "aal2") {
      const factors = await db.auth.mfa.listFactors();
      const id = factors.data?.totp[0]?.id;
      if (!id) throw Error("Factor indisponibil");
      ask(id);
      return;
    }
    ask("");
    const accepted = await db.rpc("accept_admin");
    if (accepted.error) throw accepted.error;
    if (!(await authorize(id, code))) return;
    const list = await memberships();
    if (
      level.data.nextLevel === "aal1" &&
      list.some((x) => x.role_name === "owner") &&
      !sessionStorage.getItem("later-mfa:" + id)
    ) {
      deny("optional:" + id);
      return;
    }
    setChoices(list);
    const choice =
      list.find((x) => x.school_id === chosen) ||
      (list.length === 1 ? list[0] : undefined);
    if (!choice) {
      if (!list.length)
        throw Error("Nu există o școală activă pentru acest cont.");
      return;
    }
    const u = {
      id,
      role: choice.role_name,
      name: choice.display_name,
      school: choice.school_id === "owner" ? null : choice.school_id,
      key: scope(choice.school_id),
    };
    sessionStorage.setItem("active-school", choice.school_id);
    await sync(u);
    setUser(u);
  }
  async function login(
    email?: string,
    password?: string,
    school?: string,
    code?: string,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    notice("");
    try {
      await connect(email, password, school, code);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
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
    const onLogout = (e: StorageEvent) => {
      if (user?.id && e.key === "auto-logout:" + user.id) {
        sessionStorage.removeItem("auto-ro-auth");
        sessionStorage.removeItem("active-school");
        location.reload();
      }
    };
    const subscription = db?.auth.onAuthStateChange((event, session) => {
      if (
        user?.id &&
        (event === "SIGNED_OUT" || (session && session.user.id !== user.id))
      ) {
        sessionStorage.removeItem("active-school");
        location.reload();
      }
    });
    const checkFocus = () => {
      if (user?.id && navigator.onLine) refresh();
    };
    const timer = setInterval(() => {
      if (user?.id && navigator.onLine)
        authorize(user.id).catch((e) => notice(e.message));
    }, 60000);
    window.addEventListener("focus", checkFocus);
    window.addEventListener("storage", onLogout);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      clearInterval(timer);
      subscription?.data.subscription.unsubscribe();
      window.removeEventListener("focus", checkFocus);
      window.removeEventListener("storage", onLogout);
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
    if (db) {
      await check(user);
      if (
        !user.school ||
        ops.some((op) => op.row.school_id && op.row.school_id !== user.school)
      )
        throw Error("Școală incorectă.");
      ops = ops.map((op) => ({
        ...op,
        row: { ...op.row, school_id: user.school },
      }));
    }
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
    gate,
    challenge,
    choices,
    busy,
    switchSchool: () => {
      sessionStorage.removeItem("active-school");
      location.reload();
    },
    sync,
    save,
    error,
    notice,
    online,
    pending,
    conflicts,
    resolveConflict: async (at: number) => {
      if (!user || !db || !navigator.onLine) return;
      await sync(user);
      await navigator.locks.request(user.key, async () => {
        await check(user);
        const state = await read(user.key);
        if (state?.user?.role !== user.role) return;
        state.conflicts = (state.conflicts || []).filter(
          (c: Row) => c.at !== at || c.role !== user.role,
        );
        await write(user.key, state);
        display(state);
      });
    },
    locked,
    logout: async () => {
      const id = (await db?.auth.getSession())?.data.session?.user.id;
      if (id) {
        localStorage.setItem("auto-logout:" + id, String(Date.now()));
        const { keys, del } = await import("idb-keyval");
        for (const key of await keys())
          if (typeof key === "string" && key.startsWith("auto:" + id + ":")) {
            await navigator.locks.request(key, async () => {
              const state = await read(key);
              if (!state?.queue?.length && !state?.conflicts?.length)
                await del(key);
              else
                await write(key, {
                  user: state.user,
                  queue: state.queue,
                  conflicts: state.conflicts || [],
                  data: empty(),
                });
            });
          }
      }
      sessionStorage.removeItem("active-school");
      try {
        await db?.auth.signOut({ scope: "local" });
      } finally {
        sessionStorage.removeItem("auto-ro-auth");
        location.reload();
      }
    },
  };
}
