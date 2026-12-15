// Keep source binaries out of the small localStorage budget. Permission to open
// documents is checked by each caller before reading the project store.
function openSources(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("autotender-source-files", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function storeSources(
  id: string,
  files: File[],
  texts?: Record<string, string>,
) {
  const db = await openSources();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put(files, id);
      if (texts) tx.objectStore("files").put(texts, "text:" + id);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(Error("Could not save source files."));
    });
  } finally {
    db.close();
  }
}
export async function getSources(id: string): Promise<File[]> {
  const db = await openSources();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const req = db.transaction("files").objectStore("files").get(id);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function getSourceText(
  id: string,
): Promise<Record<string, string>> {
  const db = await openSources();
  try {
    return await new Promise((resolve, reject) => {
      const req = db
        .transaction("files")
        .objectStore("files")
        .get("text:" + id);
      req.onsuccess = () => resolve(req.result ?? {});
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function addDrawingSource(id: string, file: File) {
  const db = await openSources();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      const req = store.get(id);
      let files: File[] = [];
      req.onsuccess = () => {
        files = req.result || [];
        if (
          !files.some(
            (f) =>
              f.name === file.name &&
              f.size === file.size &&
              f.lastModified === file.lastModified,
          )
        ) {
          files = [...files, file];
          store.put(files, id);
        }
      };
      tx.oncomplete = () => resolve(files);
      tx.onabort = tx.onerror = () =>
        reject(Error("Could not store the drawing on this device."));
    });
  } finally {
    db.close();
  }
}
