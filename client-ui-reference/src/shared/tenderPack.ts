export function documentPath(file: File) {
  return file.webkitRelativePath || file.name;
}

type DropEntry = FileSystemEntry;
async function walk(entry: DropEntry): Promise<File[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, fail) =>
      (entry as FileSystemFileEntry).file(ok, fail),
    );
    return [
      new File([file], entry.fullPath.replace(/^\//, ""), {
        type: file.type,
        lastModified: file.lastModified,
      }),
    ];
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const files: File[] = [];
  for (;;) {
    const batch = await new Promise<DropEntry[]>((ok, fail) =>
      reader.readEntries(ok, fail),
    );
    if (!batch.length) return files;
    for (const child of batch) files.push(...(await walk(child)));
  }
}

export function droppedFiles(transfer: DataTransfer): Promise<File[]> {
  const items = Array.from(transfer.items).filter(
    (item) => item.kind === "file",
  );
  if (!items.length) return Promise.resolve(Array.from(transfer.files));
  // Capture the entries before the browser releases the drop event.
  const jobs = items.map((item) => {
    const entry = item.webkitGetAsEntry?.();
    const file = item.getAsFile();
    return entry ? walk(entry) : Promise.resolve(file ? [file] : []);
  });
  return Promise.all(jobs).then((groups) => groups.flat());
}

const maxFiles = 1200;
const maxGiB = 2;
const maxBytes = maxGiB * 1024 ** 3;
function checkPackSize(count: number, bytes: number) {
  if (count > maxFiles) throw Error("Choose up to 1,200 documents per tender.");
  if (bytes > maxBytes)
    throw Error(`Choose up to ${maxGiB} GiB of unpacked documents per tender.`);
}
export function checkTenderFiles(files: File[]) {
  checkPackSize(
    files.length,
    files.reduce((sum, file) => sum + file.size, 0),
  );
}
export async function unpackTender(inputs: File[]): Promise<File[]> {
  const files: File[] = [];
  let total = 0;
  function reserve(size: number) {
    total += size;
    checkPackSize(files.length + 1, total);
  }
  for (const input of inputs) {
    if (!input.size) continue;
    if (!/\.zip$/i.test(input.name)) {
      reserve(input.size);
      files.push(input);
      continue;
    }
    if (input.size > maxBytes)
      throw Error(`Choose a ZIP of up to ${maxGiB} GiB.`);
    const tail = await input.slice(-65557).arrayBuffer();
    const footer = new DataView(tail);
    let eocd = tail.byteLength - 22;
    while (eocd >= 0 && footer.getUint32(eocd, true) !== 0x06054b50) eocd--;
    if (eocd < 0) throw Error("Could not read the ZIP directory.");
    const count = footer.getUint16(eocd + 10, true);
    const start = footer.getUint32(eocd + 16, true);
    const directorySize = footer.getUint32(eocd + 12, true);
    if (directorySize > 8 * 1024 * 1024 || start + directorySize > input.size)
      throw Error("Unsupported ZIP directory.");
    const bytes = new Uint8Array(
      await input.slice(start, start + directorySize).arrayBuffer(),
    );
    const dir = new DataView(bytes.buffer);
    let pos = 0;
    for (let i = 0; i < count; i++) {
      if (pos + 46 > bytes.length || dir.getUint32(pos, true) !== 0x02014b50)
        throw Error("Invalid ZIP entry.");
      const flags = dir.getUint16(pos + 8, true),
        method = dir.getUint16(pos + 10, true);
      const packed = dir.getUint32(pos + 20, true),
        size = dir.getUint32(pos + 24, true);
      const nameSize = dir.getUint16(pos + 28, true),
        offset = dir.getUint32(pos + 42, true);
      const path = new TextDecoder()
        .decode(bytes.subarray(pos + 46, pos + 46 + nameSize))
        .replaceAll("\\", "/");
      pos +=
        46 +
        nameSize +
        dir.getUint16(pos + 30, true) +
        dir.getUint16(pos + 32, true);
      if (
        !size ||
        path.endsWith("/") ||
        path
          .split("/")
          .some((part) => part.startsWith(".") || part === "__MACOSX")
      )
        continue;
      if (flags & 1 || ![0, 8].includes(method))
        throw Error(
          "Please unzip encrypted or unsupported archives and choose the folder.",
        );
      reserve(size);
      const hdr = new DataView(
        await input.slice(offset, offset + 30).arrayBuffer(),
      );
      if (hdr.byteLength < 30 || hdr.getUint32(0, true) !== 0x04034b50)
        throw Error("Incomplete ZIP entry.");
      const from =
        offset + 30 + hdr.getUint16(26, true) + hdr.getUint16(28, true);
      if (from + packed > input.size) throw Error("Incomplete ZIP entry.");
      const blob = input.slice(from, from + packed);
      let content = blob;
      if (method === 8) {
        let actual = 0;
        const limited = blob
          .stream()
          .pipeThrough(new DecompressionStream("deflate-raw"))
          .pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
              transform(chunk, controller) {
                actual += chunk.byteLength;
                if (actual > size) throw Error("Invalid expanded file size.");
                controller.enqueue(chunk);
              },
            }),
          );
        content = await new Response(limited).blob();
      }
      if (content.size !== size) throw Error("Incomplete file in ZIP.");
      files.push(
        new File([content], path, { lastModified: input.lastModified }),
      );
    }
  }
  if (!files.length)
    throw Error(
      "No documents found. Choose a ZIP, a folder containing files, or individual documents.",
    );
  return files;
}
