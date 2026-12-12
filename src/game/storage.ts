import {
  DEFAULT_MATCH_PREFS,
  DEFAULT_SAVE,
  DEFAULT_SETTINGS,
  normalizeMatchPrefs,
  normalizeSaveData,
  normalizeSettings,
  persistSaveData,
  persistSettings,
} from './data';
import type { MatchPrefs, SaveData, SettingsState } from './types';

export interface FullGameBundle {
  save: SaveData;
  settings: SettingsState;
  matchPrefs: MatchPrefs;
  updatedAt: number;
}

const BUNDLE_KEY = 'big_dog_cycling_6_bundle_v2';
const PROFILE_ID_KEY = 'big_dog_cycling_6_profile_id';
const IDB_NAME = 'big_dog_cycling_6_idb';
const IDB_STORE = 'state';
const IDB_KEY = 'bundle_v2';

function readCookie(name: string): string | null {
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const [k, ...rest] = part.trim().split('=');
      if (k === name) return decodeURIComponent(rest.join('='));
    }
  } catch {
    // Ignore restricted cookie access
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=None; Secure`;
  } catch {
    try {
      document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore
    }
  }
}

export function getOrCreateProfileId(): string {
  try {
    const existing = localStorage.getItem(PROFILE_ID_KEY) || readCookie(PROFILE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const created = `rider_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    try {
      localStorage.setItem(PROFILE_ID_KEY, created);
    } catch {
      // Fallback to default_player when browser blocks iframe storage
      writeCookie(PROFILE_ID_KEY, 'default_player');
      return 'default_player';
    }
    writeCookie(PROFILE_ID_KEY, created);
    return created;
  } catch {
    return readCookie(PROFILE_ID_KEY) || 'default_player';
  }
}

export function loadLocalBundleSync(): FullGameBundle {
  try {
    const rawBundle = localStorage.getItem(BUNDLE_KEY);
    if (rawBundle) {
      const parsed = JSON.parse(rawBundle) as Partial<FullGameBundle>;
      const save = normalizeSaveData(parsed.save);
      const settings = normalizeSettings(parsed.settings);
      const matchPrefs = normalizeMatchPrefs(parsed.matchPrefs);
      const updatedAt = Math.max(Number(parsed.updatedAt) || 0, save.updatedAt || 0);
      return { save: { ...save, updatedAt }, settings, matchPrefs, updatedAt };
    }
  } catch {
    // Try legacy v1 keys
  }

  try {
    const rawSave = localStorage.getItem('big_dog_cycling_6_save_v1');
    const rawSettings = localStorage.getItem('big_dog_cycling_6_settings_v1');
    if (rawSave || rawSettings) {
      const save = normalizeSaveData(rawSave ? (JSON.parse(rawSave) as Partial<SaveData>) : null);
      const settings = normalizeSettings(rawSettings ? (JSON.parse(rawSettings) as Partial<SettingsState>) : null);
      // Legacy saves didn't have updatedAt; assign 1 so they outrank uninitialized 0
      const updatedAt = Math.max(1, save.updatedAt || 0);
      return {
        save: { ...save, updatedAt },
        settings,
        matchPrefs: structuredClone(DEFAULT_MATCH_PREFS),
        updatedAt,
      };
    }
  } catch {
    // Storage blocked or empty
  }

  return {
    save: structuredClone(DEFAULT_SAVE),
    settings: structuredClone(DEFAULT_SETTINGS),
    matchPrefs: structuredClone(DEFAULT_MATCH_PREFS),
    updatedAt: 0,
  };
}

export function persistLocalBundleSync(bundle: FullGameBundle): void {
  try {
    localStorage.setItem(BUNDLE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage block
  }
  persistSaveData(bundle.save);
  persistSettings(bundle.settings);
}

function openIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbBundle(): Promise<FullGameBundle | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result as Partial<FullGameBundle> | undefined;
        if (!val || !val.save) {
          resolve(null);
          return;
        }
        const save = normalizeSaveData(val.save);
        const updatedAt = Math.max(Number(val.updatedAt) || 0, save.updatedAt || 0);
        resolve({
          save: { ...save, updatedAt },
          settings: normalizeSettings(val.settings),
          matchPrefs: normalizeMatchPrefs(val.matchPrefs),
          updatedAt,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeIdbBundle(bundle: FullGameBundle): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bundle, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function fetchServerBundle(profileId: string): Promise<FullGameBundle | null> {
  try {
    const res = await fetch(`/api/save?profileId=${encodeURIComponent(profileId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; bundle?: Partial<FullGameBundle> | null };
    if (!data.bundle || !data.bundle.save) return null;
    const save = normalizeSaveData(data.bundle.save);
    const updatedAt = Math.max(Number(data.bundle.updatedAt) || 0, save.updatedAt || 0);
    return {
      save: { ...save, updatedAt },
      settings: normalizeSettings(data.bundle.settings),
      matchPrefs: normalizeMatchPrefs(data.bundle.matchPrefs),
      updatedAt,
    };
  } catch {
    return null;
  }
}

export async function hydrateFromAsyncStores(localBundle: FullGameBundle): Promise<FullGameBundle> {
  const profileId = getOrCreateProfileId();
  const [idbBundle, serverBundle] = await Promise.all([
    readIdbBundle(),
    fetchServerBundle(profileId),
  ]);

  let best = localBundle;
  for (const candidate of [idbBundle, serverBundle]) {
    if (candidate && candidate.updatedAt > best.updatedAt) {
      best = candidate;
    }
  }

  // Sync the winning snapshot back into localStorage & IndexedDB
  if (best.updatedAt > 0) {
    persistLocalBundleSync(best);
    void writeIdbBundle(best);
  }
  return best;
}

export async function persistBundleEverywhere(bundle: FullGameBundle, reset = false): Promise<void> {
  const profileId = getOrCreateProfileId();
  persistLocalBundleSync(bundle);
  void writeIdbBundle(bundle);
  try {
    await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        profileId,
        reset,
        updatedAt: bundle.updatedAt,
        save: bundle.save,
        settings: bundle.settings,
        matchPrefs: bundle.matchPrefs,
      }),
    });
  } catch {
    // Local + IDB already written
  }
}

export function flushBundleOnUnload(bundle: FullGameBundle): void {
  if (bundle.updatedAt <= 0) return;
  const profileId = getOrCreateProfileId();
  persistLocalBundleSync(bundle);
  try {
    const payload = JSON.stringify({
      profileId,
      reset: false,
      updatedAt: bundle.updatedAt,
      save: bundle.save,
      settings: bundle.settings,
      matchPrefs: bundle.matchPrefs,
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
      navigator.sendBeacon('/api/save', blob);
    }
  } catch {
    // Ignore unload errors
  }
}
