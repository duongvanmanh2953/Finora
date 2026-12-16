const DB_NAME = 'finora-device-receipts';
const STORE_NAME = 'receipts';
const PREFIX = 'finora-local-receipt:';

function openReceiptDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveReceiptLocally(dataUrl: string, id: string): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const db = await openReceiptDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
  return `${PREFIX}${id}`;
}

export async function loadReceiptLocally(reference: string): Promise<string> {
  if (!reference.startsWith(PREFIX)) return reference;
  const id = reference.slice(PREFIX.length);
  const db = await openReceiptDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob ? URL.createObjectURL(blob) : '';
}

export const isLocalReceiptReference = (value?: string) => Boolean(value?.startsWith(PREFIX));
