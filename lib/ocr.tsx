import { useState } from "react";
export function Scan() {
  const [msg, set] = useState("");
  return (
    <label>
      Preia date din CI (procesare locală)
      <input
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0],
            form = e.target.form;
          if (!file || !form) return;
          set("Se citește imaginea…");
          let worker;
          try {
            const { createWorker } = await import("tesseract.js");
            const base = location.origin + "/ocr";
            worker = await createWorker("ron", 1, {
              workerPath: base + "/worker.min.js",
              corePath: base + "/tesseract-core-lstm.wasm.js",
              langPath: base,
            });
            const {
              data: { text },
            } = await worker.recognize(file);
            const fields = {
              cnp: text.match(/\b[1-9]\d{12}\b/)?.[0],
              ci_series: text.match(/SERIA\s*([A-Z]{2})/i)?.[1],
              ci_number: text.match(/NR\.?\s*(\d{6})/i)?.[1],
              surname: text.match(/^Nume\b[^\n]*\n([A-ZĂÂÎȘȚ -]+)/im)?.[1],
              given_name: text.match(
                /^Prenume\b[^\n]*\n([A-ZĂÂÎȘȚ -]+)/im,
              )?.[1],
            };
            let count = 0;
            for (const [k, v] of Object.entries(fields)) {
              const input = form.elements.namedItem(k) as HTMLInputElement;
              if (v && input && !input.value) {
                input.value = v.trim();
                count++;
              }
            }
            set(
              count + " câmpuri preluate. Verifică manual înainte de salvare.",
            );
          } catch {
            set("Imaginea nu a putut fi procesată. Completează manual.");
          } finally {
            await worker?.terminate();
          }
        }}
      />
      <p>{msg}</p>
    </label>
  );
}
