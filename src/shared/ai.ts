export async function aiAvailable() {
  try {
    const r = await fetch("/api/tender-ai/status");
    return r.ok && (await r.json()).enabled === true;
  } catch {
    return false;
  }
}
export type SourceFile = { name: string; data: string };
export async function sourceFiles(files: File[]): Promise<SourceFile[]> {
  const supported = files.filter((f) =>
    /\.(pdf|png|jpg|jpeg|webp|docx|xlsx|csv|txt|md)$/i.test(f.name),
  );
  if (supported.reduce((sum, f) => sum + f.size, 0) > 24 * 1024 * 1024)
    throw Error("Choose up to 24 MB of source documents per AI request.");
  return Promise.all(
    supported.map(
      (file) =>
        new Promise<SourceFile>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve({ name: file.name, data: reader.result as string });
          reader.onerror = () => reject(Error("Could not read " + file.name));
          reader.readAsDataURL(file);
        }),
    ),
  );
}
export async function askAI<T>(
  action:
    | "intake"
    | "assistant"
    | "supplier"
    | "takeoff"
    | "drawing-chat"
    | "schedule-check"
    | "enquiry-contact"
    | "enquiry-quote",
  prompt: string,
  files: SourceFile[] = [],
): Promise<T> {
  const response = await fetch("/api/tender-ai/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, files }),
  });
  const result = await response
    .json()
    .catch(() => ({ error: "AI processing is unavailable." }));
  if (!response.ok) throw Error(result.error || "AI processing failed.");
  return result;
}
