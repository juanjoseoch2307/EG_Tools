import { describe, expect, it } from 'vitest';
import { type EpicFreeGamesPayload, parsePcPromotions } from '../src/services/epicPc';

describe('parsePcPromotions', () => {
  const nowMs = Date.parse('2026-12-19T12:00:00.000Z');

  it('extracts currently free and upcoming games while ignoring paid titles', () => {
    const payload: EpicFreeGamesPayload = {
      data: {
        Catalog: {
          searchStore: {
            elements: [
              {
                id: 'game-free',
                namespace: 'realns123',
                isCodeRedemptionOnly: false,
                title: 'Awesome Free Game',
                description: 'A great free game',
                offerType: 'BASE_GAME',
                catalogNs: {
                  mappings: [{ pageSlug: 'awesome-free-game' }],
                },
                keyImages: [{ type: 'OfferImageWide', url: 'https://cdn.example/wide.jpg' }],
                price: {
                  totalPrice: {
                    discountPrice: 0,
                    originalPrice: 2999,
                    fmtPrice: { originalPrice: '$29.99' },
                  },
                },
                promotions: {
                  promotionalOffers: [
                    {
                      promotionalOffers: [
                        {
                          startDate: '2026-12-17T16:00:00.000Z',
                          endDate: '2026-12-24T16:00:00.000Z',
                          discountSetting: { discountPercentage: 0 },
                        },
                      ],
                    },
                  ],
                  upcomingPromotionalOffers: [],
                },
              },
              {
                id: 'game-upcoming',
                title: 'Next Week Mystery',
                description: 'Coming soon',
                offerType: 'BUNDLE',
                productSlug: 'next-week-mystery/home',
                keyImages: [{ type: 'Thumbnail', url: 'https://cdn.example/thumb.jpg' }],
                price: {
                  totalPrice: {
                    discountPrice: 1999,
                    originalPrice: 1999,
                    fmtPrice: { originalPrice: '$19.99' },
                  },
                },
                promotions: {
                  promotionalOffers: [],
                  upcomingPromotionalOffers: [
                    {
                      promotionalOffers: [
                        {
                          startDate: '2026-12-24T16:00:00.000Z',
                          endDate: '2026-12-31T16:00:00.000Z',
                          discountSetting: { discountPercentage: 0 },
                        },
                      ],
                    },
                  ],
                },
              },
              {
                id: 'game-paid',
                title: 'Discounted Only Game',
                price: {
                  totalPrice: { discountPrice: 999, originalPrice: 1999 },
                },
                promotions: {
                  promotionalOffers: [
                    {
                      promotionalOffers: [
                        {
                          startDate: '2026-12-17T16:00:00.000Z',
                          endDate: '2026-12-24T16:00:00.000Z',
                          discountSetting: { discountPercentage: 50 },
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    };

    const games = parsePcPromotions(payload, nowMs);
    expect(games).toHaveLength(2);

    expect(games[0]).toMatchObject({
      id: 'pc:game-free',
      title: 'Awesome Free Game',
      platform: 'pc',
      status: 'free_now',
      slug: 'awesome-free-game',
      storeUrl: 'https://store.epicgames.com/en-US/p/awesome-free-game',
      namespace: 'realns123',
      offerId: 'game-free',
      imageUrl: 'https://cdn.example/wide.jpg',
      originalPrice: '$29.99',
    });

    expect(games[1]).toMatchObject({
      id: 'pc:game-upcoming',
      title: 'Next Week Mystery',
      platform: 'pc',
      status: 'upcoming',
      slug: 'next-week-mystery',
      storeUrl: 'https://store.epicgames.com/en-US/bundles/next-week-mystery',
      imageUrl: 'https://cdn.example/thumb.jpg',
    });
  });

  it('handles vaulted mystery games with placeholder slugs and zero original prices', () => {
    const holidayNowMs = Date.parse('2026-12-19T22:00:00.000Z');
    const payload: EpicFreeGamesPayload = {
      data: {
        Catalog: {
          searchStore: {
            elements: [
              {
                id: 'mystery-5',
                title: 'Mystery Game 5 - Holiday Sale 2026',
                description: 'Mystery Game 5 - Holiday Sale 2026',
                offerType: 'OTHERS',
                productSlug: '[]',
                urlSlug: 'holidaysale-mysterygame5-2026',
                categories: [{ path: 'freegames/vaulted' }],
                customAttributes: [{ key: 'com.epicgames.app.productSlug', value: '[]' }],
                catalogNs: { mappings: [] },
                offerMappings: [],
                keyImages: [{ type: 'OfferImageWide', url: 'https://cdn.example/teaser.jpg' }],
                price: {
                  totalPrice: {
                    discountPrice: 0,
                    originalPrice: 0,
                    fmtPrice: { originalPrice: '0' },
                  },
                },
                promotions: {
                  promotionalOffers: [],
                  upcomingPromotionalOffers: [
                    {
                      promotionalOffers: [
                        {
                          startDate: '2026-12-20T16:00:00.000Z',
                          endDate: '2026-12-21T16:00:00.000Z',
                          discountSetting: { discountPercentage: 0 },
                        },
                      ],
                    },
                  ],
                },
              },
              {
                id: 'revealed-4',
                namespace: 'd5241c76f178492ea1540fce45616757',
                isCodeRedemptionOnly: true,
                title: '1000xRESIST',
                description: '1000xRESIST',
                offerType: 'OTHERS',
                productSlug: '1000xresist-fd0537',
                urlSlug: 'holidaysale-mysterygame4-2026',
                categories: [{ path: 'freegames/vaulted' }],
                catalogNs: { mappings: [] },
                offerMappings: [],
                keyImages: [{ type: 'OfferImageWide', url: 'https://cdn.example/1000xresist.jpg' }],
                price: {
                  totalPrice: {
                    discountPrice: 0,
                    originalPrice: 0,
                    fmtPrice: { originalPrice: '0' },
                  },
                },
                promotions: {
                  promotionalOffers: [
                    {
                      promotionalOffers: [
                        {
                          startDate: '2026-12-19T16:00:00.000Z',
                          endDate: '2026-12-20T16:00:00.000Z',
                          discountSetting: { discountPercentage: 0 },
                        },
                      ],
                    },
                  ],
                  upcomingPromotionalOffers: [],
                },
              },
            ],
          },
        },
      },
    };

    const games = parsePcPromotions(payload, holidayNowMs);
    expect(games).toHaveLength(2);

    expect(games[0]).toMatchObject({
      id: 'pc:mystery-5',
      status: 'upcoming',
      slug: '',
      storeUrl: 'https://store.epicgames.com/en-US/free-games',
      originalPrice: null,
    });

    expect(games[1]).toMatchObject({
      id: 'pc:revealed-4',
      status: 'free_now',
      slug: '1000xresist-fd0537',
      storeUrl: 'https://store.epicgames.com/en-US/p/1000xresist-fd0537',
      namespace: null,
      offerId: null,
      originalPrice: null,
    });
  });

  it('returns an empty list for empty payloads', () => {
    expect(parsePcPromotions({}, nowMs)).toEqual([]);
  });
});
