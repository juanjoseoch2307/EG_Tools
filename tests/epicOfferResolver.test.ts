import { describe, expect, it } from 'vitest';
import {
  type EpicPageMappingPayload,
  extractOfferFromPageText,
  parsePageMappingOffer,
  resolveOfferBySlug,
} from '../src/services/epicOfferResolver';

describe('epicOfferResolver', () => {
  it('extracts namespace and offerId from StorePageMapping GraphQL payload', () => {
    const payload: EpicPageMappingPayload = {
      data: {
        StorePageMapping: {
          mapping: {
            sandboxId: 'real-ns-123',
            mappings: {
              offerId: 'real-offer-456',
              offer: { id: 'real-offer-456', namespace: 'real-ns-123' },
            },
          },
        },
      },
    };

    expect(parsePageMappingOffer(payload)).toEqual({
      namespace: 'real-ns-123',
      offerId: 'real-offer-456',
    });
  });

  it('resolves offer identity from valid JSON and gracefully returns null on HTML challenge', async () => {
    const okFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          data: {
            StorePageMapping: {
              mapping: {
                sandboxId: 'ns-gk',
                mappings: { offerId: 'offer-gk' },
              },
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );

    expect(await resolveOfferBySlug('graveyard-keeper-fa5116', okFetch)).toEqual({
      namespace: 'ns-gk',
      offerId: 'offer-gk',
    });

    const cfFetch: typeof fetch = async () =>
      new Response('<html>challenge</html>', {
        status: 403,
        headers: { 'content-type': 'text/html' },
      });

    expect(await resolveOfferBySlug('graveyard-keeper-fa5116', cfFetch)).toBeNull();
  });

  it('extracts real 32-hex offerId and namespace from hydration scripts while ignoring vault placeholder', () => {
    const scripts = [
      'window.__VAULT__ = {"namespace":"d5241c76f178492ea1540fce45616757","offerId":"81a75596086e4f83892d91474be74590"};',
      'window.__REACT_QUERY_INITIAL_QUERIES__ = [{"sandboxId":"63b9c2996a694b0f8e0d5c6809437352","offerId":"a1b2c3d4e5f60718293a4b5c6d7e8f90"}];',
    ];

    expect(extractOfferFromPageText(scripts)).toEqual({
      namespace: '63b9c2996a694b0f8e0d5c6809437352',
      offerId: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
    });
  });
});
