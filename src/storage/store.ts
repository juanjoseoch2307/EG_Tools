import { resolveLocale } from '../i18n';
import {
  DEFAULT_SETTINGS,
  type EpicSessionStatus,
  type ExtensionState,
  type StoredCatalog,
  type UserSettings,
} from '../types/game';

const STORAGE_KEYS = {
  catalog: 'eg_tools_catalog',
  claimedIds: 'eg_tools_claimed_ids',
  ignoredIds: 'eg_tools_ignored_ids',
  notifiedIds: 'eg_tools_notified_ids',
  epicSession: 'eg_tools_epic_session',
  settings: 'eg_tools_settings',
} as const;

export interface StorageAreaLike {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

function getDefaultStorageArea(): StorageAreaLike {
  if (typeof browser !== 'undefined' && browser.storage?.local) {
    return browser.storage.local;
  }
  throw new Error('browser.storage.local is not available in this context');
}

function getBrowserDefaultLocale(): UserSettings['locale'] {
  if (typeof browser !== 'undefined' && browser.i18n?.getUILanguage) {
    return resolveLocale(browser.i18n.getUILanguage());
  }
  if (typeof navigator !== 'undefined') {
    return resolveLocale(navigator.language);
  }
  return 'en';
}

export async function loadExtensionState(
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<ExtensionState> {
  const raw = await area.get(Object.values(STORAGE_KEYS));

  const storedCatalog = raw[STORAGE_KEYS.catalog] as StoredCatalog | undefined;
  const storedSettings = raw[STORAGE_KEYS.settings] as Partial<UserSettings> | undefined;

  return {
    catalog: storedCatalog ?? {
      games: [],
      lastCheckedAt: null,
      mobileAvailable: true,
    },
    claimedIds: Array.isArray(raw[STORAGE_KEYS.claimedIds])
      ? (raw[STORAGE_KEYS.claimedIds] as string[])
      : [],
    ignoredIds: Array.isArray(raw[STORAGE_KEYS.ignoredIds])
      ? (raw[STORAGE_KEYS.ignoredIds] as string[])
      : [],
    notifiedIds: Array.isArray(raw[STORAGE_KEYS.notifiedIds])
      ? (raw[STORAGE_KEYS.notifiedIds] as string[])
      : [],
    epicSession:
      raw[STORAGE_KEYS.epicSession] === 'signed_in' ||
      raw[STORAGE_KEYS.epicSession] === 'signed_out'
        ? (raw[STORAGE_KEYS.epicSession] as EpicSessionStatus)
        : 'unknown',
    settings: {
      ...DEFAULT_SETTINGS,
      locale: getBrowserDefaultLocale(),
      ...storedSettings,
    },
  };
}

export async function saveCatalog(
  catalog: StoredCatalog,
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<void> {
  await area.set({ [STORAGE_KEYS.catalog]: catalog });
}

export async function saveSettings(
  settings: UserSettings,
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<void> {
  await area.set({ [STORAGE_KEYS.settings]: settings });
}

export async function saveEpicSession(
  epicSession: EpicSessionStatus,
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<void> {
  await area.set({ [STORAGE_KEYS.epicSession]: epicSession });
}

export async function saveNotifiedIds(
  ids: string[],
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<void> {
  // Keep notified IDs bounded to prevent unbounded storage growth
  const trimmed = ids.slice(-100);
  await area.set({ [STORAGE_KEYS.notifiedIds]: trimmed });
}

export async function setGameClaimState(
  gameId: string,
  state: 'unclaimed' | 'claimed' | 'ignored',
  area: StorageAreaLike = getDefaultStorageArea(),
): Promise<{ claimedIds: string[]; ignoredIds: string[] }> {
  const current = await loadExtensionState(area);
  const claimedSet = new Set(current.claimedIds);
  const ignoredSet = new Set(current.ignoredIds);

  claimedSet.delete(gameId);
  ignoredSet.delete(gameId);

  if (state === 'claimed') {
    claimedSet.add(gameId);
  } else if (state === 'ignored') {
    ignoredSet.add(gameId);
  }

  const claimedIds = [...claimedSet].slice(-200);
  const ignoredIds = [...ignoredSet].slice(-200);

  await area.set({
    [STORAGE_KEYS.claimedIds]: claimedIds,
    [STORAGE_KEYS.ignoredIds]: ignoredIds,
  });

  return { claimedIds, ignoredIds };
}
