export type NotepadMediaKind = 'photo' | 'video' | 'audio';

export interface NotepadAttachment {
  id: string;
  kind: NotepadMediaKind;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  createdAt: number;
}

export interface NotepadEntry {
  id: string;
  projectId?: string;
  title: string;
  body: string;
  areaTag?: string;
  createdAt: number;
  updatedAt: number;
  attachments: NotepadAttachment[];
}

const META_STORAGE_KEY = 'insul_pro_notepad_entries_v1';
const DB_NAME = 'insul_pro_notepad_media_v1';
const STORE_NAME = 'media_blobs';

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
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

export function loadNotepadEntries(): NotepadEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotepadEntries(entries: NotepadEntry[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadMediaBlob(id: string): Promise<Blob | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteMediaBlob(id: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function createNotepadEntry(input: {
  title: string;
  body: string;
  areaTag?: string;
  projectId?: string;
  attachments?: NotepadAttachment[];
}): NotepadEntry {
  const now = Date.now();
  return {
    id: `note_${now}_${Math.random().toString(36).slice(2, 7)}`,
    projectId: input.projectId,
    title: input.title.trim() || 'Field Note',
    body: input.body.trim(),
    areaTag: input.areaTag?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
    attachments: input.attachments || [],
  };
}

export function formatMediaSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
