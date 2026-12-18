export async function pageImage(file: File) {
  if (file.size > 12_000_000)
    throw Error("Fișier prea mare. Limita este 12 MB.");
  const canvas = document.createElement("canvas");
  if (file.type === "application/pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    try {
      const doc = await task.promise;
      const no =
        doc.numPages === 1
          ? 1
          : Number(
              prompt("Alege pagina de importat (1–" + doc.numPages + ")", "1"),
            );
      if (!Number.isInteger(no) || no < 1 || no > doc.numPages)
        throw Error("Pagină invalidă");
      const page = await doc.getPage(no);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: 2100 / Math.max(width, height),
      });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
    } finally {
      await task.destroy();
    }
  } else {
    if (!["image/png", "image/jpeg"].includes(file.type))
      throw Error("Alege un PDF, JPG sau PNG");
    const image = await createImageBitmap(file);
    const ratio = Math.min(1, 2100 / Math.max(image.width, image.height));
    canvas.width = image.width * ratio;
    canvas.height = image.height * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
  }
  return canvas.toDataURL("image/jpeg", 0.88);
}
