import type { FreeGame } from '../types/game';

const EPIC_PC_FREE_GAMES_URL =
  'https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=US&allowCountries=US';

interface EpicKeyImage {
  type?: string;
  url?: string;
}

interface EpicPromotionalOffer {
  startDate?: string;
  endDate?: string;
  discountSetting?: {
    discountType?: string;
    discountPercentage?: number;
  };
}

interface EpicOfferGroup {
  promotionalOffers?: EpicPromotionalOffer[];
}

interface EpicCatalogElement {
  id?: string;
  title?: string;
  description?: string;
  productSlug?: string | null;
  urlSlug?: string | null;
  offerType?: string;
  keyImages?: EpicKeyImage[];
  catalogNs?: {
    mappings?: Array<{ pageSlug?: string | null; pageType?: string | null }>;
  } | null;
  offerMappings?: Array<{ pageSlug?: string | null; pageType?: string | null }> | null;
  price?: {
    totalPrice?: {
      discountPrice?: number;
      originalPrice?: number;
      fmtPrice?: {
        originalPrice?: string;
      };
    };
  };
  promotions?: {
    promotionalOffers?: EpicOfferGroup[];
    upcomingPromotionalOffers?: EpicOfferGroup[];
  } | null;
}

export interface EpicFreeGamesPayload {
  data?: {
    Catalog?: {
      searchStore?: {
        elements?: EpicCatalogElement[];
      };
    };
  };
}

const PREFERRED_IMAGE_TYPES = [
  'OfferImageWide',
  'DieselStoreFrontWide',
  'Thumbnail',
  'OfferImageTall',
];

function pickImageUrl(images?: EpicKeyImage[]): string | null {
  if (!images || images.length === 0) return null;
  for (const preferredType of PREFERRED_IMAGE_TYPES) {
    const match = images.find((img) => img.type === preferredType && Boolean(img.url));
    if (match?.url) return match.url;
  }
  return images.find((img) => Boolean(img.url))?.url ?? null;
}

function extractSlug(element: EpicCatalogElement): string {
  const fromOfferMapping = element.offerMappings?.find((m) => m.pageSlug)?.pageSlug;
  const fromCatalogNs = element.catalogNs?.mappings?.find((m) => m.pageSlug)?.pageSlug;
  const raw = fromOfferMapping || fromCatalogNs || element.productSlug || element.urlSlug || '';
  return raw.replace(/\/home$/, '').replace(/^\/+/, '');
}

function buildStoreUrl(slug: string, offerType?: string): string {
  if (!slug) return 'https://store.epicgames.com/en-US/free-games';
  const segment = offerType === 'BUNDLE' ? 'bundles' : 'p';
  return `https://store.epicgames.com/en-US/${segment}/${slug}`;
}

function findFreeOffer(
  groups: EpicOfferGroup[] | undefined,
  nowMs: number,
  upcoming: boolean,
): EpicPromotionalOffer | null {
  if (!groups) return null;
  for (const group of groups) {
    for (const offer of group.promotionalOffers ?? []) {
      const discount = offer.discountSetting?.discountPercentage;
      if (discount !== 0) continue;
      if (!offer.startDate || !offer.endDate) continue;
      const startMs = Date.parse(offer.startDate);
      const endMs = Date.parse(offer.endDate);
      if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

      if (!upcoming && startMs <= nowMs && nowMs < endMs) {
        return offer;
      }
      if (upcoming && startMs > nowMs) {
        return offer;
      }
    }
  }
  return null;
}

export function parsePcPromotions(
  payload: EpicFreeGamesPayload,
  nowMs: number = Date.now(),
): FreeGame[] {
  const elements = payload.data?.Catalog?.searchStore?.elements ?? [];
  const games: FreeGame[] = [];

  for (const element of elements) {
    if (!element.id || !element.title) continue;

    const currentOffer = findFreeOffer(element.promotions?.promotionalOffers, nowMs, false);
    const upcomingOffer = currentOffer
      ? null
      : findFreeOffer(element.promotions?.upcomingPromotionalOffers, nowMs, true);

    const activeOffer = currentOffer ?? upcomingOffer;
    if (!activeOffer?.startDate || !activeOffer.endDate) continue;

    // For currently free items, also ensure the current discount price is 0 when present
    if (
      currentOffer &&
      element.price?.totalPrice?.discountPrice !== undefined &&
      element.price.totalPrice.discountPrice !== 0
    ) {
      continue;
    }

    const slug = extractSlug(element);
    games.push({
      id: `pc:${element.id}`,
      title: element.title.trim(),
      description: (element.description ?? '').trim(),
      platform: 'pc',
      status: currentOffer ? 'free_now' : 'upcoming',
      storeUrl: buildStoreUrl(slug, element.offerType),
      slug,
      imageUrl: pickImageUrl(element.keyImages),
      startDate: activeOffer.startDate,
      endDate: activeOffer.endDate,
      originalPrice: element.price?.totalPrice?.fmtPrice?.originalPrice ?? null,
    });
  }

  return games;
}

export async function fetchPcFreeGames(
  fetchImpl: typeof fetch = fetch,
  nowMs: number = Date.now(),
): Promise<FreeGame[]> {
  const response = await fetchImpl(EPIC_PC_FREE_GAMES_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Epic PC promotions request failed with status ${response.status}`);
  }
  const payload = (await response.json()) as EpicFreeGamesPayload;
  return parsePcPromotions(payload, nowMs);
}
