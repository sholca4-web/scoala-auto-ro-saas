import { suggest, VehiclePhoto } from "./VehiclePhoto";
import { Dictate } from "./Platform";
import { useEffect, useRef, useState } from "react";
import { Row, uid, date } from "./data";
import { db } from "./session";
import { X } from "lucide-react";
export type Form = {
  title: string;
  fields: Row;
  initial?: Row;
  submit: (v: Row) => any;
  extra?: any;
  button?: string;
  toolbar?: any;
  sections?: Row;
  onField?: (form: HTMLFormElement, key: string, value: string) => void;
  afterSave?: () => void;
};
export function Dialog({
  form,
  close,
  voice,
}: {
  form: Form;
  close: () => void;
  voice?: boolean;
}) {
  const frm = useRef<HTMLFormElement>(null);
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <div className="shade">
      <section className={form.sections ? "modal enroll" : "modal"}>
        <header>
          <h2>{form.title}</h2>
          <button onClick={close}>
            <X />
          </button>
        </header>
        <form
          ref={frm}
          onChange={(e) => {
            const el = e.target as unknown as HTMLInputElement;
            if (el.name === "vin") suggest(e.currentTarget, el.value);
            form.onField?.(e.currentTarget, el.name, el.value);
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            const v: Row = {};
            const f = new FormData(e.currentTarget);
            for (const [k, [, type]] of Object.entries(form.fields)) {
              let a = f.get(k);
              v[k] =
                type === "checkbox"
                  ? !!a
                  : !a
                    ? null
                    : type === "number"
                      ? Number(a)
                      : type === "datetime-local"
                        ? new Date(String(a)).toISOString()
                        : a;
            }
            wait(true);
            try {
              await form.submit(v);
              close();
              if ((e.nativeEvent as SubmitEvent).submitter?.id === "savePrint")
                form.afterSave?.();
            } catch (e: any) {
              set(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          {form.toolbar}
          {form.afterSave && form.extra}
          <div className="fields">
            {Object.entries(form.fields).map(
              ([k, [label, type = "text", optional]]) => (
                <div key={k} style={{ display: "contents" }}>
                  {form.sections?.[k] && <h3>{form.sections[k]}</h3>}
                  <label>
                    {label}
                    {form.sections && !optional && type !== "checkbox" && (
                      <b style={{ color: "#d04751" }}> *</b>
                    )}
                    {type === "vehiclePhoto" ? (
                      <VehiclePhoto initial={form.initial?.photo} />
                    ) : typeof type === "object" ? (
                      <select
                        name={k}
                        required={!optional}
                        defaultValue={form.initial?.[k] || ""}
                      >
                        <option value="">Alege…</option>
                        {Object.entries(type).map(([id, name]) => (
                          <option key={id} value={id}>
                            {String(name)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        name={k}
                        type={type}
                        required={!optional && type !== "checkbox"}
                        step={type === "number" ? "any" : undefined}
                        defaultChecked={
                          type === "checkbox" ? form.initial?.[k] : undefined
                        }
                        defaultValue={
                          type === "checkbox"
                            ? undefined
                            : (form.initial?.[k] ?? "")
                        }
                      />
                    )}
                  </label>
                  {voice && k === "notes" && (
                    <Dictate
                      onText={(t) => {
                        const el = frm.current?.elements.namedItem(
                          k,
                        ) as HTMLInputElement;
                        if (el) el.value = (el.value + " " + t).trim();
                      }}
                    />
                  )}
                </div>
              ),
            )}
          </div>
          {!form.afterSave && form.extra}
          {error && <p role="alert">{error}</p>}
          <div className="saveOps">
            <button disabled={busy} className="primary">
              {form.button || "Salvează"}
            </button>
            {form.afterSave && (
              <button disabled={busy} id="savePrint" className="secondary">
                Salvează și tipărește
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
export function accountForm(
  edit: Row | undefined,
  reload: () => Promise<any>,
): Form {
  return {
    extra: !edit ? (
      <p>
        Poți configura școala înainte de a alege administratorul. Lasă e-mailul
        liber și folosește ulterior „Asociază e-mail”. Dacă introduci adresa
        acum, invitația este valabilă 7 zile.
      </p>
    ) : null,
    title: edit ? "Licență" : "Școală nouă",
    initial: {
      ...edit,
      grace_until: edit?.grace_until?.slice(0, 10),
      expires_at: edit?.expires_at.slice(0, 10) ?? date(14),
    },
    fields: {
      ...(!edit
        ? {
            title: ["Școala"],
            mail: ["E-mail administrator (opțional)", "email", true],
            trial: ["Probă gratuită • 14 zile (înlocuiește data)", "checkbox"],
          }
        : {
            status: [
              "Stare",
              Object.fromEntries(
                ["active", "grace_period", "read_only", "suspended"].map(
                  (k) => [k, k],
                ),
              ),
            ],
            grace_until: ["Grație până la", "date", true],
          }),
      max_instructors: ["Instructori", "number"],
      max_vehicles: ["Vehicule", "number"],
      expires_at: ["Expiră la", "date"],
    },
    submit: async (v) => {
      if (edit) {
        const { error } = await db!
          .from("licenses")
          .update(v)
          .eq("school_id", edit.school_id);
        if (error) throw error;
      } else {
        const secret = uid() + uid();
        const hash = Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(secret),
            ),
          ),
        )
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("");
        const { error } = await db!.rpc("provision_email", {
          s: uid(),
          title: v.title,
          mail: v.mail?.trim() || null,
          secret_hash: "\\x" + hash,
          people: v.max_instructors,
          cars: v.max_vehicles,
          expiry: v.trial
            ? new Date(Date.now() + 14 * 86400000).toISOString()
            : v.expires_at,
        });
        if (error) throw error;
        prompt("Salvează cheia acum", secret);
      }
      await reload();
    },
  };
}
