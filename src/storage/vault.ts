import type { IngestSummary } from '../types';

const DB_NAME = 'unspun_vault_v1';
const DB_VERSION = 1;
const STORE_ARCHIVE = 'archive';
const STORE_COVERS = 'covers';
const ARCHIVE_KEY = 'current_library';

export interface VaultMetadata {
  savedAt: number;
  eventCount: number;
  label: string;
  yearsAvailable: number[];
}

interface StoredVaultRecord {
  summary: IngestSummary;
  meta: VaultMetadata;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ARCHIVE)) {
        db.createObjectStore(STORE_ARCHIVE);
      }
      if (!db.objectStoreNames.contains(STORE_COVERS)) {
        db.createObjectStore(STORE_COVERS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveLibraryToVault(summary: IngestSummary): Promise<VaultMetadata | null> {
  // Don't overwrite a user's real saved archive with random demo data
  if (summary.isDemo) return null;

  try {
    const db = await openVaultDb();
    const label =
      summary.liveSourceLabel ??
      (summary.detectedSources.includes('spotify-extended')
        ? 'Spotify Extended History'
        : summary.detectedSources.includes('spotify-account')
        ? 'Spotify Account Data'
        : 'Local Music Archive');

    const meta: VaultMetadata = {
      savedAt: Date.now(),
      eventCount: summary.events.length,
      label,
      yearsAvailable: summary.yearsAvailable,
    };

    const record: StoredVaultRecord = { summary, meta };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARCHIVE, 'readwrite');
      tx.objectStore(STORE_ARCHIVE).put(record, ARCHIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return meta;
  } catch {
    return null;
  }
}

export async function loadLibraryFromVault(): Promise<StoredVaultRecord | null> {
  try {
    const db = await openVaultDb();
    const record = await new Promise<StoredVaultRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_ARCHIVE, 'readonly');
      const req = tx.objectStore(STORE_ARCHIVE).get(ARCHIVE_KEY);
      req.onsuccess = () => resolve(req.result as StoredVaultRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record ?? null;
  } catch {
    return null;
  }
}

export async function getCachedCoverArtMap(): Promise<Record<string, string>> {
  try {
    const db = await openVaultDb();
    const map: Record<string, string> = {};
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_COVERS, 'readonly');
      const store = tx.objectStore(STORE_COVERS);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            map[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return map;
  } catch {
    return {};
  }
}

export async function saveCachedCoverArt(key: string, url: string): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_COVERS, 'readwrite');
      tx.objectStore(STORE_COVERS).put(url, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * 1-click complete wipe of all locally stored archives, cached cover art, and saved keys.
 */
export async function wipeAllLocalData(): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_ARCHIVE, STORE_COVERS], 'readwrite');
      tx.objectStore(STORE_ARCHIVE).clear();
      tx.objectStore(STORE_COVERS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore if DB does not exist
  }

  if (typeof window !== 'undefined') {
    localStorage.removeItem('unspun_spotify_client_id');
    localStorage.removeItem('unspun_lastfm_api_key');
    localStorage.removeItem('unspun_optin_covers');
    sessionStorage.clear();
  }
}
