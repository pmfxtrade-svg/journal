const DB_NAME = 'ZellaJournalLocalImages';
const STORE_NAME = 'chart_images';
const DB_VERSION = 1;

function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

/**
 * Saves a base64 image string to IndexedDB with a specific key.
 */
export async function saveLocalImage(key: string, base64Data: string): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(base64Data, key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB save failed:", err);
  }
}

/**
 * Retrieves a base64 image string from IndexedDB for a given key.
 */
export async function getLocalImage(key: string): Promise<string | null> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB retrieve failed:", err);
    return null;
  }
}

/**
 * Deletes a stored image string from IndexedDB.
 */
export async function deleteLocalImage(key: string): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB delete failed:", err);
  }
}

/**
 * Retrieves all stored key-value pairs from IndexedDB for backup purposes.
 */
export async function getAllLocalImages(): Promise<Record<string, string>> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.openCursor();
      const result: Record<string, string> = {};

      request.onsuccess = (event: any) => {
        const cursor = event.target.result;
        if (cursor) {
          result[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          resolve(result);
        }
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB getAllLocalImages failed:", err);
    return {};
  }
}

/**
 * Clears all data in the object store.
 */
export async function clearLocalImages(): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB clear failed:", err);
  }
}

/**
 * Save trades to IndexedDB
 */
export async function saveLocalTrades(trades: any[]): Promise<void> {
  await saveLocalImage('__journal_trades', JSON.stringify(trades));
}

/**
 * Retrieve trades from IndexedDB
 */
export async function getLocalTrades(): Promise<any[] | null> {
  const data = await getLocalImage('__journal_trades');
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

/**
 * Save trading accounts to IndexedDB
 */
export async function saveLocalAccounts(accounts: any[]): Promise<void> {
  await saveLocalImage('__journal_accounts', JSON.stringify(accounts));
}

/**
 * Retrieve trading accounts from IndexedDB
 */
export async function getLocalAccounts(): Promise<any[] | null> {
  const data = await getLocalImage('__journal_accounts');
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

export interface BackupSnapshot {
  id: string;
  timestamp: string;
  tradeCount: number;
  trades: any[];
  accounts: any[];
}

/**
 * Saves an automated backup snapshot, keeping only the 10 most recent ones.
 */
export async function saveAutoBackupSnapshot(trades: any[], accounts: any[]): Promise<void> {
  try {
    const existingData = await getLocalImage('__auto_backups_list');
    let snapshots: BackupSnapshot[] = [];
    if (existingData) {
      snapshots = JSON.parse(existingData);
    }
    
    const newSnapshot: BackupSnapshot = {
      id: `snap-${Date.now()}`,
      timestamp: new Date().toISOString(),
      tradeCount: trades.length,
      trades,
      accounts
    };

    // Prepend new snapshot and limit to 10 items
    snapshots = [newSnapshot, ...snapshots].slice(0, 10);
    await saveLocalImage('__auto_backups_list', JSON.stringify(snapshots));
  } catch (err) {
    console.error("Failed to save local auto-backup snapshot:", err);
  }
}

/**
 * Retrieves all stored automated backup snapshots.
 */
export async function getAutoBackupSnapshots(): Promise<BackupSnapshot[]> {
  try {
    const existingData = await getLocalImage('__auto_backups_list');
    if (existingData) {
      return JSON.parse(existingData);
    }
  } catch (err) {
    console.error("Failed to retrieve local auto-backup snapshots:", err);
  }
  return [];
}

/**
 * Deletes a specific automated backup snapshot.
 */
export async function deleteAutoBackupSnapshot(snapshotId: string): Promise<void> {
  try {
    const existingData = await getLocalImage('__auto_backups_list');
    if (existingData) {
      let snapshots: BackupSnapshot[] = JSON.parse(existingData);
      snapshots = snapshots.filter(s => s.id !== snapshotId);
      await saveLocalImage('__auto_backups_list', JSON.stringify(snapshots));
    }
  } catch (err) {
    console.error("Failed to delete local auto-backup snapshot:", err);
  }
}

/**
 * Saves a directory handle for local video matching in browser's IndexedDB.
 */
export async function saveVideoDirectoryHandle(handle: any): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(handle, '__videos_directory_handle');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("Failed to save directory handle in IndexedDB:", err);
  }
}

/**
 * Retrieves the stored directory handle for local videos from IndexedDB.
 */
export async function getVideoDirectoryHandle(): Promise<any | null> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get('__videos_directory_handle');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("Failed to get directory handle from IndexedDB:", err);
    return null;
  }
}


