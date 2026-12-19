import { describe, expect, it } from 'vitest';
import {
  type EpicMobileDiscoverPayload,
  fetchMobileFreeGames,
  parseMobilePromotions,
} from '../src/services/epicMobile';

describe('epicMobile', () => {
  const nowMs = Date.parse('2026-12-19T12:00:00.000Z');

  it('parses free mobile games from discover feed', () => {
    const payload: EpicMobileDiscoverPayload = {
      data: [
        {
          type: 'freeGame',
          offers: [
            {
              id: 'mob-1',
              content: {
                title: 'Mobile Indie Gem',
                description: 'Play on mobile',
                mapping: { slug: 'mobile-indie-gem' },
                media: {
                  card16x9: { imageSrc: 'https://cdn.example/mobile.jpg' },
                },
                purchase: [
                  {
                    priceDisplay: 'Free',
                    price: { decimalPrice: 0 },
                    discount: {
                      discountStartDate: '2026-12-17T16:00:00.000Z',
                      discountEndDate: '2026-12-24T16:00:00.000Z',
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const games = parseMobilePromotions(payload, nowMs);
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({
      id: 'mobile:mob-1',
      platform: 'mobile',
      status: 'free_now',
      slug: 'mobile-indie-gem',
      storeUrl: 'https://store.epicgames.com/en-US/p/mobile-indie-gem',
    });
  });

  it('falls back gracefully when the mobile endpoint fails', async () => {
    const failingFetch: typeof fetch = async () =>
      new Response('Service Unavailable', { status: 503 });

    const result = await fetchMobileFreeGames(failingFetch, nowMs);
    expect(result).toEqual({ games: [], available: false });
  });

  it('falls back gracefully when the mobile endpoint returns HTML challenge', async () => {
    const htmlChallengeFetch: typeof fetch = async () =>
      new Response('<html><body>challenge</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });

    const result = await fetchMobileFreeGames(htmlChallengeFetch, nowMs);
    expect(result).toEqual({ games: [], available: false });
  });
});
