import type { SceneSpec } from '../schema/sceneSpec';

export interface ProjectRecord {
  id: string;
  name: string;
  prompt?: string;
  spec: SceneSpec;
  createdAt: number;
  updatedAt: number;
}

export interface TemplateRecord {
  id: string;
  name: string;
  category: string;
  spec: SceneSpec;
  createdAt: number;
}

export interface BrandKitRecord {
  id: 'default';
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  defaultFont: string;
  logoDataUrl?: string;
  updatedAt: number;
}

export const DEFAULT_BRAND_KIT: BrandKitRecord = {
  id: 'default',
  brandName: 'Brand Internal',
  primaryColor: '#2563eb',
  secondaryColor: '#0f172a',
  accentColor: '#38bdf8',
  defaultFont: 'Plus Jakarta Sans',
  updatedAt: 0,
};

const DB_NAME = 'motionforge-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_TEMPLATES = 'templates';
const STORE_BRANDKIT = 'brandkit';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di lingkungan ini.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BRANDKIT)) {
        db.createObjectStore(STORE_BRANDKIT, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const list = await getAllFromStore<ProjectRecord>(STORE_PROJECTS);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveProject(project: ProjectRecord): Promise<void> {
  await putInStore(STORE_PROJECTS, project);
}

export async function duplicateProject(id: string): Promise<ProjectRecord | null> {
  const projects = await listProjects();
  const source = projects.find((p) => p.id === id);
  if (!source) return null;
  const now = Date.now();
  const copy: ProjectRecord = {
    id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (Salinan)`,
    prompt: source.prompt,
    spec: structuredClone(source.spec),
    createdAt: now,
    updatedAt: now,
  };
  await saveProject(copy);
  return copy;
}

export async function deleteProject(id: string): Promise<void> {
  await deleteFromStore(STORE_PROJECTS, id);
}

export async function listTemplates(): Promise<TemplateRecord[]> {
  const list = await getAllFromStore<TemplateRecord>(STORE_TEMPLATES);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveTemplate(template: TemplateRecord): Promise<void> {
  await putInStore(STORE_TEMPLATES, template);
}

export async function deleteTemplate(id: string): Promise<void> {
  await deleteFromStore(STORE_TEMPLATES, id);
}

export async function getBrandKit(): Promise<BrandKitRecord> {
  try {
    const db = await openDb();
    return await new Promise<BrandKitRecord>((resolve) => {
      const tx = db.transaction(STORE_BRANDKIT, 'readonly');
      const req = tx.objectStore(STORE_BRANDKIT).get('default');
      req.onsuccess = () => resolve((req.result as BrandKitRecord | undefined) ?? DEFAULT_BRAND_KIT);
      req.onerror = () => resolve(DEFAULT_BRAND_KIT);
    });
  } catch {
    return DEFAULT_BRAND_KIT;
  }
}

export async function saveBrandKit(kit: BrandKitRecord): Promise<void> {
  await putInStore(STORE_BRANDKIT, { ...kit, id: 'default', updatedAt: Date.now() });
}
