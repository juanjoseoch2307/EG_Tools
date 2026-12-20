export type GamePlatform = 'pc' | 'mobile';

export type GameStatus = 'free_now' | 'upcoming';

export type ClaimState = 'unclaimed' | 'claimed' | 'ignored';

export type Locale = 'en' | 'es';

export type EpicSessionStatus = 'unknown' | 'signed_in' | 'signed_out';

export interface FreeGame {
  id: string;
  title: string;
  description: string;
  platform: GamePlatform;
  status: GameStatus;
  storeUrl: string;
  slug: string;
  namespace?: string | null;
  offerId?: string | null;
  imageUrl: string | null;
  startDate: string;
  endDate: string;
  originalPrice: string | null;
}

export interface UserSettings {
  locale: Locale;
  notificationsEnabled: boolean;
  includeMobile: boolean;
  showIgnored: boolean;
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
  epicSession: EpicSessionStatus;
  settings: UserSettings;
}

export const DEFAULT_SETTINGS: UserSettings = {
  locale: 'en',
  notificationsEnabled: true,
  includeMobile: true,
  showIgnored: false,
  checkIntervalMinutes: 120,
};
