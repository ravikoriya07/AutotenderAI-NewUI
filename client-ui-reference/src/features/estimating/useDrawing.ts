import { useEffect, useState } from "react";
import { openDrawingPdf } from "../../shared/pdfText";

export function useDrawing(
  file: File | undefined,
  page: number,
  sample: boolean,
) {
  const [document, setDocument] =
    useState<Awaited<ReturnType<typeof openDrawingPdf>>>();
  const [canvas, setCanvas] = useState<HTMLCanvasElement>();
  const [attempt, retry] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      loaded: Awaited<ReturnType<typeof openDrawingPdf>> | undefined;
    setDocument(undefined);
    setError("");
    if (file && /\.pdf$/i.test(file.name))
      void openDrawingPdf(file)
        .then((doc) => {
          loaded = doc;
          if (active) setDocument(doc);
          else void doc.destroy();
        })
        .catch((err: unknown) => {
          if (!active) return;
          const name = err instanceof Error ? err.name : "";
          setError(
            name === "PasswordException"
              ? "This PDF requires a password. Add an unlocked copy to measure it."
              : name === "InvalidPDFException"
                ? "This file is not a readable PDF. Add another copy of the drawing."
                : "Could not load this PDF. Retry or add the drawing again.",
          );
        });
    return () => {
      active = false;
      if (loaded) void loaded.destroy();
    };
  }, [file, attempt]);
  useEffect(() => {
    let active = true;
    setCanvas(undefined);
    const next = window.document.createElement("canvas");
    async function load() {
      if (document) {
        const pdfPage = await document.getPage(page);
        try {
          const natural = pdfPage.getViewport({ scale: 1 });
          const viewport = pdfPage.getViewport({
            scale: Math.min(5, 2800 / Math.max(natural.width, natural.height)),
          });
          next.width = Math.ceil(viewport.width);
          next.height = Math.ceil(viewport.height);
          await pdfPage.render({ canvas: next, viewport }).promise;
        } finally {
          pdfPage.cleanup();
        }
      } else if (sample || (file && !/\.pdf$/i.test(file.name))) {
        const image = new Image();
        const url = sample
          ? import.meta.env.BASE_URL + "media/northbridge-plan.svg"
          : URL.createObjectURL(file!);
        try {
          image.src = url;
          await image.decode();
          const factor = Math.min(
            1,
            2800 / Math.max(image.naturalWidth, image.naturalHeight),
          );
          next.width = Math.max(1, Math.round(image.naturalWidth * factor));
          next.height = Math.max(1, Math.round(image.naturalHeight * factor));
          const ctx = next.getContext("2d")!;
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, next.width, next.height);
          ctx.drawImage(image, 0, 0, next.width, next.height);
        } finally {
          if (!sample) URL.revokeObjectURL(url);
        }
      } else return;
      if (active) {
        setCanvas(next);
        setError("");
      }
    }
    void load().catch(() => {
      if (active) setError("This sheet could not be rendered.");
    });
    return () => {
      active = false;
    };
  }, [document, file, page, sample, attempt]);
  async function sheetText() {
    if (!document) return "";
    const pdfPage = await document.getPage(page);
    const content = await pdfPage.getTextContent();
    return content.items
      .map((item) => (item.str ?? "") + (item.hasEOL ? "\n" : " "))
      .join("")
      .slice(0, 18000);
  }
  return {
    canvas,
    pageCount: document?.numPages ?? 1,
    error,
    sheetText,
    retry: () => retry((n) => n + 1),
  };
}
