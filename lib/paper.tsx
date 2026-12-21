import { useState } from "react";
export type Part = string | string[][];
export function parsePaper(text: string) {
  const parts: Part[] = [];
  for (const line of text.split("\n")) {
    if (!/^\s*\|.*\|\s*$/.test(line)) {
      parts.push(line);
      continue;
    }
    const row = line
      .trim()
      .slice(1, -1)
      .split("|")
      .map((x) => x.trim());
    const last = parts.at(-1);
    if (Array.isArray(last) && last[0].length === row.length) last.push(row);
    else parts.push([row]);
  }
  return parts;
}
export function Paper({ text }: { text: string }) {
  return (
    <>
      {parsePaper(text).map((part, i) =>
        typeof part === "string" ? (
          <div key={i} style={{ minHeight: "1.3em" }}>
            {part}
          </div>
        ) : (
          <table key={i}>
            <tbody>
              {part.map((row, j) => (
                <tr key={j}>
                  {row.map((v, k) => (
                    <td key={k}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ),
      )}
    </>
  );
}
export function Download({
  root,
}: {
  root: React.RefObject<HTMLDivElement | null>;
}) {
  const [msg, say] = useState("");
  async function download(pdf: boolean) {
    try {
      say("Pregătesc fișierul…");
      const pages = Array.from(
        root.current!.querySelectorAll<HTMLElement>(".scannedPage"),
      ).map((page) =>
        Array.from(page.childNodes).map((el): Part =>
          el instanceof HTMLTableElement
            ? Array.from(el.rows, (r) =>
                Array.from(r.cells, (c) => c.innerText.trim()),
              )
            : el.textContent || "",
        ),
      );
      if (!pages.length) throw Error("Selectează un elev.");
      const blob = pdf
        ? await (await import("./writable")).pdfFile(pages)
        : await (await import("./word")).wordFile(pages);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "AutoPilot." + (pdf ? "pdf" : "docx");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say("");
    } catch (e: any) {
      say(e.message);
    }
  }
  return (
    <>
      <button onClick={() => download(false)}>Word</button>
      <button onClick={() => download(true)}>PDF editabil</button>
      {msg && <span role="status">{msg}</span>}
    </>
  );
}
// Straight, dark ruling on a light background. Fall back to OCR text if no grid is found.
export async function detectGrid(
  image: string,
  data: import("tesseract.js").Page,
) {
  const img = new Image();
  img.src = image;
  await img.decode();
  const c = document.createElement("canvas"),
    w = (c.width = img.width),
    h = (c.height = img.height),
    ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  function marks(vertical: boolean, from: number, to: number) {
    const out: number[] = [];
    let prev = -10;
    for (let a = 0; a < (vertical ? w : h); a++) {
      let hits = 0;
      for (let b = from; b < to; b++)
        if (pixels[(vertical ? b * w + a : a * w + b) * 4 + 1] < 140) hits++;
      if (hits > (to - from) * (vertical ? 0.73 : 0.45)) {
        if (a - prev > 5) out.push(a);
        prev = a;
      }
    }
    return out;
  }
  const ys = marks(false, 0, w);
  if (ys.length < 3 || ys.length > 65) return data.text;
  const xs = marks(true, ys[0], ys.at(-1)!);
  if (xs.length < 3 || xs.length > 17) return data.text;
  const rows = ys.slice(1).map(() => xs.slice(1).map(() => ""));
  const before: string[] = [],
    after: string[] = [];
  const lines =
    data.blocks?.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)) || [];
  if (!lines.length && data.text.trim()) return data.text;
  for (const line of lines) {
    const words: string[] = [];
    for (const word of line.words) {
      const { x0, x1, y0, y1 } = word.bbox,
        x = (x0 + x1) / 2,
        y = (y0 + y1) / 2;
      if (y < ys[0] || y > ys.at(-1)!) {
        words.push(word.text);
        continue;
      }
      const j = ys.findIndex((a) => a > y) - 1,
        k = xs.findIndex((a) => a > x) - 1;
      if (j >= 0 && k >= 0) rows[j][k] += " " + word.text.replace(/\|/g, "");
    }
    if (words.length)
      (line.bbox.y0 < ys[0] ? before : after).push(words.join(" "));
  }
  return [
    ...before,
    ...rows.map((row) => "|" + row.map((v) => v.trim()).join("|") + "|"),
    ...after,
  ].join("\n");
}
