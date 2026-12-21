import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Part } from "./paper";
export async function pdfFile(pages: Part[][]) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(
    await (await fetch("/LiberationSans-Regular.ttf")).arrayBuffer(),
  );
  const form = doc.getForm();
  let n = 0;
  for (const parts of pages) {
    let page = doc.addPage([595, 842]),
      y = 806;
    for (const part of parts) {
      for (const row of typeof part === "string" ? [[part]] : part) {
        const width = 523 / row.length;
        const lines = row.map((t) => {
          let line = "",
            count = 1;
          for (const ch of t) {
            if (
              ch === "\n" ||
              font.widthOfTextAtSize(line + ch, 11) > width - 12
            ) {
              line = "";
              count++;
            }
            line += ch;
          }
          return count;
        });
        const height = Math.max(
          typeof part === "string" ? 19 : 26,
          Math.max(...lines) * 15 + 7,
        );
        if (height > 765)
          throw Error("Împarte paragraful în mai multe rânduri.");
        if (y - height < 36) {
          page = doc.addPage([595, 842]);
          y = 806;
        }
        y -= height;
        row.forEach((text, i) => {
          const f = form.createTextField("camp" + ++n);
          f.enableMultiline();
          f.setText(text);
          f.addToPage(page, {
            x: 36 + i * width,
            y,
            width: width - 1,
            height: height - 1,
            font,
            borderWidth: typeof part === "string" ? 0 : 0.7,
            borderColor: rgb(0.1, 0.1, 0.1),
          });
          f.setFontSize(11);
        });
      }
    }
  }
  form.updateFieldAppearances(font);
  return new Blob(
    [new Uint8Array(await doc.save({ updateFieldAppearances: false }))],
    { type: "application/pdf" },
  );
}
