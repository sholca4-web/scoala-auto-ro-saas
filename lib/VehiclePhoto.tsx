import { useState } from "react";
export { suggest, vehicleImage } from "./vehicleModel";
export function VehiclePhoto({ initial }: { initial?: string }) {
  const [photo, set] = useState(initial || ""),
    [msg, say] = useState("");
  return (
    <span>
      <input type="hidden" name="photo" value={photo} />
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const input = e.currentTarget,
            file = input.files?.[0];
          if (!file) return;
          input.value = "";
          input.setCustomValidity("Se procesează fotografia");
          say("Se procesează…");
          input.style.pointerEvents = "none";
          try {
            if (file.size > 16000000) throw Error();
            const img = await createImageBitmap(file);
            const canvas = document.createElement("canvas");
            try {
              for (const width of [1920, 1440, 1080, 800, 600]) {
                const scale = Math.min(
                  1,
                  width / Math.max(img.width, img.height),
                );
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                canvas
                  .getContext("2d")!
                  .drawImage(img, 0, 0, canvas.width, canvas.height);
                const data = canvas.toDataURL("image/webp", 0.85);
                if (
                  data.startsWith("data:image/webp;") &&
                  data.length <= 180000
                ) {
                  set(data);
                  say("");
                  return;
                }
              }
              throw Error();
            } finally {
              img.close();
            }
          } catch {
            say("Fotografie neadăugată. Alege JPG, PNG sau WebP sub 16 MB.");
          } finally {
            input.setCustomValidity("");
            input.style.pointerEvents = "";
          }
        }}
      />
      {msg}
      {photo && (
        <>
          <img
            style={{
              display: "block",
              width: "100%",
              maxHeight: 125,
              objectFit: "contain",
            }}
            src={photo}
            alt="Vehicul"
          />
          <button type="button" onClick={() => set("")}>
            Elimină fotografia
          </button>
        </>
      )}
      <small>
        Fotografia se folosește și pentru vehiculele fără poză din aceeași
        categorie, cu aceeași marcă și același model.
      </small>
    </span>
  );
}
