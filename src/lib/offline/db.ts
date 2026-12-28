import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "semester-wallet-offline";
const DB_VERSION = 1;

export type StoreName =
  | "profile"
  | "preferences"
  | "subjects"
  | "resources"
  | "requests"
  | "attendance"
  | "grades"
  | "labs"
  | "calendar"
  | "privateDocs"
  | "folders"
  | "projects"
  | "notifications"
  | "aiConversations"
  | "blobs"
  | "syncQueue"
  | "meta";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> | null {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const stores: StoreName[] = [
          "profile",
          "preferences",
          "subjects",
          "resources",
          "requests",
          "attendance",
          "grades",
          "labs",
          "calendar",
          "privateDocs",
          "folders",
          "projects",
          "notifications",
          "aiConversations",
          "blobs",
          "syncQueue",
          "meta",
        ];
        for (const s of stores) {
          if (!db.objectStoreNames.contains(s)) {
            db.createObjectStore(s, { keyPath: "id" });
          }
        }
      },
    });
  }
  return dbPromise;
}

export async function idbGetAll<T extends { id: string }>(store: StoreName): Promise<T[]> {
  const dbp = getDB();
  if (!dbp) return [];
  const db = await dbp;
  return (await db.getAll(store)) as T[];
}

export async function idbGet<T>(store: StoreName, id: string): Promise<T | undefined> {
  const dbp = getDB();
  if (!dbp) return undefined;
  const db = await dbp;
  return (await db.get(store, id)) as T | undefined;
}

export async function idbPut<T extends { id: string }>(store: StoreName, item: T): Promise<void> {
  const dbp = getDB();
  if (!dbp) return;
  const db = await dbp;
  await db.put(store, item);
}

export async function idbDelete(store: StoreName, id: string): Promise<void> {
  const dbp = getDB();
  if (!dbp) return;
  const db = await dbp;
  await db.delete(store, id);
}

export async function idbClearStore(store: StoreName): Promise<void> {
  const dbp = getDB();
  if (!dbp) return;
  const db = await dbp;
  await db.clear(store);
}

export async function saveFileBlob(id: string, file: Blob, name: string, type: string): Promise<void> {
  await idbPut("blobs", { id, blob: file, name, type, size: file.size, savedAt: new Date().toISOString() });
}

export async function getFileBlob(
  id: string
): Promise<{ id: string; blob: Blob; name: string; type: string; size: number } | undefined> {
  return idbGet("blobs", id);
}

export async function queueOfflineSync(action: {
  id: string;
  entity: string;
  operation: "upsert" | "delete";
  payload: unknown;
}): Promise<void> {
  await idbPut("syncQueue", { ...action, createdAt: new Date().toISOString() });
}

export async function clearPrivateOfflineData(): Promise<void> {
  const privateStores: StoreName[] = [
    "profile",
    "privateDocs",
    "folders",
    "aiConversations",
    "attendance",
    "grades",
    "notifications",
    "syncQueue",
  ];
  for (const s of privateStores) {
    await idbClearStore(s);
  }
  if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: "CLEAR_USER_CACHE" });
  }
}

export async function getOfflineStorageSummary(): Promise<{
  itemCounts: Record<string, number>;
  estimatedUsageBytes: number;
  quotaBytes: number;
}> {
  const stores: StoreName[] = [
    "resources",
    "privateDocs",
    "labs",
    "attendance",
    "grades",
    "calendar",
    "aiConversations",
    "blobs",
    "syncQueue",
  ];
  const itemCounts: Record<string, number> = {};
  for (const s of stores) {
    const items = await idbGetAll(s);
    itemCounts[s] = items.length;
  }
  let estimatedUsageBytes = 0;
  let quotaBytes = 0;
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    const est = await navigator.storage.estimate();
    estimatedUsageBytes = est.usage ?? 0;
    quotaBytes = est.quota ?? 0;
  }
  return { itemCounts, estimatedUsageBytes, quotaBytes };
}
