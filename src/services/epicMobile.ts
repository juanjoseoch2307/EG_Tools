import type { FreeGame } from '../types/game';

const EPIC_MOBILE_DISCOVER_URL =
  'https://egs-platform-service.store.epicgames.com/api/v2/public/discover/home?count=10&country=US&locale=en&platform=android&start=0&store=EGS';

interface MobileOfferRecord {
  id?: string;
  namespace?: string;
  content?: {
    title?: string;
    description?: string;
    mapping?: { slug?: string };
    media?: {
      card16x9?: { imageSrc?: string };
      card3x4?: { imageSrc?: string };
    };
    purchase?: Array<{
      discount?: {
        discountEndDate?: string;
        discountStartDate?: string;
        discountAmountDisplay?: string;
      };
      priceDisplay?: string;
      price?: {
        decimalPrice?: number;
        originalPrice?: number;
      };
    }>;
  };
}

interface MobileDiscoverSection {
  type?: string;
  offers?: MobileOfferRecord[];
}

export interface EpicMobileDiscoverPayload {
  data?: MobileDiscoverSection[];
}

export interface MobileFetchResult {
  games: FreeGame[];
  available: boolean;
}

export function parseMobilePromotions(
  payload: EpicMobileDiscoverPayload,
  nowMs: number = Date.now(),
): FreeGame[] {
  const sections = Array.isArray(payload.data) ? payload.data : [];
  const games: FreeGame[] = [];

  for (const section of sections) {
    if (section.type !== 'freeGame' && !section.type?.toLowerCase().includes('free')) {
      continue;
    }
    for (const offer of section.offers ?? []) {
      const title = offer.content?.title?.trim();
      if (!offer.id || !title) continue;

      const purchase = offer.content?.purchase?.[0];
      const discountPrice = purchase?.price?.decimalPrice;
      const isFree =
        discountPrice === 0 ||
        purchase?.priceDisplay?.toLowerCase() === 'free' ||
        purchase?.discount?.discountAmountDisplay === '-100%';

      if (!isFree) continue;

      const startDate = purchase?.discount?.discountStartDate ?? new Date(nowMs).toISOString();
      const endDate =
        purchase?.discount?.discountEndDate ?? new Date(nowMs + 7 * 86_400_000).toISOString();
      const startMs = Date.parse(startDate);
      const status = !Number.isNaN(startMs) && startMs > nowMs ? 'upcoming' : 'free_now';
      const slug = offer.content?.mapping?.slug?.replace(/^\/+/, '') ?? '';
      const storeUrl = slug
        ? `https://store.epicgames.com/en-US/p/${slug}`
        : 'https://store.epicgames.com/en-US/mobile';

      games.push({
        id: `mobile:${offer.id}`,
        title,
        description: (offer.content?.description ?? '').trim(),
        platform: 'mobile',
        status,
        storeUrl,
        slug,
        namespace: offer.namespace ?? null,
        offerId: offer.namespace ? offer.id : null,
        imageUrl:
          offer.content?.media?.card16x9?.imageSrc ??
          offer.content?.media?.card3x4?.imageSrc ??
          null,
        startDate,
        endDate,
        originalPrice: null,
      });
    }
  }

  return games;
}

export async function fetchMobileFreeGames(
  fetchImpl: typeof fetch = fetch,
  nowMs: number = Date.now(),
): Promise<MobileFetchResult> {
  try {
    const response = await fetchImpl(EPIC_MOBILE_DISCOVER_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { games: [], available: false };
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType && !contentType.toLowerCase().includes('json')) {
      return { games: [], available: false };
    }
    const payload = (await response.json()) as EpicMobileDiscoverPayload;
    const games = parseMobilePromotions(payload, nowMs);
    return { games, available: true };
  } catch {
    return { games: [], available: false };
  }
}
