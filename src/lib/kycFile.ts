const formats: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf",
};

export async function checkKycFile(file: File) {
  const ext = /\.([a-z]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  const mime = formats[ext];
  if (!mime || (file.type && file.type !== mime)) throw new Error("Choose a PDF, JPEG, PNG or WebP with the correct extension.");
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error("Choose a non-empty file up to 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...values: number[]) => values.every((v, i) => bytes[i] === v);
  const invalid = new Error("This file is incomplete or does not match its format. Export a fresh copy.");
  if (mime === "application/pdf") {
    if (!starts(37,80,68,70,45) || !/%%EOF\s*$/.test(new TextDecoder().decode(bytes.slice(-1024)))) throw invalid;
    const { PDFDocument, PDFName, PDFDict } = await import("pdf-lib");
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true })
      .catch(() => { throw new Error("Use a readable, password-free PDF."); });
    if (!pdf.getPageCount() || pdf.getPages().some(page => !page.node.Contents())) {
      throw new Error("Upload a PDF with document content on every page.");
    }
    const blocked = ["OpenAction", "AA", "JavaScript", "JS", "Launch", "EmbeddedFiles", "RichMedia"];
    for (const [, object] of pdf.context.enumerateIndirectObjects()) {
      if (object instanceof PDFDict && blocked.some(key => object.has(PDFName.of(key)))) {
        throw new Error("Use a static PDF without scripts, actions or embedded files.");
      }
    }
    return;
  }
  if (mime === "image/jpeg" && (!starts(255,216,255) || bytes.at(-2) !== 255 || bytes.at(-1) !== 217)) throw invalid;
  if (mime === "image/png" && !starts(137,80,78,71,13,10,26,10)) throw invalid;
  if (mime === "image/webp" && (!starts(82,73,70,70) || new TextDecoder().decode(bytes.slice(8,12)) !== "WEBP")) throw invalid;
  const image = await createImageBitmap(file).catch(() => { throw invalid; });
  try {
    if (Math.min(image.width, image.height) < 300 || Math.max(image.width, image.height) < 500) {
      throw new Error("Upload a clearer image at least 500 × 300 pixels in either orientation.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not check this image. Try a PDF.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 96, 96);
    ctx.drawImage(image, 0, 0, 96, 96);
    const pixels = ctx.getImageData(0, 0, 96, 96).data;
    let min = 255, max = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const brightness = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      min = Math.min(min, brightness);
      max = Math.max(max, brightness);
    }
    if (max - min < 12) throw new Error("This image looks blank. Choose a clear photo of your document.");
  } finally {
    image.close();
  }
}
