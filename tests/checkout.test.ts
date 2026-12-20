import { describe, expect, it } from 'vitest';
import {
  buildExpressCheckoutUrl,
  getClaimTarget,
  parseCheckoutOffersFromSearch,
} from '../src/services/checkout';
import type { FreeGame } from '../src/types/game';

const EXPRESS_GAME_A: FreeGame = {
  id: 'pc:offerA',
  title: 'Game A',
  description: '',
  platform: 'pc',
  status: 'free_now',
  storeUrl: 'https://store.epicgames.com/en-US/p/game-a',
  slug: 'game-a',
  namespace: 'ns111',
  offerId: 'offerA',
  imageUrl: null,
  startDate: '2026-12-17T16:00:00.000Z',
  endDate: '2026-12-24T16:00:00.000Z',
  originalPrice: '$19.99',
};

const EXPRESS_GAME_B: FreeGame = {
  ...EXPRESS_GAME_A,
  id: 'pc:offerB',
  title: 'Game B',
  slug: 'game-b',
  storeUrl: 'https://store.epicgames.com/en-US/p/game-b',
  namespace: 'ns222',
  offerId: 'offerB',
};

const VAULTED_STORE_ONLY: FreeGame = {
  ...EXPRESS_GAME_A,
  id: 'pc:vaulted',
  title: '1000xRESIST',
  slug: '1000xresist-fd0537',
  storeUrl: 'https://store.epicgames.com/en-US/p/1000xresist-fd0537',
  namespace: null,
  offerId: null,
};

describe('checkout service', () => {
  it('builds a combined direct purchase URL for multiple express-eligible games', () => {
    const url = buildExpressCheckoutUrl([EXPRESS_GAME_A, VAULTED_STORE_ONLY, EXPRESS_GAME_B]);
    expect(url).toBe(
      'https://store.epicgames.com/purchase?offers=1-ns111-offerA&offers=1-ns222-offerB#eg-tools-express',
    );
  });

  it('returns null when no game is eligible for express checkout', () => {
    expect(buildExpressCheckoutUrl([VAULTED_STORE_ONLY])).toBeNull();
    expect(buildExpressCheckoutUrl([{ ...EXPRESS_GAME_A, status: 'upcoming' }])).toBeNull();
  });

  it('chooses express mode when namespace+offerId exist and falls back to store page otherwise', () => {
    expect(getClaimTarget(EXPRESS_GAME_A)).toEqual({
      url: 'https://store.epicgames.com/purchase?offers=1-ns111-offerA#eg-tools-express',
      mode: 'express',
    });
    expect(getClaimTarget(VAULTED_STORE_ONLY)).toEqual({
      url: 'https://store.epicgames.com/en-US/p/1000xresist-fd0537#eg-tools-express',
      mode: 'store',
    });
  });

  it('parses repeated and comma-separated offer query parameters', () => {
    expect(
      parseCheckoutOffersFromSearch('?offers=1-ns111-offerA&offers=1-ns222-offerB,1-ns333-offerC'),
    ).toEqual([
      { namespace: 'ns111', offerId: 'offerA' },
      { namespace: 'ns222', offerId: 'offerB' },
      { namespace: 'ns333', offerId: 'offerC' },
    ]);
  });
});
