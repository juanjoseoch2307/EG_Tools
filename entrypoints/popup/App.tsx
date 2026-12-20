import { useEffect, useMemo, useState } from 'preact/hooks';
import { formatCountdown, t } from '../../src/i18n';
import {
  buildExpressCheckoutUrl,
  getClaimTarget,
  isExpressCheckoutEligible,
} from '../../src/services/checkout';
import { resolveOfferBySlug } from '../../src/services/epicOfferResolver';
import {
  loadExtensionState,
  saveCatalog,
  saveSettings,
  setGameClaimState,
} from '../../src/storage/store';
import type {
  ExtensionState,
  FreeGame,
  GamePlatform,
  GameStatus,
  Locale,
  UserSettings,
} from '../../src/types/game';

type PlatformFilter = 'all' | GamePlatform;

const INTERVAL_OPTIONS = [60, 120, 240, 360] as const;

export function App() {
  const [state, setState] = useState<ExtensionState | null>(null);
  const [activeTab, setActiveTab] = useState<GameStatus>('free_now');
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    void loadExtensionState().then((loaded) => {
      setState(loaded);
      if (!loaded.catalog.lastCheckedAt) {
        void handleRefresh();
      }
    });

    const onStorageChange = (_changes: Record<string, unknown>, areaName: string) => {
      if (areaName !== 'local') return;
      void loadExtensionState().then((loaded) => setState(loaded));
    };

    browser.storage.onChanged.addListener(onStorageChange);
    return () => {
      browser.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  // Update countdown once per minute only while the ephemeral popup is open
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const updated = (await browser.runtime.sendMessage({
        type: 'REFRESH_CATALOG',
      })) as ExtensionState | undefined;
      if (updated) {
        setState(updated);
      } else {
        setState(await loadExtensionState());
      }
    } catch {
      setState(await loadExtensionState());
    } finally {
      setRefreshing(false);
    }
  }

  async function handleUpdateSettings(patch: Partial<UserSettings>, resyncCatalog = false) {
    if (!state) return;
    const nextSettings: UserSettings = { ...state.settings, ...patch };
    await saveSettings(nextSettings);
    setState({ ...state, settings: nextSettings });
    await browser.runtime.sendMessage({ type: 'UPDATE_SETTINGS' }).catch(() => {});
    if (resyncCatalog) {
      await handleRefresh();
    }
  }

  async function handleClaimState(gameId: string, next: 'unclaimed' | 'claimed' | 'ignored') {
    if (!state) return;
    const updated = await setGameClaimState(gameId, next);
    setState({
      ...state,
      claimedIds: updated.claimedIds,
      ignoredIds: updated.ignoredIds,
    });
    await browser.runtime.sendMessage({ type: 'UPDATE_BADGE' }).catch(() => {});
  }

  function openClaimWindow(url: string) {
    if (browser.windows?.create) {
      void browser.windows
        .create({ url, type: 'popup', width: 560, height: 700 })
        .catch(() => browser.tabs.create({ url }));
      return;
    }
    void browser.tabs.create({ url });
  }

  async function resolveGameIfNeeded(game: FreeGame): Promise<FreeGame> {
    if (isExpressCheckoutEligible(game) || !game.slug) {
      return game;
    }
    const resolved = await resolveOfferBySlug(game.slug);
    if (!resolved) return game;

    const updatedGame: FreeGame = {
      ...game,
      namespace: resolved.namespace,
      offerId: resolved.offerId,
    };

    if (state) {
      const nextGames = state.catalog.games.map((g) => (g.id === game.id ? updatedGame : g));
      const nextCatalog = { ...state.catalog, games: nextGames };
      await saveCatalog(nextCatalog);
      setState({ ...state, catalog: nextCatalog });
    }
    return updatedGame;
  }

  async function handleClaimGame(game: FreeGame) {
    const readyGame = await resolveGameIfNeeded(game);
    const target = getClaimTarget(readyGame);
    openClaimWindow(target.url);
  }

  function handleOpenGame(game: FreeGame) {
    void browser.tabs.create({ url: game.storeUrl });
  }

  function handleOpenSignIn() {
    void browser.tabs.create({ url: 'https://www.epicgames.com/id/login' });
  }

  const locale: Locale = state?.settings.locale ?? 'en';
  const showIgnored = state?.settings.showIgnored ?? false;

  const claimedSet = useMemo(() => new Set(state?.claimedIds ?? []), [state?.claimedIds]);
  const ignoredSet = useMemo(() => new Set(state?.ignoredIds ?? []), [state?.ignoredIds]);

  const tabGames = useMemo(() => {
    if (!state) return [];
    return state.catalog.games.filter((game) => {
      if (game.status !== activeTab) return false;
      if (platformFilter !== 'all' && game.platform !== platformFilter) {
        return false;
      }
      return true;
    });
  }, [state, activeTab, platformFilter]);

  const hiddenIgnoredCount = useMemo(() => {
    if (showIgnored) return 0;
    return tabGames.filter((game) => ignoredSet.has(game.id)).length;
  }, [tabGames, ignoredSet, showIgnored]);

  const visibleGames = useMemo(() => {
    if (showIgnored) return tabGames;
    return tabGames.filter((game) => !ignoredSet.has(game.id));
  }, [tabGames, ignoredSet, showIgnored]);

  const unclaimedFreeNow = useMemo(() => {
    if (!state) return [];
    return state.catalog.games.filter(
      (game) => game.status === 'free_now' && !claimedSet.has(game.id) && !ignoredSet.has(game.id),
    );
  }, [state, claimedSet, ignoredSet]);

  async function handleClaimAllUnclaimed() {
    const resolvedGames = await Promise.all(
      unclaimedFreeNow.map((game) => resolveGameIfNeeded(game)),
    );
    const expressUrl = buildExpressCheckoutUrl(resolvedGames);
    if (expressUrl) {
      openClaimWindow(expressUrl);
    }
    const storeOnly = resolvedGames.filter((game) => !isExpressCheckoutEligible(game));
    for (const [idx, game] of storeOnly.entries()) {
      if (!expressUrl && idx === 0) {
        openClaimWindow(game.storeUrl);
      } else {
        void browser.tabs.create({ url: game.storeUrl, active: !expressUrl && idx === 0 });
      }
    }
  }

  return (
    <div class="flex min-h-[460px] max-h-[580px] flex-col bg-slate-950 text-slate-100">
      <header class="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
        <div>
          <h1 class="text-sm font-bold tracking-tight text-white">{t(locale, 'appTitle')}</h1>
          <p class="text-[10px] text-slate-400">{t(locale, 'unofficialDisclaimer')}</p>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleUpdateSettings({ locale: locale === 'en' ? 'es' : 'en' })}
            class="rounded bg-slate-800 px-2 py-1 text-[11px] font-semibold uppercase text-slate-200 hover:bg-slate-700"
          >
            {locale}
          </button>
          <button
            type="button"
            aria-label={t(locale, 'settings')}
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((open) => !open)}
            class={`rounded px-2 py-1 text-[11px] font-semibold ${
              settingsOpen
                ? 'bg-slate-700 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            ⚙
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            class="rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {refreshing ? t(locale, 'refreshing') : t(locale, 'refresh')}
          </button>
        </div>
      </header>

      {settingsOpen && state && (
        <section class="space-y-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-xs">
          <label class="flex cursor-pointer items-center justify-between gap-2">
            <span class="text-slate-200">{t(locale, 'settingsNotifications')}</span>
            <input
              type="checkbox"
              checked={state.settings.notificationsEnabled}
              onChange={(event) =>
                void handleUpdateSettings({
                  notificationsEnabled: event.currentTarget.checked,
                })
              }
              class="h-3.5 w-3.5 accent-sky-500"
            />
          </label>

          <label class="flex cursor-pointer items-center justify-between gap-2">
            <span class="text-slate-200">{t(locale, 'settingsIncludeMobile')}</span>
            <input
              type="checkbox"
              checked={state.settings.includeMobile}
              onChange={(event) =>
                void handleUpdateSettings({ includeMobile: event.currentTarget.checked }, true)
              }
              class="h-3.5 w-3.5 accent-sky-500"
            />
          </label>

          <label class="flex cursor-pointer items-center justify-between gap-2">
            <span class="text-slate-200">{t(locale, 'settingsShowIgnored')}</span>
            <input
              type="checkbox"
              checked={state.settings.showIgnored}
              onChange={(event) =>
                void handleUpdateSettings({ showIgnored: event.currentTarget.checked })
              }
              class="h-3.5 w-3.5 accent-sky-500"
            />
          </label>

          <div class="flex items-center justify-between gap-2">
            <span class="text-slate-200">{t(locale, 'settingsInterval')}</span>
            <div class="flex gap-1">
              {INTERVAL_OPTIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => void handleUpdateSettings({ checkIntervalMinutes: minutes })}
                  class={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    state.settings.checkIntervalMinutes === minutes
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {minutes / 60}h
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <div class="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2">
        <div class="flex gap-1 rounded-md bg-slate-900 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('free_now')}
            class={`rounded px-2.5 py-1 text-xs font-medium ${
              activeTab === 'free_now'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t(locale, 'tabFreeNow')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            class={`rounded px-2.5 py-1 text-xs font-medium ${
              activeTab === 'upcoming'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t(locale, 'tabUpcoming')}
          </button>
        </div>

        <div class="flex gap-1 text-[11px]">
          {(['all', 'pc', 'mobile'] as const).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setPlatformFilter(filter)}
              class={`rounded px-2 py-0.5 font-medium ${
                platformFilter === filter
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {filter === 'all'
                ? t(locale, 'filterAll')
                : filter === 'pc'
                  ? t(locale, 'filterPc')
                  : t(locale, 'filterMobile')}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'free_now' && unclaimedFreeNow.length > 0 && (
        <div class="flex items-center justify-between gap-2 border-b border-slate-800/70 bg-slate-900/50 px-3.5 py-1.5">
          <button
            type="button"
            onClick={handleClaimAllUnclaimed}
            class="w-full rounded bg-sky-600/90 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-500"
          >
            {t(locale, 'claimAll', { count: unclaimedFreeNow.length })}
          </button>
        </div>
      )}

      {state?.settings.includeMobile && !state.catalog.mobileAvailable && (
        <div class="flex items-center justify-between gap-2 border-b border-amber-900/50 bg-amber-950/40 px-3.5 py-1.5 text-[11px] text-amber-200">
          <span>{t(locale, 'mobileFallbackNote')}</span>
          <button
            type="button"
            onClick={() =>
              void browser.tabs.create({ url: 'https://store.epicgames.com/en-US/mobile' })
            }
            class="shrink-0 rounded bg-amber-900/60 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-800/70"
          >
            {t(locale, 'openEpicMobile')}
          </button>
        </div>
      )}

      <main class="flex-1 space-y-2.5 overflow-y-auto p-3">
        {visibleGames.length === 0 ? (
          <p class="py-12 text-center text-xs text-slate-400">
            {activeTab === 'free_now' ? t(locale, 'emptyFreeNow') : t(locale, 'emptyUpcoming')}
          </p>
        ) : (
          visibleGames.map((game) => {
            const isClaimed = claimedSet.has(game.id);
            const isIgnored = ignoredSet.has(game.id);
            const countdownTarget = game.status === 'free_now' ? game.endDate : game.startDate;
            const countdown = formatCountdown(countdownTarget, game.status, nowMs, locale);

            return (
              <article
                key={game.id}
                class={`overflow-hidden rounded-lg border border-slate-800 bg-slate-900/80 ${
                  isIgnored ? 'opacity-55' : ''
                }`}
              >
                <div class="flex gap-3 p-2.5">
                  {game.imageUrl ? (
                    <img
                      src={game.imageUrl}
                      alt={game.title}
                      loading="lazy"
                      decoding="async"
                      class="h-16 w-24 shrink-0 rounded bg-slate-800 object-cover"
                    />
                  ) : (
                    <div class="flex h-16 w-24 shrink-0 items-center justify-center rounded bg-slate-800 text-[10px] text-slate-500">
                      EG
                    </div>
                  )}

                  <div class="min-w-0 flex-1">
                    <div class="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenGame(game)}
                        title={t(locale, 'claimOnEpic')}
                        class="truncate text-left text-xs font-semibold text-white hover:text-sky-300"
                      >
                        {game.title}
                      </button>
                      <span
                        class={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          game.platform === 'pc'
                            ? 'bg-sky-950 text-sky-300'
                            : 'bg-emerald-950 text-emerald-300'
                        }`}
                      >
                        {game.platform}
                      </span>
                    </div>

                    <p class="mt-0.5 text-[11px] text-slate-400">
                      {countdown}
                      {game.originalPrice ? ` · ${game.originalPrice}` : ''}
                    </p>

                    <div class="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          game.status === 'free_now' ? handleClaimGame(game) : handleOpenGame(game)
                        }
                        class="rounded bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                      >
                        {game.status === 'free_now'
                          ? t(locale, 'claimNow')
                          : t(locale, 'claimOnEpic')}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleClaimState(game.id, isClaimed ? 'unclaimed' : 'claimed')
                        }
                        class={`rounded px-2 py-1 text-[11px] font-medium ${
                          isClaimed
                            ? 'bg-emerald-800 text-emerald-100'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {isClaimed ? t(locale, 'claimed') : t(locale, 'markClaimed')}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleClaimState(game.id, isIgnored ? 'unclaimed' : 'ignored')
                        }
                        class="rounded bg-slate-800/80 px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-700 hover:text-slate-200"
                      >
                        {isIgnored ? t(locale, 'restore') : t(locale, 'ignore')}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}

        {hiddenIgnoredCount > 0 && (
          <div class="flex items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
            <span>{t(locale, 'ignoredHidden', { count: hiddenIgnoredCount })}</span>
            <button
              type="button"
              onClick={() => void handleUpdateSettings({ showIgnored: true })}
              class="font-semibold text-sky-400 hover:text-sky-300"
            >
              {t(locale, 'show')}
            </button>
          </div>
        )}
      </main>

      <footer class="flex items-center justify-between border-t border-slate-800 px-3.5 py-1.5 text-[10px] text-slate-500">
        <span>
          {state?.catalog.lastCheckedAt
            ? t(locale, 'lastUpdated', {
                time: new Date(state.catalog.lastCheckedAt).toLocaleTimeString(locale, {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })
            : t(locale, 'neverUpdated')}
        </span>
        {state?.epicSession === 'signed_in' ? (
          <span class="inline-flex items-center gap-1 rounded bg-emerald-950/80 px-1.5 py-0.5 font-medium text-emerald-300">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {t(locale, 'signedInEpic')}
          </span>
        ) : (
          <button
            type="button"
            onClick={handleOpenSignIn}
            class="font-medium text-slate-300 hover:text-sky-400"
          >
            {t(locale, 'signInEpic')}
          </button>
        )}
      </footer>
    </div>
  );
}
