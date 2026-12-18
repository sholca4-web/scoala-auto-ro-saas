import { get, set } from "idb-keyval";
export type Row = Record<string, any>;
export type Data = Record<string, Row[]>;
export const tables =
  "schools members licenses instructors students identities documents exams vehicles assignments lessons trips fuel packages charges payments audit series printed templates drafts cohorts".split(
    " ",
  );
export const empty = (): Data => Object.fromEntries(tables.map((t) => [t, []]));
export const uid = () => crypto.randomUUID();
export function date(n = 0) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const names = [
  "Înscris",
  "Acte complete",
  "Teorie",
  "Admis sală",
  "Practică",
  "Programat traseu",
  "Admis",
  "Respins",
];
export const stages =
  "inscris acte_complete teorie admis_sala practica programat_traseu admis respins".split(
    " ",
  );
export const docs: Row = {
  medical: "Fișă medicală",
  psihologic: "Aviz psihologic",
  cazier: "Cazier judiciar",
  taxa: "Taxă permis",
  ci: "Copie CI",
};
export function seed() {
  const d = empty();
  d.schools = [
    { school_id: "demo", name: "Academia Drive", buffer_minutes: 10 },
  ];
  d.licenses = [
    {
      school_id: "demo",
      status: "active",
      max_instructors: 10,
      max_vehicles: 15,
      expires_at: date(180),
    },
  ];
  d.series = ["contract", "chitanta"].map((kind) => ({
    id: uid(),
    kind,
    prefix: kind === "contract" ? "CT" : "CH",
  }));
  d.members = [
    "Andrei Popescu",
    "Mihai Stan",
    "Cristina Pavel",
    "Dan Radu",
  ].map((display_name, i) => ({
    display_name,
    user_id: "i" + i,
    enabled: true,
    role_name: "instructor",
  }));
  d.instructors = d.members.map(({ user_id }, i) => ({
    id: user_id,
    slot: i + 1,
    categories: ["B"],
    certificate_until: date(100),
  }));
  d.vehicles = ["B 124 DRV", "B 308 DRV", "B 042 DRV", "B 515 DRV"].map(
    (plate, i) => ({
      plate,
      id: "v" + i,
      slot: i + 1,
      km: 24000,
      category: "B",
      itp: date(i ? 90 : 3),
      rca: date(i === 1 ? 12 : 150),
    }),
  );
  d.assignments = d.vehicles.map((v, i) => ({
    id: uid(),
    vehicle_id: v.id,
    instructor_id: "i" + i,
  }));
  "Elena Ionescu,Matei Dumitru,Sofia Marin,David Popa,Ioana Enache,Victor Dinu,Ana Tudor,Paul Toma,Luca Ilie,Daria Rusu,Florin Lupu,Maria Olteanu"
    .split(",")
    .forEach((n, i) => {
      const [given_name, surname] = n.split(" "),
        id = "s" + i,
        instructor_id = "i" + (i % 4);
      d.students.push({
        id,
        given_name,
        surname,
        instructor_id,
        category: "B",
        registration: "2026-" + (101 + i),
        status: ["practica", "teorie", "inscris", "admis_sala"][i % 4],
        target_minutes: 1800,
      });
      Object.keys(docs)
        .slice(0, i < 8 ? 5 : i < 11 ? 3 : 0)
        .forEach((kind) =>
          d.documents.push({ id: uid(), student_id: id, kind, verified: true }),
        );
      d.charges.push({ student_id: id, id, amount: 3000, kind: "Școlarizare" });
      if (i < 9)
        d.payments.push({
          student_id: id,
          id,
          charge_id: id,
          amount: 1500,
          paid_at: date(-i),
        });
      for (let j = -6; j <= 5; j++)
        if (i < 8 - (Math.abs(j) % 4)) {
          const start = new Date(
            date(j) + "T" + String(8 + i).padStart(2, "0") + ":00",
          );
          d.lessons.push({
            id: uid(),
            student_id: id,
            instructor_id,
            vehicle_id: "v" + (i % 4),
            starts_at: start.toISOString(),
            ends_at: new Date(+start + 5400000).toISOString(),
            status: j < 0 ? "done" : "planned",
          });
        }
    });
  return d;
}
export type Op = { table: string; row: Row; edit?: boolean };
export function apply(data: Data, ops: Op[]) {
  const next = { ...data };
  for (const { table, row, edit } of ops) {
    const key = ["licenses", "schools"].includes(table)
      ? "school_id"
      : table === "members"
        ? "user_id"
        : "id";
    next[table] = edit
      ? next[table].map((r) =>
          r[key] === row[key]
            ? { ...r, ...row, revision: (r.revision || 1) + 1 }
            : r,
        )
      : [...(next[table] || []), { revision: 1, ...row }];
  }
  return next;
}

async function deviceKey(scope: string): Promise<CryptoKey> {
  const id = "device:" + scope.split(":")[1];
  return navigator.locks.request(id, async () => {
    const existing = await get(id);
    if (existing) return existing;
    const k = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    await set(id, k);
    return k;
  });
}
const bytes = (s: string) => new TextEncoder().encode(s);
export async function write(key: string, state: any) {
  if (!key.startsWith("auto:")) return set(key, state);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: bytes(key) },
    await deviceKey(key),
    bytes(JSON.stringify(state)),
  );
  await set(key, { iv, cipher });
}
export async function read(key: string) {
  const s = await get(key);
  if (!s?.cipher) {
    if (s && key.startsWith("auto:")) await write(key, s);
    return s;
  }
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: s.iv, additionalData: bytes(key) },
    await deviceKey(key),
    s.cipher,
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function enqueue(key: string, ops: Op[], local: boolean) {
  const s = await read(key);
  const next = {
    ...s,
    data: apply(s.data, ops),
    queue: local ? s.queue : [...s.queue, ops],
  };
  await write(key, next);
  return next;
}
