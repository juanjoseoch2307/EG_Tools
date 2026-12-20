import type { FreeGame } from '../types/game';

const EPIC_PURCHASE_BASE_URL = 'https://store.epicgames.com/purchase';

export interface ParsedCheckoutOffer {
  namespace: string;
  offerId: string;
}

export interface ClaimTarget {
  url: string;
  mode: 'express' | 'store';
}

export function isExpressCheckoutEligible(game: FreeGame): boolean {
  return Boolean(game.status === 'free_now' && game.namespace && game.offerId);
}

export const EXPRESS_CHECKOUT_HASH = '#eg-tools-express';

export function buildExpressCheckoutUrl(games: FreeGame[]): string | null {
  const params = new URLSearchParams();
  let count = 0;

  for (const game of games) {
    if (!isExpressCheckoutEligible(game)) continue;
    params.append('offers', `1-${game.namespace}-${game.offerId}`);
    count += 1;
  }

  if (count === 0) return null;
  return `${EPIC_PURCHASE_BASE_URL}?${params.toString()}${EXPRESS_CHECKOUT_HASH}`;
}

export function getClaimTarget(game: FreeGame): ClaimTarget {
  const expressUrl = buildExpressCheckoutUrl([game]);
  if (expressUrl) {
    return { url: expressUrl, mode: 'express' };
  }
  const urlWithExpressHash = game.storeUrl.includes('#')
    ? game.storeUrl
    : `${game.storeUrl}${EXPRESS_CHECKOUT_HASH}`;
  return { url: urlWithExpressHash, mode: 'store' };
}

export function parseCheckoutOffersFromSearch(search: string): ParsedCheckoutOffer[] {
  const params = new URLSearchParams(search);
  const rawOffers = params.getAll('offers');
  const parsed: ParsedCheckoutOffer[] = [];

  for (const raw of rawOffers) {
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      const match = /^1-([a-z0-9]+)-([a-z0-9]+)$/i.exec(trimmed);
      if (match?.[1] && match[2]) {
        parsed.push({ namespace: match[1], offerId: match[2] });
      }
    }
  }

  return parsed;
}
