import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import { checkKycFile } from "../src/lib/kycFile.ts";

const pdf = data => new File([data], "document.pdf", { type: "application/pdf" });

test("rejects oversized and empty files before parsing", async () => {
  await assert.rejects(checkKycFile(pdf("")), /non-empty/);
  await assert.rejects(checkKycFile(pdf(new Uint8Array(5 * 1024 * 1024 + 1))), /5 MB/);
});

test("rejects mismatched file extensions and file signatures", async () => {
  await assert.rejects(checkKycFile(new File(["test"], "id.png", { type: "application/pdf" })), /extension/);
  for (const [ext, mime] of [["jpg","image/jpeg"], ["png","image/png"], ["webp","image/webp"], ["pdf","application/pdf"]]) {
    await assert.rejects(checkKycFile(new File(["test"], "id." + ext, { type: mime })), /format/);
  }
});

test("distinguishes a plain PDF from an empty page and a PDF with an open action", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  await assert.rejects(checkKycFile(pdf(await doc.save())), /content/);
  page.drawText("Synthetic document sample");
  await checkKycFile(pdf(await doc.save()));
  doc.catalog.set(PDFName.of("OpenAction"), doc.context.obj({ S: "JavaScript" }));
  await assert.rejects(checkKycFile(pdf(await doc.save())), /static PDF/);
});
