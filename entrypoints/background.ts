import { t } from '../src/i18n';
import { fetchCatalog } from '../src/services/catalog';
import { loadExtensionState, saveCatalog, saveNotifiedIds } from '../src/storage/store';
import type { ExtensionState, FreeGame } from '../src/types/game';

const ALARM_NAME = 'eg-tools-sync-free-games';

function getUnclaimedFreeNow(state: ExtensionState): FreeGame[] {
  const claimed = new Set(state.claimedIds);
  const ignored = new Set(state.ignoredIds);
  return state.catalog.games.filter(
    (game) => game.status === 'free_now' && !claimed.has(game.id) && !ignored.has(game.id),
  );
}

async function updateBadge(state: ExtensionState): Promise<void> {
  const count = getUnclaimedFreeNow(state).length;
  await browser.action.setBadgeText({ text: count > 0 ? String(count) : '' });
  await browser.action.setBadgeBackgroundColor({ color: '#0078f2' });
}

async function maybeNotify(state: ExtensionState, newlyFree: FreeGame[]): Promise<void> {
  if (!state.settings.notificationsEnabled || newlyFree.length === 0) return;

  const locale = state.settings.locale;
  const title =
    newlyFree.length === 1
      ? t(locale, 'notificationTitle')
      : t(locale, 'notificationTitlePlural', { count: newlyFree.length });

  const titles = newlyFree.map((game) => game.title).join(', ');

  await browser.notifications.create(`eg-tools-${Date.now()}`, {
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title,
    message: t(locale, 'notificationBody', { titles }),
  });
}

async function syncCatalog(): Promise<ExtensionState> {
  const current = await loadExtensionState();
  const catalog = await fetchCatalog({
    includeMobile: current.settings.includeMobile,
  });

  await saveCatalog(catalog);

  const nextState: ExtensionState = {
    ...current,
    catalog,
  };

  const notifiedSet = new Set(current.notifiedIds);
  const claimedSet = new Set(current.claimedIds);
  const ignoredSet = new Set(current.ignoredIds);

  const newlyFree = catalog.games.filter(
    (game) =>
      game.status === 'free_now' &&
      !notifiedSet.has(game.id) &&
      !claimedSet.has(game.id) &&
      !ignoredSet.has(game.id),
  );

  if (newlyFree.length > 0) {
    await maybeNotify(nextState, newlyFree);
    const updatedNotified = [...current.notifiedIds, ...newlyFree.map((game) => game.id)];
    await saveNotifiedIds(updatedNotified);
    nextState.notifiedIds = updatedNotified;
  }

  await updateBadge(nextState);
  return nextState;
}

async function ensureAlarm(periodInMinutes: number): Promise<void> {
  const existing = await browser.alarms.get(ALARM_NAME);
  if (!existing || existing.periodInMinutes !== periodInMinutes) {
    await browser.alarms.create(ALARM_NAME, {
      periodInMinutes: Math.max(30, periodInMinutes),
    });
  }
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    void loadExtensionState()
      .then((state) => ensureAlarm(state.settings.checkIntervalMinutes))
      .then(() => syncCatalog())
      .catch(() => {});
  });

  browser.runtime.onStartup.addListener(() => {
    void loadExtensionState()
      .then(async (state) => {
        await ensureAlarm(state.settings.checkIntervalMinutes);
        await updateBadge(state);
      })
      .catch(() => {});
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) {
      void syncCatalog().catch(() => {});
    }
  });

  browser.notifications.onClicked.addListener(() => {
    void browser.tabs.create({
      url: 'https://store.epicgames.com/en-US/free-games',
    });
  });

  browser.runtime.onMessage.addListener((message: unknown, sender) => {
    if (typeof message !== 'object' || message === null || !('type' in message)) {
      return undefined;
    }

    const msg = message as { type: string };
    if (msg.type === 'REFRESH_CATALOG') {
      return syncCatalog();
    }

    if (msg.type === 'UPDATE_BADGE') {
      return loadExtensionState().then((state) => updateBadge(state));
    }

    if (msg.type === 'UPDATE_SETTINGS') {
      return loadExtensionState().then((state) => ensureAlarm(state.settings.checkIntervalMinutes));
    }

    if (msg.type === 'CLOSE_SENDER_TAB' && sender.tab?.id !== undefined) {
      return browser.tabs.remove(sender.tab.id).catch(() => {});
    }

    return undefined;
  });
});
