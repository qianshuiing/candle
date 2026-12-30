const IDB_NAME = 'nocturne_atelier_idb';
const IDB_VERSION = 1;
const STORE_NAME = 'kv';
const DB_KEY = 'nocturne_db_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function idbGetDatabase<T>(): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(DB_KEY);
      req.onsuccess = () => {
        resolve(req.result !== undefined ? (req.result as T) : null);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function idbSetDatabase<T>(value: T): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, DB_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

const PLUGIN_SCRIPT_PREFIX = 'nocturne_phone_script:';

export async function idbGetPluginScript(key: string): Promise<string | null> {
  if (!key) return null;
  try {
    const db = await openDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`${PLUGIN_SCRIPT_PREFIX}${key}`);
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB script read failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function idbSetPluginScript(key: string, code: string): Promise<boolean> {
  if (!key) return false;
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(code, `${PLUGIN_SCRIPT_PREFIX}${key}`);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB script write failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

export async function idbDeletePluginScript(key: string): Promise<boolean> {
  if (!key) return false;
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(`${PLUGIN_SCRIPT_PREFIX}${key}`);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB script delete failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

const PLUGIN_VARS_PREFIX = 'nocturne_phone_vars:';

export async function idbGetPluginVars<T = Record<string, unknown>>(
  key: string
): Promise<T | null> {
  if (!key) return null;
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`${PLUGIN_VARS_PREFIX}${key}`);
      req.onsuccess = () => {
        resolve(req.result && typeof req.result === 'object' ? (req.result as T) : null);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB plugin vars read failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function idbSetPluginVars<T>(key: string, vars: T): Promise<boolean> {
  if (!key) return false;
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(vars, `${PLUGIN_VARS_PREFIX}${key}`);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB plugin vars write failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

export async function idbDeletePluginVars(key: string): Promise<boolean> {
  if (!key) return false;
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(`${PLUGIN_VARS_PREFIX}${key}`);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB plugin vars delete failed'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}
