import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/ron/4.0.0_best_int/ron.traineddata.gz",
]) {
  copyFileSync("node_modules/" + path, "public/ocr/" + path.split("/").pop());
}
