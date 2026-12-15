// Word 97–2003 stores the current document in a piece table spanning two CFB streams.
export async function legacyWordText(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = (n: number) => view.getUint16(n, true);
  const u32 = (n: number) => view.getUint32(n, true);
  if (u32(0) !== 0xe011cfd0 || u32(4) !== 0xe11ab1a1)
    throw Error("Unsupported Word container");
  const sectorSize = 2 ** u16(30),
    miniSize = 2 ** u16(32);
  if (![512, 4096].includes(sectorSize) || miniSize !== 64)
    throw Error("Invalid Word file");
  const count = Math.floor(bytes.length / sectorSize) - 1;
  const sector = (id: number) => {
    if (id >= count) throw Error("Invalid document sector");
    return bytes.subarray((id + 1) * sectorSize, (id + 2) * sectorSize);
  };
  const words = (data: Uint8Array) => {
    const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
    return Array.from({ length: Math.floor(data.length / 4) }, (_, i) =>
      v.getUint32(4 * i, true),
    );
  };
  const fatIds = words(bytes.subarray(76, 512));
  let dif = u32(68);
  for (let i = 0; i < Math.min(count, u32(72)); i++) {
    const ids = words(sector(dif));
    dif = ids.pop()!;
    fatIds.push(...ids);
  }
  const fat: number[] = [];
  for (const id of fatIds.filter((n) => n < count).slice(0, u32(44)))
    fat.push(...words(sector(id)));
  const chain = (
    start: number,
    table: number[],
    read: (id: number) => Uint8Array,
  ) => {
    const chunks: Uint8Array[] = [],
      seen = new Set<number>();
    for (let id = start; id !== 0xfffffffe; id = table[id]) {
      if (id >= table.length || seen.has(id))
        throw Error("Invalid Word stream");
      seen.add(id);
      chunks.push(read(id));
    }
    const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  };
  const dir = chain(u32(48), fat, sector);
  const entries = new Map<string, { start: number; size: number }>();
  for (let n = 0; n + 128 <= dir.length; n += 128) {
    const d = new DataView(dir.buffer, dir.byteOffset + n, 128),
      len = d.getUint16(64, true);
    if (len < 2 || len > 64) continue;
    const name = new TextDecoder("utf-16le").decode(
      dir.subarray(n, n + len - 2),
    );
    entries.set(name, {
      start: d.getUint32(116, true),
      size: d.getUint32(120, true),
    });
  }
  const root = entries.get("Root Entry");
  const miniFat = u32(64) ? words(chain(u32(60), fat, sector)) : [];
  const mini = root?.size ? chain(root.start, fat, sector) : new Uint8Array();
  function stream(name: string) {
    const e = entries.get(name);
    if (!e?.size) throw Error("Missing Word stream");
    return (
      e.size >= u32(56)
        ? chain(e.start, fat, sector)
        : chain(e.start, miniFat, (id) =>
            mini.subarray(id * miniSize, (id + 1) * miniSize),
          )
    ).subarray(0, e.size);
  }
  const word = stream("WordDocument"),
    fib = new DataView(word.buffer, word.byteOffset, word.byteLength);
  const flags = fib.getUint16(10, true);
  if (flags & 0x8100 || fib.getUint16(2, true) < 0xc1)
    throw Error("Encrypted or unsupported Word version");
  const table = stream(flags & 0x200 ? "1Table" : "0Table");
  let off = 32;
  off += 2 + 2 * fib.getUint16(off, true);
  off += 2 + 4 * fib.getUint16(off, true);
  if (fib.getUint16(off, true) <= 33) throw Error("Missing Word piece table");
  const pair = off + 2 + 33 * 8;
  let pos = fib.getUint32(pair, true);
  const end = pos + fib.getUint32(pair + 4, true);
  const tv = new DataView(table.buffer, table.byteOffset, table.byteLength);
  while (pos < end && table[pos] === 1) pos += 3 + tv.getUint16(pos + 1, true);
  if (table[pos] !== 2) throw Error("Invalid Word piece table");
  const parts = (tv.getUint32(pos + 1, true) - 4) / 12,
    base = pos + 5;
  if (
    !Number.isInteger(parts) ||
    parts < 0 ||
    base + parts * 12 + 4 > end ||
    end > table.length
  )
    throw Error("Invalid Word text bounds");
  const result: string[] = [];
  for (let i = 0; i < parts; i++) {
    const chars =
      tv.getUint32(base + (i + 1) * 4, true) - tv.getUint32(base + i * 4, true);
    const fc = tv.getUint32(base + (parts + 1) * 4 + i * 8 + 2, true);
    const single = Boolean(fc & 0x40000000);
    const start = (fc & 0x3fffffff) / (single ? 2 : 1),
      size = chars * (single ? 1 : 2);
    if (chars < 0 || start + size > word.length)
      throw Error("Invalid Word text range");
    result.push(
      new TextDecoder(single ? "windows-1252" : "utf-16le").decode(
        word.subarray(start, start + size),
      ),
    );
  }
  return result
    .join("")
    .replace(/[\r\v\x07]/g, "\n")
    .replace(/[\x00-\x08\x0e-\x1f]/g, "");
}
