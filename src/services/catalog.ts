import type { FreeGame, StoredCatalog } from '../types/game';
import { fetchMobileFreeGames } from './epicMobile';
import { resolveOfferBySlug } from './epicOfferResolver';
import { fetchPcFreeGames } from './epicPc';

async function enrichMissingOfferIds(
  games: FreeGame[],
  fetchImpl: typeof fetch,
): Promise<FreeGame[]> {
  return Promise.all(
    games.map(async (game) => {
      if (game.status !== 'free_now' || (game.namespace && game.offerId) || !game.slug) {
        return game;
      }
      const resolved = await resolveOfferBySlug(game.slug, fetchImpl);
      if (!resolved) return game;
      return {
        ...game,
        namespace: resolved.namespace,
        offerId: resolved.offerId,
      };
    }),
  );
}

function sortGames(games: FreeGame[]): FreeGame[] {
  return [...games].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'free_now' ? -1 : 1;
    }
    if (a.platform !== b.platform) {
      return a.platform === 'pc' ? -1 : 1;
    }
    return Date.parse(a.startDate) - Date.parse(b.startDate);
  });
}

export async function fetchCatalog(options: {
  includeMobile: boolean;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}): Promise<StoredCatalog> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();

  const pcPromise = fetchPcFreeGames(fetchImpl, nowMs);
  const mobilePromise = options.includeMobile
    ? fetchMobileFreeGames(fetchImpl, nowMs)
    : Promise.resolve({ games: [] as FreeGame[], available: true });

  const [pcResult, mobileResult] = await Promise.allSettled([pcPromise, mobilePromise]);

  const games: FreeGame[] = [];
  if (pcResult.status === 'fulfilled') {
    games.push(...pcResult.value);
  }

  let mobileAvailable = true;
  if (mobileResult.status === 'fulfilled') {
    games.push(...mobileResult.value.games);
    mobileAvailable = mobileResult.value.available;
  } else {
    mobileAvailable = false;
  }

  if (pcResult.status === 'rejected' && games.length === 0) {
    throw pcResult.reason;
  }

  const enrichedGames = await enrichMissingOfferIds(games, fetchImpl);

  return {
    games: sortGames(enrichedGames),
    lastCheckedAt: new Date(nowMs).toISOString(),
    mobileAvailable,
  };
}
