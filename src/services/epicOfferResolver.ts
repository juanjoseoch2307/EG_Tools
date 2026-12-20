const EPIC_STORE_GRAPHQL_URL = 'https://store.epicgames.com/graphql';
const MAPPING_BY_SLUG_HASH = '781fd69ec8116125fa8dc245c0838198cdf5283e3c64f8f09c6dc11228f48f30';
const VAULT_PLACEHOLDER_NAMESPACE = 'd5241c76f178492ea1540fce45616757';

export interface ResolvedOfferIdentity {
  namespace: string;
  offerId: string;
}

export interface EpicPageMappingPayload {
  data?: {
    StorePageMapping?: {
      mapping?: {
        sandboxId?: string | null;
        mappings?: {
          offerId?: string | null;
          offer?: {
            id?: string | null;
            namespace?: string | null;
          } | null;
        } | null;
      } | null;
    } | null;
  } | null;
}

export function parsePageMappingOffer(
  payload: EpicPageMappingPayload,
): ResolvedOfferIdentity | null {
  const mapping = payload.data?.StorePageMapping?.mapping;
  if (!mapping) return null;

  const offerId = mapping.mappings?.offerId || mapping.mappings?.offer?.id || null;
  const namespace = mapping.mappings?.offer?.namespace || mapping.sandboxId || null;

  if (!offerId || !namespace || namespace === VAULT_PLACEHOLDER_NAMESPACE) return null;
  return { namespace, offerId };
}

/**
 * Extracts a purchasable (namespace, offerId) pair embedded in Epic product page hydration scripts
 * (e.g. __REACT_QUERY_INITIAL_QUERIES__ or inline JSON state) while skipping vaulted placeholders.
 */
export function extractOfferFromPageText(
  scriptTexts: Iterable<string>,
): ResolvedOfferIdentity | null {
  const patterns: Array<{ regex: RegExp; nsGroup: number; idGroup: number }> = [
    {
      regex:
        /"offerId"\s*:\s*"([a-f0-9]{32})".{0,400}?"(?:namespace|sandboxId)"\s*:\s*"([a-f0-9]{32})"/gis,
      nsGroup: 2,
      idGroup: 1,
    },
    {
      regex:
        /"(?:namespace|sandboxId)"\s*:\s*"([a-f0-9]{32})".{0,400}?"offerId"\s*:\s*"([a-f0-9]{32})"/gis,
      nsGroup: 1,
      idGroup: 2,
    },
    {
      regex: /offers=1-([a-f0-9]{32})-([a-f0-9]{32})/gi,
      nsGroup: 1,
      idGroup: 2,
    },
  ];

  for (const text of scriptTexts) {
    if (!text || text.length < 32) continue;
    for (const { regex, nsGroup, idGroup } of patterns) {
      regex.lastIndex = 0;
      let match = regex.exec(text);
      while (match) {
        const namespace = match[nsGroup];
        const offerId = match[idGroup];
        if (namespace && offerId && namespace.toLowerCase() !== VAULT_PLACEHOLDER_NAMESPACE) {
          return { namespace, offerId };
        }
        match = regex.exec(text);
      }
    }
  }
  return null;
}

export async function resolveOfferBySlug(
  slug: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ResolvedOfferIdentity | null> {
  const cleanSlug = slug.trim().replace(/^\/+/, '');
  if (!cleanSlug) return null;

  const variables = JSON.stringify({ pageSlug: cleanSlug, locale: 'en-US' });
  const extensions = JSON.stringify({
    persistedQuery: {
      version: 1,
      sha256Hash: MAPPING_BY_SLUG_HASH,
    },
  });

  const params = new URLSearchParams({
    operationName: 'getMappingByPageSlug',
    variables,
    extensions,
  });

  try {
    const response = await fetchImpl(`${EPIC_STORE_GRAPHQL_URL}?${params.toString()}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType && !contentType.toLowerCase().includes('json')) {
      return null;
    }

    const payload = (await response.json()) as EpicPageMappingPayload;
    return parsePageMappingOffer(payload);
  } catch {
    return null;
  }
}
