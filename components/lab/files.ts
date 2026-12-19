"use client";
/** Keeps raw footage on this device (IndexedDB), so a reload doesn't lose clips and nothing big is uploaded to Mithu's servers. */
const DB = "mithu-lab";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

export const putFile = (id: string, file: Blob) => tx("readwrite", (s) => s.put(file, id)).catch(() => undefined);
export const getFile = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined);
export const removeFile = (id: string) => tx("readwrite", (s) => s.delete(id)).catch(() => undefined);
