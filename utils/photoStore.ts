/**
 * Offline IndexedDB photo thumbnail archive for saved field take-offs and data-plate tags.
 * Gracefully no-ops in non-browser/test environments.
 */

const DB_NAME = 'insulation_pro_photos_v1';
const STORE_NAME = 'thumbnails';
const DB_VERSION = 1;

function openPhotoDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function savePhotoThumbnail(photoId: string, dataUrl: string): Promise<boolean> {
  const db = await openPhotoDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, photoId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getPhotoThumbnail(photoId: string): Promise<string | null> {
  const db = await openPhotoDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(photoId);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getPhotoThumbnails(photoIds: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const unique = Array.from(new Set(photoIds.filter(Boolean)));
  await Promise.all(
    unique.map(async (id) => {
      const dataUrl = await getPhotoThumbnail(id);
      if (dataUrl) out[id] = dataUrl;
    })
  );
  return out;
}

export async function deletePhotoThumbnail(photoId: string): Promise<void> {
  const db = await openPhotoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function pruneOrphanPhotos(activePhotoIds: Iterable<string>): Promise<number> {
  const db = await openPhotoDb();
  if (!db) return 0;
  const keep = new Set(activePhotoIds);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      let removed = 0;
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && !keep.has(cursor.key)) {
            cursor.delete();
            removed++;
          }
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => resolve(removed);
    } catch {
      resolve(0);
    }
  });
}

/**
 * Compresses a raw base64 image string (with or without data URL prefix) into a lightweight JPEG data URL
 * suitable for offline IndexedDB storage and printed shop cut cards.
 */
export function compressBase64Thumbnail(
  rawBase64: string,
  maxDim = 420,
  quality = 0.72
): Promise<string> {
  const src = rawBase64.startsWith('data:') ? rawBase64 : `data:image/jpeg;base64,${rawBase64}`;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(src);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export async function exportAllPhotos(): Promise<Record<string, string>> {
  const db = await openPhotoDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const out: Record<string, string> = {};
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            out[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve({});
    }
  });
}

export async function importPhotosBatch(photos: Record<string, string>): Promise<number> {
  const entries = Object.entries(photos || {}).filter(
    ([k, v]) => typeof k === 'string' && typeof v === 'string' && v.startsWith('data:image/')
  );
  if (entries.length === 0) return 0;
  let saved = 0;
  for (const [id, dataUrl] of entries) {
    if (await savePhotoThumbnail(id, dataUrl)) saved++;
  }
  return saved;
}
