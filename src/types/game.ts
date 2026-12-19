export type GamePlatform = 'pc' | 'mobile';

export type GameStatus = 'free_now' | 'upcoming';

export type ClaimState = 'unclaimed' | 'claimed' | 'ignored';

export type Locale = 'en' | 'es';

export interface FreeGame {
  id: string;
  title: string;
  description: string;
  platform: GamePlatform;
  status: GameStatus;
  storeUrl: string;
  slug: string;
  imageUrl: string | null;
  startDate: string;
  endDate: string;
  originalPrice: string | null;
}

export interface UserSettings {
  locale: Locale;
  notificationsEnabled: boolean;
  includeMobile: boolean;
  checkIntervalMinutes: number;
}

export interface StoredCatalog {
  games: FreeGame[];
  lastCheckedAt: string | null;
  mobileAvailable: boolean;
}

export interface ExtensionState {
  catalog: StoredCatalog;
  claimedIds: string[];
  ignoredIds: string[];
  notifiedIds: string[];
  settings: UserSettings;
}

export const DEFAULT_SETTINGS: UserSettings = {
  locale: 'en',
  notificationsEnabled: true,
  includeMobile: true,
  checkIntervalMinutes: 120,
};
