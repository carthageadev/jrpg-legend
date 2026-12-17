/**
 * Tiny IndexedDB store for emulator save states (the raw snapshots returned by
 * EmulatorJS' gameManager.getState()). Slot metadata stays in localStorage via
 * App.tsx; the state bytes live here so three slots per game survive reloads
 * without blowing the ~5 MB localStorage quota.
 */
const DB_NAME = 'jrpg-legends-save-states';
const STORE_NAME = 'states';
const DB_VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open save-state database'));
  });
}

function keyFor(gameId: string, slot: number): string {
  return `${gameId}:${slot}`;
}

function runTransaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        let result!: T;
        const tx = db.transaction(STORE_NAME, mode);
        const request = action(tx.objectStore(STORE_NAME));
        request.onsuccess = () => {
          result = request.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        const fail = () => {
          db.close();
          reject(tx.error ?? new Error('Save-state transaction failed'));
        };
        tx.onerror = fail;
        tx.onabort = fail;
      }),
  );
}

export async function putSaveState(gameId: string, slot: number, state: Uint8Array): Promise<void> {
  // Copy into a fresh buffer so structured clone never sees a SharedArrayBuffer view.
  const copy = new Uint8Array(state);
  await runTransaction('readwrite', (store) => store.put(copy, keyFor(gameId, slot)));
}

export async function getSaveState(gameId: string, slot: number): Promise<Uint8Array | null> {
  const value = await runTransaction<unknown>('readonly', (store) => store.get(keyFor(gameId, slot)));
  return value instanceof Uint8Array ? value : null;
}

export async function deleteSaveState(gameId: string, slot: number): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(keyFor(gameId, slot)));
}
