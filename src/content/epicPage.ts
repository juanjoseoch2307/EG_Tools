import { parseCheckoutOffersFromSearch } from '../services/checkout';
import type { EpicSessionStatus, FreeGame } from '../types/game';

export type EpicActionKind = 'claim' | 'checkout' | 'owned' | 'sign_in';

const CLAIM_LABELS = new Set([
  'get',
  'obtener',
  'add to cart',
  'anadir al carrito',
  'agregar al carrito',
]);

const CHECKOUT_LABELS = new Set([
  'add to library',
  'anadir a la biblioteca',
  'agregar a la biblioteca',
  'place order',
  'realizar pedido',
  'view in cart',
  'ver en el carrito',
  'continue',
  'continuar',
]);

const OWNED_LABELS = new Set([
  'in library',
  'view in library',
  'en la biblioteca',
  'ver en la biblioteca',
  'en biblioteca',
  'en tu biblioteca',
  'owned',
  'en propiedad',
]);

const SIGN_IN_LABELS = new Set([
  'sign in',
  'iniciar sesion',
  'sign in to purchase',
  'inicia sesion para comprar',
]);

const STORE_LOADED_LABELS = new Set([
  'discover',
  'descubrir',
  'browse',
  'explorar',
  'news',
  'noticias',
  'wishlist',
  'lista de deseos',
  'add to wishlist',
  'anadir a la lista de deseos',
  'cart',
  'carrito',
]);

const CHECKOUT_COMPLETE_PHRASES = [
  'thank you for buying',
  'thanks for your order',
  'order complete',
  'now in your library',
  'added to library',
  'added to your library',
  'you already own',
  'gracias por tu compra',
  'gracias por comprar',
  'pedido completado',
  'ya esta en tu biblioteca',
  'anadido a la biblioteca',
  'anadido a tu biblioteca',
  'agregado a la biblioteca',
  'agregado a tu biblioteca',
  'ya tienes este',
  'ya posees',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function findMatchingFreeGame(games: FreeGame[], pathname: string): FreeGame | null {
  const segments = pathname
    .toLowerCase()
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length === 0) return null;

  for (const game of games) {
    if (game.status !== 'free_now' || !game.slug) continue;
    const slug = game.slug.toLowerCase();
    const slugIndex = segments.indexOf(slug);
    if (slugIndex === -1) continue;

    // Require the slug to appear under a product/bundle store route (e.g. /en-US/p/<slug>)
    const prev = slugIndex > 0 ? segments[slugIndex - 1] : '';
    if (prev === 'p' || prev === 'bundles' || prev === 'product') {
      return game;
    }
  }

  return null;
}

export function classifyEpicActionLabel(label: string): EpicActionKind | null {
  const normalized = normalizeText(label);
  if (!normalized) return null;
  if (OWNED_LABELS.has(normalized)) return 'owned';
  if (CHECKOUT_LABELS.has(normalized)) return 'checkout';
  if (CLAIM_LABELS.has(normalized)) return 'claim';
  if (SIGN_IN_LABELS.has(normalized)) return 'sign_in';
  return null;
}

export function detectOwnedFromActionLabels(labels: Iterable<string>): boolean {
  for (const label of labels) {
    if (classifyEpicActionLabel(label) === 'owned') {
      return true;
    }
  }
  return false;
}

export function findMatchingCheckoutGames(
  games: FreeGame[],
  pathname: string,
  search: string,
): FreeGame[] {
  if (!pathname.toLowerCase().includes('/purchase')) {
    return [];
  }
  const offers = parseCheckoutOffersFromSearch(search);
  if (offers.length === 0) return [];

  const offerKeys = new Set(
    offers.map((offer) => `${offer.namespace.toLowerCase()}:${offer.offerId.toLowerCase()}`),
  );

  return games.filter((game) => {
    if (!game.namespace || !game.offerId) return false;
    const key = `${game.namespace.toLowerCase()}:${game.offerId.toLowerCase()}`;
    return offerKeys.has(key);
  });
}

export function detectCheckoutCompleted(texts: Iterable<string>): boolean {
  for (const raw of texts) {
    const normalized = normalizeText(raw);
    if (!normalized) continue;
    for (const phrase of CHECKOUT_COMPLETE_PHRASES) {
      if (normalized.includes(phrase)) {
        return true;
      }
    }
  }
  return false;
}

export function detectNeedsSignIn(labels: Iterable<string>): boolean {
  let sawSignIn = false;
  for (const label of labels) {
    const kind = classifyEpicActionLabel(label);
    if (kind === 'owned') return false;
    if (kind === 'sign_in') sawSignIn = true;
  }
  return sawSignIn;
}

export interface EpicSessionSignals {
  hasSignInControl: boolean;
  hasAccountControl: boolean;
  hasOwnedControl: boolean;
  isOnCheckoutPage?: boolean;
  hasStoreUiLoaded?: boolean;
}

export function isStoreUiLabel(label: string): boolean {
  const normalized = normalizeText(label);
  if (!normalized) return false;
  return (
    STORE_LOADED_LABELS.has(normalized) ||
    CLAIM_LABELS.has(normalized) ||
    CHECKOUT_LABELS.has(normalized) ||
    OWNED_LABELS.has(normalized)
  );
}

export function detectEpicSessionStatus(signals: EpicSessionSignals): EpicSessionStatus {
  if (signals.hasOwnedControl) return 'signed_in';
  if (signals.isOnCheckoutPage && !signals.hasSignInControl) return 'signed_in';
  if (signals.hasSignInControl) return 'signed_out';
  if (signals.hasAccountControl) return 'signed_in';
  if (signals.hasStoreUiLoaded) return 'signed_in';
  return 'unknown';
}
