import { createInitialSeedData } from '../data/seedData';
import { AppDatabase } from '../types/models';

const DB_NAME = 'buku_hp_kontak_kas_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const RECORD_KEY = 'primary_database';
const FALLBACK_LS_KEY = 'buku_hp_kontak_kas_fallback_v1';
const SEEDED_MARKER_KEY = 'buku_hp_kontak_kas_seeded_v1';

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });
}

async function readFromIdb(): Promise<AppDatabase | null> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(RECORD_KEY);
    req.onsuccess = () => resolve((req.result as AppDatabase | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function writeToIdb(data: AppDatabase): Promise<void> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(data, RECORD_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadDatabase(): Promise<AppDatabase> {
  try {
    const idbData = await readFromIdb();
    if (idbData && typeof idbData === 'object') {
      localStorage.setItem(SEEDED_MARKER_KEY, '1');
      const migrated = migrateIfNeeded(idbData);
      if (migrated !== idbData) await saveDatabase(migrated);
      return migrated;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      localStorage.setItem(SEEDED_MARKER_KEY, '1');
      const migrated = migrateIfNeeded(parsed);
      if (migrated !== parsed) await saveDatabase(migrated);
      return migrated;
    }
  } catch {
    // Ignore parse error
  }

  // Only seed on initial installation
  let alreadySeeded = false;
  try {
    alreadySeeded = localStorage.getItem(SEEDED_MARKER_KEY) === '1';
  } catch {
    alreadySeeded = false;
  }
  const initialData = alreadySeeded ? createEmptyDatabase() : createInitialSeedData();
  await saveDatabase(initialData);
  try {
    localStorage.setItem(SEEDED_MARKER_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
  return initialData;
}

function migrateIfNeeded(raw: AppDatabase): AppDatabase {
  const normalized = normalizeDatabase(raw);
  if (normalized.version >= 2) return normalized;

  const v2Seed = createInitialSeedData();
  const isUntouchedV1Seed =
    normalized.phones.length <= 6 &&
    normalized.phones.every((p) => /^phn_[1-6]$/.test(p.id));

  if (isUntouchedV1Seed) {
    return v2Seed;
  }

  // Preserve custom user data while applying the canonical 10-brand & series order
  const canonicalNames = new Set(v2Seed.brands.map((b) => b.name.toLowerCase()));
  const extraBrands = normalized.brands
    .filter((b) => !canonicalNames.has(b.name.toLowerCase()) && b.name.toLowerCase() !== 'apple')
    .map((b, idx) => ({ ...b, order: v2Seed.brands.length + idx + 1 }));

  return {
    ...normalized,
    version: 2,
    brands: [...v2Seed.brands, ...extraBrands],
  };
}

export async function saveDatabase(data: AppDatabase): Promise<void> {
  const normalized = normalizeDatabase(data);
  try {
    localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(normalized));
    localStorage.setItem(SEEDED_MARKER_KEY, '1');
  } catch {
    // Ignore quota errors
  }
  try {
    await writeToIdb(normalized);
  } catch {
    // Ignore IDB errors when localStorage succeeded
  }
}

export function createEmptyDatabase(): AppDatabase {
  return {
    version: 2,
    brands: [],
    resellers: [],
    phones: [],
    offers: [],
    priceHistory: [],
    contacts: [],
    activities: [],
    sales: [],
    operationalExpenses: [],
    cashTransactions: [],
  };
}

export function normalizeDatabase(input: Partial<AppDatabase>): AppDatabase {
  return {
    version: input.version ?? 1,
    brands: Array.isArray(input.brands) ? input.brands : [],
    resellers: Array.isArray(input.resellers) ? input.resellers : [],
    phones: Array.isArray(input.phones) ? input.phones : [],
    offers: Array.isArray(input.offers) ? input.offers : [],
    priceHistory: Array.isArray(input.priceHistory) ? input.priceHistory : [],
    contacts: Array.isArray(input.contacts) ? input.contacts : [],
    activities: Array.isArray(input.activities) ? input.activities : [],
    sales: Array.isArray(input.sales) ? input.sales : [],
    operationalExpenses: Array.isArray(input.operationalExpenses) ? input.operationalExpenses : [],
    cashTransactions: Array.isArray(input.cashTransactions) ? input.cashTransactions : [],
  };
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export function mergeDatabases(current: AppDatabase, incomingRaw: Partial<AppDatabase>): AppDatabase {
  const incoming = normalizeDatabase(incomingRaw);
  const brandMap = new Map(current.brands.map((b) => [b.name.toLowerCase(), { ...b }]));
  for (const b of incoming.brands) {
    const key = b.name.toLowerCase();
    const existing = brandMap.get(key);
    if (existing) {
      existing.series = Array.from(new Set([...existing.series, ...b.series]));
    } else {
      brandMap.set(key, { ...b });
    }
  }

  return {
    version: Math.max(current.version, incoming.version),
    brands: Array.from(brandMap.values()).sort((a, b) => a.order - b.order),
    resellers: mergeById(current.resellers, incoming.resellers),
    phones: mergeById(current.phones, incoming.phones),
    offers: mergeById(current.offers, incoming.offers),
    priceHistory: mergeById(current.priceHistory, incoming.priceHistory),
    contacts: mergeById(current.contacts, incoming.contacts),
    activities: mergeById(current.activities, incoming.activities),
    sales: mergeById(current.sales, incoming.sales),
    operationalExpenses: mergeById(current.operationalExpenses, incoming.operationalExpenses),
    cashTransactions: mergeById(current.cashTransactions, incoming.cashTransactions),
  };
}
