type Viewport = { width: number; height: number };
type PdfPage = {
  getTextContent(): Promise<{ items: { str?: string; hasEOL?: boolean }[] }>;
  getViewport(options: { scale: number }): Viewport;
  render(options: { canvas: HTMLCanvasElement; viewport: Viewport }): {
    promise: Promise<void>;
  };
  cleanup(): void;
};
type PdfDocument = {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
  destroy(): Promise<void>;
};
type Reader = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: object): { promise: Promise<PdfDocument> };
};
let reader: Promise<Reader> | undefined;
async function recognise(canvas: HTMLCanvasElement) {
  const png = await new Promise<Blob>((ok, fail) =>
    canvas.toBlob(
      (blob) => (blob ? ok(blob) : fail(Error("Cannot render page"))),
      "image/png",
    ),
  );
  const res = await fetch("/api/tender-ai/read-scan", {
    method: "POST",
    body: png,
  });
  if (!res.ok) throw Error("Local OCR unavailable");
  const result = await res.json();
  return String(result.text || "").trim();
}
export async function imageText(file: File) {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 3100 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(image.width * scale));
    canvas.height = Math.max(1, Math.ceil(image.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await recognise(canvas);
  } finally {
    image.close();
  }
}
export async function openDrawingPdf(file: File) {
  const base = "/vendor/pdfjs/";
  reader ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ base + "pdf.js")
    .then((module) => {
      module.GlobalWorkerOptions.workerSrc = base + "pdf.worker.js";
      return module as Reader;
    })
    .catch((error) => {
      reader = undefined;
      throw error;
    });
  const lib = await reader;
  return lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
}
export async function pdfText(
  file: File,
  progress: (n: number, total: number) => void,
) {
  const doc = await openDrawingPdf(file);
  const pages: string[] = [],
    gaps: number[] = [];
  let ocrPages = 0;
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      progress(i, doc.numPages);
      let text = "",
        page: PdfPage | undefined;
      try {
        page = await doc.getPage(i);
        const content = await page.getTextContent();
        text = content.items
          .map((item) => (item.str ?? "") + (item.hasEOL ? "\n" : " "))
          .join("")
          .trim();
        if (text.replace(/\s/g, "").length < 35) {
          const natural = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(3, 3100 / Math.max(natural.width, natural.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          const ocr = await recognise(canvas);
          if (ocr) {
            text = text && !ocr.includes(text) ? text + "\n" + ocr : ocr;
            ocrPages++;
          }
        }
        if (!text) gaps.push(i);
      } catch {
        gaps.push(i);
      } finally {
        page?.cleanup();
      }
      pages.push(text);
    }
    return { text: pages.join("\n\f\n"), pages: doc.numPages, gaps, ocrPages };
  } finally {
    await doc.destroy();
  }
}
