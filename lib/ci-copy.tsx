import { useState } from "react";
import { db } from "./session";

export type CopyDraft = {
  school: string;
  student: string;
  photo?: string;
  cnp?: string;
};
export async function saveCopy(d: CopyDraft) {
  if (!db || !d.photo) return;
  const { error } = await db
    .from("ci_copies")
    .insert({ school_id: d.school, student_id: d.student, photo: d.photo });
  if (error)
    throw Error(
      error.code === "23505"
        ? "Există deja o copie. Originalul a fost păstrat."
        : "Nu am putut salva copia. Verifică sincronizarea elevului și conexiunea.",
    );
}
export function printCI(src: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:fixed;left:-10000px;width:210mm;height:297mm;border:0";
  document.body.append(frame);
  const win = frame.contentWindow!,
    doc = win.document;
  const style = doc.createElement("style");
  style.textContent =
    "@page{size:A4 portrait;margin:16mm}body{margin:0}img{display:block;width:155mm;max-height:250mm;object-fit:contain;margin:15mm auto}";
  doc.head.append(style);
  const img = doc.createElement("img");
  win.onafterprint = () => setTimeout(() => frame.remove(), 250);
  img.onload = () => {
    win.focus();
    win.print();
  };
  img.onerror = () => {
    frame.remove();
    alert("Nu pot deschide copia.");
  };
  doc.body.append(img);
  img.src = src;
}
export function SavedCI({ draft }: { draft: CopyDraft }) {
  const [photo, show] = useState(""),
    [note, say] = useState("");
  if (!db) return null;
  const query = () => db!.from("ci_copies");
  return (
    <div>
      <button
        type="button"
        onClick={async () => {
          if (photo) {
            show("");
            return;
          }
          const { data, error } = await query()
            .select("photo")
            .eq("school_id", draft.school)
            .eq("student_id", draft.student)
            .maybeSingle();
          say(
            error
              ? "Copia nu poate fi încărcată."
              : data
                ? ""
                : "Nu există copie salvată.",
          );
          show(data?.photo || "");
        }}
      >
        {photo ? "Ascunde copia" : "Vezi copia CI salvată"}
      </button>{" "}
      {note}
      {photo && (
        <>
          <img
            style={{ display: "block", maxWidth: "100%", maxHeight: 340 }}
            alt="Copie CI"
            src={photo}
          />
          <button type="button" onClick={() => printCI(photo)}>
            Tipărește copia CI
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!confirm("Ștergi copia CI din dosarul elevului?")) return;
              const { error } = await query()
                .delete()
                .eq("school_id", draft.school)
                .eq("student_id", draft.student)
                .select("student_id")
                .single();
              if (!error) show("");
              say(error ? "Ștergerea a eșuat." : "Copie ștearsă.");
            }}
          >
            Șterge copia CI
          </button>
        </>
      )}
    </div>
  );
}
