import { t } from '../src/i18n';
import { loadExtensionState, setGameClaimState } from '../src/storage/store';
import type { FreeGame, Locale } from '../src/types/game';

const HOST_ID = 'eg-tools-helper-host';

function findMatchingFreeGame(games: FreeGame[], pathname: string): FreeGame | null {
  const normalizedPath = pathname.toLowerCase();
  for (const game of games) {
    if (game.status !== 'free_now' || !game.slug) continue;
    const slug = game.slug.toLowerCase();
    if (normalizedPath.endsWith(`/${slug}`) || normalizedPath.includes(`/${slug}/`)) {
      return game;
    }
  }
  return null;
}

function highlightClaimButton(): void {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>('button, a[role="button"]'));
  const matcher = /^(get|obtener|place order|realizar pedido)$/i;
  const target = candidates.find((el) => matcher.test((el.textContent ?? '').trim()));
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

function removeHelper(): void {
  document.getElementById(HOST_ID)?.remove();
}

function renderHelper(game: FreeGame, isClaimed: boolean, locale: Locale): void {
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

  let claimed = isClaimed;
  const claimBtn = document.createElement('button');
  claimBtn.type = 'button';
  claimBtn.className = claimed ? 'secondary done' : 'secondary';
  claimBtn.textContent = claimed ? t(locale, 'helperClaimed') : t(locale, 'helperMarkClaimed');

  claimBtn.addEventListener('click', () => {
    claimed = !claimed;
    claimBtn.className = claimed ? 'secondary done' : 'secondary';
    claimBtn.textContent = claimed ? t(locale, 'helperClaimed') : t(locale, 'helperMarkClaimed');
    void setGameClaimState(game.id, claimed ? 'claimed' : 'unclaimed').then(() =>
      browser.runtime.sendMessage({ type: 'UPDATE_BADGE' }),
    );
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'close';
  closeBtn.setAttribute('aria-label', t(locale, 'helperDismiss'));
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', removeHelper);

  bar.append(tag, findBtn, claimBtn, closeBtn);
  shadow.append(style, bar);
  document.documentElement.append(host);
}

async function evaluateCurrentPage(): Promise<void> {
  const state = await loadExtensionState();
  const match = findMatchingFreeGame(state.catalog.games, window.location.pathname);
  if (!match) {
    removeHelper();
    return;
  }
  const isClaimed = state.claimedIds.includes(match.id);
  renderHelper(match, isClaimed, state.settings.locale);
}

export default defineContentScript({
  matches: ['https://store.epicgames.com/*'],
  runAt: 'document_idle',
  main() {
    void evaluateCurrentPage().catch(() => {});
    window.addEventListener('popstate', () => {
      void evaluateCurrentPage().catch(() => {});
    });
  },
});
