import { describe, expect, it } from 'vitest';
import {
  classifyEpicActionLabel,
  detectCheckoutCompleted,
  detectEpicSessionStatus,
  detectNeedsSignIn,
  detectOwnedFromActionLabels,
  findMatchingCheckoutGames,
  findMatchingFreeGame,
} from '../src/content/epicPage';
import type { FreeGame } from '../src/types/game';

const GAME_ONE: FreeGame = {
  id: 'pc:1',
  title: '1000xRESIST',
  description: '',
  platform: 'pc',
  status: 'free_now',
  storeUrl: 'https://store.epicgames.com/en-US/p/1000xresist-fd0537',
  slug: '1000xresist-fd0537',
  imageUrl: null,
  startDate: '2026-12-19T16:00:00.000Z',
  endDate: '2026-12-20T16:00:00.000Z',
  originalPrice: null,
};

const GAME_TWO: FreeGame = {
  id: 'pc:2',
  title: 'Upcoming Game',
  description: '',
  platform: 'pc',
  status: 'upcoming',
  storeUrl: 'https://store.epicgames.com/en-US/p/upcoming-game',
  slug: 'upcoming-game',
  imageUrl: null,
  startDate: '2026-12-20T16:00:00.000Z',
  endDate: '2026-12-21T16:00:00.000Z',
  originalPrice: null,
};

const SAMPLE_GAMES: FreeGame[] = [GAME_ONE, GAME_TWO];

describe('epicPage helpers', () => {
  it('matches free_now games on localized product and bundle paths', () => {
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/en-US/p/1000xresist-fd0537')?.id).toBe('pc:1');
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/es-MX/p/1000xresist-fd0537/')?.id).toBe('pc:1');
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/es-ES/bundles/1000xresist-fd0537')?.id).toBe(
      'pc:1',
    );
  });

  it('does not match upcoming games, unrelated paths, or partial slug prefixes', () => {
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/en-US/p/upcoming-game')).toBeNull();
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/en-US/p/1000xresist-fd0537-deluxe')).toBeNull();
    expect(findMatchingFreeGame(SAMPLE_GAMES, '/en-US/free-games')).toBeNull();
  });

  it('classifies English and Spanish claim, checkout, and owned button labels', () => {
    expect(classifyEpicActionLabel('Get')).toBe('claim');
    expect(classifyEpicActionLabel('  Obtener  ')).toBe('claim');
    expect(classifyEpicActionLabel('Add To Cart')).toBe('claim');
    expect(classifyEpicActionLabel('Add to library')).toBe('checkout');
    expect(classifyEpicActionLabel('Añadir a la biblioteca')).toBe('checkout');
    expect(classifyEpicActionLabel('Continue')).toBe('checkout');
    expect(classifyEpicActionLabel('Place Order')).toBe('checkout');
    expect(classifyEpicActionLabel('Realizar pedido')).toBe('checkout');
    expect(classifyEpicActionLabel('In Library')).toBe('owned');
    expect(classifyEpicActionLabel('View in Library')).toBe('owned');
    expect(classifyEpicActionLabel('En la biblioteca')).toBe('owned');
    expect(classifyEpicActionLabel('En tu biblioteca')).toBe('owned');
    expect(classifyEpicActionLabel('Add to Wishlist')).toBeNull();
  });

  it('detects owned state from visible action labels', () => {
    expect(detectOwnedFromActionLabels(['Add to Wishlist', 'In Library'])).toBe(true);
    expect(detectOwnedFromActionLabels(['Añadir a la lista de deseos', 'En la biblioteca'])).toBe(
      true,
    );
    expect(detectOwnedFromActionLabels(['Get', 'Add to Cart'])).toBe(false);
  });

  it('detects when Epic asks the user to sign in while ignoring owned pages', () => {
    expect(classifyEpicActionLabel('Sign In')).toBe('sign_in');
    expect(classifyEpicActionLabel('Iniciar sesión')).toBe('sign_in');
    expect(detectNeedsSignIn(['Sign In', 'Get'])).toBe(true);
    expect(detectNeedsSignIn(['Iniciar sesión', 'Obtener'])).toBe(true);
    expect(detectNeedsSignIn(['Sign In', 'In Library'])).toBe(false);
    expect(detectNeedsSignIn(['Get', 'Add to Cart'])).toBe(false);
  });

  it('matches Express Checkout /purchase URLs and detects order completion messages', () => {
    const expressGames: FreeGame[] = [
      { ...GAME_ONE, namespace: 'abc123', offerId: 'def456' },
      { ...GAME_TWO, status: 'free_now', namespace: 'ghi789', offerId: 'jkl012' },
    ];

    const matched = findMatchingCheckoutGames(
      expressGames,
      '/purchase',
      '?offers=1-abc123-def456&offers=1-ghi789-jkl012',
    );
    expect(matched.map((g) => g.id)).toEqual(['pc:1', 'pc:2']);
    expect(
      findMatchingCheckoutGames(expressGames, '/en-US/p/foo', '?offers=1-abc123-def456'),
    ).toEqual([]);

    expect(detectCheckoutCompleted(['Thank you for buying!'])).toBe(true);
    expect(detectCheckoutCompleted(['Added to your library'])).toBe(true);
    expect(detectCheckoutCompleted(['Añadido a tu biblioteca'])).toBe(true);
    expect(detectCheckoutCompleted(['Gracias por tu compra'])).toBe(true);
    expect(detectCheckoutCompleted(['You already own this item'])).toBe(true);
    expect(detectCheckoutCompleted(['Order Summary', 'Place Order'])).toBe(false);
  });

  it('derives Epic session status from header and ownership signals', () => {
    expect(
      detectEpicSessionStatus({
        hasSignInControl: false,
        hasAccountControl: true,
        hasOwnedControl: false,
      }),
    ).toBe('signed_in');

    expect(
      detectEpicSessionStatus({
        hasSignInControl: true,
        hasAccountControl: false,
        hasOwnedControl: false,
      }),
    ).toBe('signed_out');

    expect(
      detectEpicSessionStatus({
        hasSignInControl: true,
        hasAccountControl: false,
        hasOwnedControl: true,
      }),
    ).toBe('signed_in');

    expect(
      detectEpicSessionStatus({
        hasSignInControl: false,
        hasAccountControl: false,
        hasOwnedControl: false,
      }),
    ).toBe('unknown');

    expect(
      detectEpicSessionStatus({
        hasSignInControl: false,
        hasAccountControl: false,
        hasOwnedControl: false,
        hasStoreUiLoaded: true,
      }),
    ).toBe('signed_in');

    expect(
      detectEpicSessionStatus({
        hasSignInControl: false,
        hasAccountControl: false,
        hasOwnedControl: false,
        isOnCheckoutPage: true,
      }),
    ).toBe('signed_in');
  });
});
