import {
  classifyEpicActionLabel,
  detectCheckoutCompleted,
  detectEpicSessionStatus,
  detectNeedsSignIn,
  detectOwnedFromActionLabels,
  findMatchingCheckoutGames,
  findMatchingFreeGame,
  isStoreUiLabel,
} from '../src/content/epicPage';
import { t } from '../src/i18n';
import { buildExpressCheckoutUrl, EXPRESS_CHECKOUT_HASH } from '../src/services/checkout';
import { extractOfferFromPageText, resolveOfferBySlug } from '../src/services/epicOfferResolver';
import {
  loadExtensionState,
  saveCatalog,
  saveEpicSession,
  setGameClaimState,
} from '../src/storage/store';
import type { EpicSessionStatus, ExtensionState, FreeGame, Locale } from '../src/types/game';

const HOST_ID = 'eg-tools-helper-host';

interface HelperController {
  gameIds: string[];
  locale: Locale;
  claimed: boolean;
  detectedInLibrary: boolean;
  needsSignIn: boolean;
  manualOverride: boolean;
  updateClaimUi: (claimed: boolean, detectedInLibrary: boolean, needsSignIn?: boolean) => void;
}

interface BrowserNavigationLike {
  addEventListener: (type: string, listener: () => void) => void;
}

let activeController: HelperController | null = null;
let lastEvaluatedPath = '';
let lastSavedSession: EpicSessionStatus | null = null;
let autoCloseScheduled = false;
let pendingTimers: number[] = [];

function maybeAutoCloseExpressWindow(): void {
  if (autoCloseScheduled) return;
  if (window.location.hash !== EXPRESS_CHECKOUT_HASH) return;
  autoCloseScheduled = true;
  window.setTimeout(() => {
    void browser.runtime.sendMessage({ type: 'CLOSE_SENDER_TAB' }).catch(() => {});
  }, 1600);
}

function collectInteractiveElementsWithShadow(): HTMLElement[] {
  const roots: ParentNode[] = [document];
  const visited = new Set<ParentNode>([document]);

  // Shallow traversal for open Shadow DOM navigation components (e.g. <egs-navigation>)
  const inspectForShadowRoots = (root: ParentNode, depth: number) => {
    if (depth > 3) return;
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.id === HOST_ID) continue;
      if (el.shadowRoot && !visited.has(el.shadowRoot)) {
        visited.add(el.shadowRoot);
        roots.push(el.shadowRoot);
        inspectForShadowRoots(el.shadowRoot, depth + 1);
      }
    }
  };

  inspectForShadowRoots(document, 0);

  const controls: HTMLElement[] = [];
  for (const root of roots) {
    for (const el of root.querySelectorAll<HTMLElement>('button, a')) {
      if (el.closest(`#${HOST_ID}`)) continue;
      controls.push(el);
    }
  }
  return controls;
}

function inspectEpicSessionOnPage(): EpicSessionStatus {
  const controls = collectInteractiveElementsWithShadow();
  let hasSignInControl = false;
  let hasAccountControl = false;
  let hasStoreUiLoaded = false;

  for (const el of controls) {
    const text = (el.textContent ?? '').trim();
    const aria = (el.getAttribute('aria-label') ?? '').trim();
    const href = (el.getAttribute('href') ?? '').toLowerCase();
    const testId = (el.getAttribute('data-testid') ?? '').toLowerCase();
    const id = (el.getAttribute('id') ?? '').toLowerCase();

    if (isStoreUiLabel(text) || isStoreUiLabel(aria)) {
      hasStoreUiLoaded = true;
    }

    if (
      classifyEpicActionLabel(text) === 'sign_in' ||
      classifyEpicActionLabel(aria) === 'sign_in' ||
      href.includes('/id/login') ||
      href.includes('/login?')
    ) {
      hasSignInControl = true;
    }

    if (
      href.includes('/account') ||
      href.includes('/id/logout') ||
      id === 'user' ||
      /^(account|cuenta|profile|perfil|sign out|cerrar sesi[oó]n)$/i.test(text) ||
      /(account|cuenta|profile|perfil|user menu|men[uú] de usuario)/i.test(aria) ||
      testId.includes('account') ||
      testId.includes('user-menu') ||
      testId.includes('profile') ||
      el.querySelector('img[alt*="avatar" i]')
    ) {
      hasAccountControl = true;
    }
  }

  return detectEpicSessionStatus({
    hasSignInControl,
    hasAccountControl,
    hasOwnedControl: isPageShowingInLibrary(),
    isOnCheckoutPage: window.location.pathname.toLowerCase().includes('/purchase'),
    hasStoreUiLoaded,
  });
}

async function tryJumpToExpressCheckout(game: FreeGame, state: ExtensionState): Promise<boolean> {
  if (window.location.hash !== EXPRESS_CHECKOUT_HASH) return false;
  if (window.location.pathname.toLowerCase().includes('/purchase')) return false;

  let resolved =
    game.namespace && game.offerId ? { namespace: game.namespace, offerId: game.offerId } : null;

  if (!resolved) {
    const scriptTexts = Array.from(document.querySelectorAll('script')).map(
      (script) => script.textContent ?? '',
    );
    resolved = extractOfferFromPageText(scriptTexts);
  }

  if (!resolved && game.slug) {
    // Runs same-origin inside store.epicgames.com with the real browser session
    resolved = await resolveOfferBySlug(game.slug);
  }

  if (!resolved) return false;

  const enriched: FreeGame = {
    ...game,
    namespace: resolved.namespace,
    offerId: resolved.offerId,
  };

  const nextGames = state.catalog.games.map((g) => (g.id === game.id ? enriched : g));
  await saveCatalog({ ...state.catalog, games: nextGames });

  const expressUrl = buildExpressCheckoutUrl([enriched]);
  if (!expressUrl) return false;

  window.location.replace(expressUrl);
  return true;
}

async function syncEpicSessionStatus(): Promise<EpicSessionStatus> {
  const detected = inspectEpicSessionOnPage();
  if (detected !== 'unknown' && detected !== lastSavedSession) {
    lastSavedSession = detected;
    await saveEpicSession(detected);
  }
  return detected;
}

function clearPendingTimers(): void {
  for (const id of pendingTimers) {
    window.clearTimeout(id);
  }
  pendingTimers = [];
}

function getActionElements(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      'button, a[role="button"], [data-testid="purchase-cta-button"]',
    ),
  );
}

function highlightClaimButton(): void {
  const candidates = getActionElements();
  const target =
    candidates.find((el) => classifyEpicActionLabel(el.textContent ?? '') === 'checkout') ??
    candidates.find((el) => classifyEpicActionLabel(el.textContent ?? '') === 'claim');
  if (!target) return;

  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const prevOutline = target.style.outline;
  const prevOutlineOffset = target.style.outlineOffset;
  target.style.outline = '3px solid #38bdf8';
  target.style.outlineOffset = '3px';
  window.setTimeout(() => {
    target.style.outline = prevOutline;
    target.style.outlineOffset = prevOutlineOffset;
  }, 2400);
}

function getActionLabels(): string[] {
  return getActionElements().map((el) => el.textContent ?? '');
}

function isPageShowingInLibrary(): boolean {
  if (detectOwnedFromActionLabels(getActionLabels())) {
    return true;
  }
  const headingTexts = Array.from(
    document.querySelectorAll<HTMLElement>('h1, h2, h3, [role="alert"], [role="status"]'),
  ).map((el) => el.textContent ?? '');
  return detectCheckoutCompleted(headingTexts);
}

function isPageNeedingSignIn(): boolean {
  return detectNeedsSignIn(getActionLabels());
}

function highlightSignInButton(): void {
  const target = getActionElements().find(
    (el) => classifyEpicActionLabel(el.textContent ?? '') === 'sign_in',
  );
  if (!target) {
    window.location.href = 'https://www.epicgames.com/id/login';
    return;
  }
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const prevOutline = target.style.outline;
  const prevOutlineOffset = target.style.outlineOffset;
  target.style.outline = '3px solid #f59e0b';
  target.style.outlineOffset = '3px';
  window.setTimeout(() => {
    target.style.outline = prevOutline;
    target.style.outlineOffset = prevOutlineOffset;
  }, 2400);
}

function removeHelper(): void {
  clearPendingTimers();
  activeController = null;
  document.getElementById(HOST_ID)?.remove();
}

async function markGamesClaimState(
  gameIds: string[],
  next: 'claimed' | 'unclaimed',
): Promise<void> {
  for (const id of gameIds) {
    await setGameClaimState(id, next);
  }
  await browser.runtime.sendMessage({ type: 'UPDATE_BADGE' }).catch(() => {});
}

function renderHelper(
  gameIds: string[],
  isClaimed: boolean,
  detectedInLibrary: boolean,
  needsSignIn: boolean,
  locale: Locale,
): HelperController {
  removeHelper();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.position = 'fixed';
  host.style.right = '16px';
  host.style.bottom = '16px';
  host.style.zIndex = '2147483647';

  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .bar {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #12151c;
      color: #f8fafc;
      border: 1px solid #2b3240;
      border-radius: 10px;
      padding: 8px 12px;
      font: 500 12px/1.3 system-ui, -apple-system, sans-serif;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .tag {
      color: #38bdf8;
      font-weight: 700;
      white-space: nowrap;
    }
    button {
      border: 0;
      border-radius: 6px;
      padding: 5px 9px;
      font: 600 12px/1 system-ui, -apple-system, sans-serif;
      cursor: pointer;
    }
    .primary {
      background: #0078f2;
      color: #ffffff;
    }
    .warn {
      background: #b45309;
      color: #fef3c7;
    }
    .secondary {
      background: #232a36;
      color: #e2e8f0;
    }
    .secondary.done {
      background: #166534;
      color: #dcfce7;
    }
    .close {
      background: transparent;
      color: #94a3b8;
      padding: 4px 6px;
    }
  `;

  const bar = document.createElement('div');
  bar.className = 'bar';

  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = t(locale, 'helperLabel');

  const findBtn = document.createElement('button');
  findBtn.type = 'button';
  findBtn.className = 'primary';
  findBtn.textContent = t(locale, 'helperOpenCheckout');
  findBtn.addEventListener('click', () => {
    highlightClaimButton();
  });

  const signInBtn = document.createElement('button');
  signInBtn.type = 'button';
  signInBtn.className = 'warn';
  signInBtn.textContent = t(locale, 'helperSignIn');
  signInBtn.addEventListener('click', () => {
    highlightSignInButton();
  });

  const claimBtn = document.createElement('button');
  claimBtn.type = 'button';

  const controller: HelperController = {
    gameIds,
    locale,
    claimed: isClaimed,
    detectedInLibrary,
    needsSignIn,
    manualOverride: false,
    updateClaimUi(nextClaimed: boolean, nextInLibrary: boolean, nextNeedsSignIn?: boolean) {
      controller.claimed = nextClaimed;
      controller.detectedInLibrary = nextInLibrary;
      if (nextNeedsSignIn !== undefined) {
        controller.needsSignIn = nextNeedsSignIn;
      }
      claimBtn.className = nextClaimed ? 'secondary done' : 'secondary';
      if (nextClaimed && nextInLibrary) {
        claimBtn.textContent = t(locale, 'helperInLibrary');
      } else if (nextClaimed) {
        claimBtn.textContent = t(locale, 'helperClaimed');
      } else {
        claimBtn.textContent = t(locale, 'helperMarkClaimed');
      }
      findBtn.style.display = nextInLibrary ? 'none' : '';
      signInBtn.style.display = !nextInLibrary && controller.needsSignIn ? '' : 'none';
    },
  };

  controller.updateClaimUi(isClaimed, detectedInLibrary, needsSignIn);

  claimBtn.addEventListener('click', () => {
    controller.manualOverride = true;
    const nextClaimed = !controller.claimed;
    controller.updateClaimUi(nextClaimed, nextClaimed && controller.detectedInLibrary);
    void markGamesClaimState(controller.gameIds, nextClaimed ? 'claimed' : 'unclaimed');
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'close';
  closeBtn.setAttribute('aria-label', t(locale, 'helperDismiss'));
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', removeHelper);

  bar.append(tag, signInBtn, findBtn, claimBtn, closeBtn);
  shadow.append(style, bar);
  document.documentElement.append(host);

  activeController = controller;
  return controller;
}

async function syncOwnershipIfDetected(controller: HelperController): Promise<void> {
  if (controller !== activeController || controller.manualOverride) return;
  await syncEpicSessionStatus();
  const inLibrary = isPageShowingInLibrary();
  const needsSignIn = !inLibrary && isPageNeedingSignIn();
  if (!inLibrary) {
    if (needsSignIn !== controller.needsSignIn) {
      controller.updateClaimUi(controller.claimed, false, needsSignIn);
    }
    return;
  }

  if (!controller.claimed) {
    await markGamesClaimState(controller.gameIds, 'claimed');
  }
  controller.updateClaimUi(true, true, false);
  maybeAutoCloseExpressWindow();
}

function scheduleBoundedOwnershipChecks(controller: HelperController): void {
  clearPendingTimers();
  for (const delayMs of [800, 2500]) {
    const id = window.setTimeout(() => {
      void syncOwnershipIfDetected(controller).catch(() => {});
    }, delayMs);
    pendingTimers.push(id);
  }
}

async function evaluateCurrentPage(force = false): Promise<void> {
  await syncEpicSessionStatus();

  const currentLocation = `${window.location.pathname}${window.location.search}`;
  if (!force && currentLocation === lastEvaluatedPath) {
    // Still check if an already-open page transitioned to "In Library" or order confirmation
    if (activeController && !activeController.claimed && !activeController.manualOverride) {
      await syncOwnershipIfDetected(activeController);
    }
    return;
  }

  lastEvaluatedPath = currentLocation;
  const state = await loadExtensionState();
  const productMatch = findMatchingFreeGame(state.catalog.games, window.location.pathname);
  const checkoutMatches = productMatch
    ? [productMatch]
    : findMatchingCheckoutGames(
        state.catalog.games,
        window.location.pathname,
        window.location.search,
      );

  if (checkoutMatches.length === 0) {
    removeHelper();
    // Re-check twice after SPA hydration on non-game pages (e.g. /free-games)
    for (const delayMs of [1200, 3000]) {
      window.setTimeout(() => {
        void syncEpicSessionStatus().catch(() => {});
      }, delayMs);
    }
    return;
  }

  const matchedIds = checkoutMatches.map((game) => game.id);
  const alreadyInLibrary = isPageShowingInLibrary();
  const needsSignIn = !alreadyInLibrary && isPageNeedingSignIn();
  let isClaimed = matchedIds.every((id) => state.claimedIds.includes(id));
  if (alreadyInLibrary && !isClaimed) {
    await markGamesClaimState(matchedIds, 'claimed');
    isClaimed = true;
  }
  if (alreadyInLibrary) {
    maybeAutoCloseExpressWindow();
  } else if (productMatch && !needsSignIn) {
    const redirected = await tryJumpToExpressCheckout(productMatch, state);
    if (redirected) return;
  }

  const controller = renderHelper(
    matchedIds,
    isClaimed,
    alreadyInLibrary,
    needsSignIn,
    state.settings.locale,
  );
  if (!alreadyInLibrary) {
    scheduleBoundedOwnershipChecks(controller);
  }
}

export default defineContentScript({
  matches: ['https://store.epicgames.com/*'],
  runAt: 'document_idle',
  main() {
    void evaluateCurrentPage(true).catch(() => {});

    const onPossibleNavigation = () => {
      void evaluateCurrentPage(false).catch(() => {});
    };

    window.addEventListener('popstate', onPossibleNavigation);
    window.addEventListener('hashchange', onPossibleNavigation);

    // Chromium native Navigation API handles SPA transitions without polling or observers
    const nav = (window as unknown as { navigation?: BrowserNavigationLike }).navigation;
    nav?.addEventListener('navigatesuccess', onPossibleNavigation);

    // Lightweight fallback for Firefox SPA clicks and post-checkout button state updates
    let clickCheckTimer: number | null = null;
    document.addEventListener(
      'click',
      () => {
        if (clickCheckTimer !== null) {
          window.clearTimeout(clickCheckTimer);
        }
        clickCheckTimer = window.setTimeout(() => {
          clickCheckTimer = null;
          onPossibleNavigation();
        }, 350);
      },
      { passive: true },
    );
  },
});
