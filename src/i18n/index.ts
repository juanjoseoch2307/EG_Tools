import type { Locale } from '../types/game';

const MESSAGES = {
  en: {
    appTitle: 'EG Tools',
    unofficialDisclaimer: 'Unofficial extension. Not affiliated with Epic Games.',
    tabFreeNow: 'Free Now',
    tabUpcoming: 'Upcoming',
    filterAll: 'All',
    filterPc: 'PC',
    filterMobile: 'Mobile',
    refresh: 'Refresh',
    refreshing: 'Refreshing...',
    claimNow: 'Claim',
    claimAll: 'Claim all ({count})',
    claimOnEpic: 'Open on Epic',
    markClaimed: 'Mark claimed',
    claimed: 'Claimed',
    ignore: 'Ignore',
    restore: 'Restore',
    emptyFreeNow: 'No free games found right now.',
    emptyUpcoming: 'No upcoming free games announced yet.',
    endsIn: 'Ends in {time}',
    startsIn: 'Starts in {time}',
    expired: 'Ended',
    liveNow: 'Live now',
    lastUpdated: 'Updated {time}',
    neverUpdated: 'Not synced yet',
    mobileFallbackNote: 'Epic Mobile feed is currently unavailable; showing PC games.',
    openEpicMobile: 'Open Epic Mobile',
    openAllUnclaimed: 'Open unclaimed ({count})',
    signInEpic: 'Epic Sign In',
    signedInEpic: 'Epic: Signed in',
    settings: 'Settings',
    settingsNotifications: 'New free game notifications',
    settingsIncludeMobile: 'Check Epic Games Mobile feed',
    settingsShowIgnored: 'Show ignored games',
    settingsInterval: 'Check interval',
    ignoredHidden: '{count} ignored hidden',
    show: 'Show',
    notificationTitle: 'New free game on Epic Games!',
    notificationTitlePlural: '{count} new free games on Epic Games!',
    notificationBody: '{titles}',
    helperLabel: 'EG Tools Helper',
    helperOpenCheckout: 'Find Get button',
    helperSignIn: 'Sign in on Epic',
    helperMarkClaimed: 'Mark as claimed',
    helperClaimed: 'Marked claimed',
    helperInLibrary: 'In Library ✓',
    helperDismiss: 'Close',
  },
  es: {
    appTitle: 'EG Tools',
    unofficialDisclaimer: 'Extensión no oficial. Sin afiliación con Epic Games.',
    tabFreeNow: 'Gratis ahora',
    tabUpcoming: 'Próximos',
    filterAll: 'Todos',
    filterPc: 'PC',
    filterMobile: 'Móvil',
    refresh: 'Actualizar',
    refreshing: 'Actualizando...',
    claimNow: 'Canjear',
    claimAll: 'Canjear todos ({count})',
    claimOnEpic: 'Abrir en Epic',
    markClaimed: 'Marcar canjeado',
    claimed: 'Canjeado',
    ignore: 'Ignorar',
    restore: 'Restaurar',
    emptyFreeNow: 'No se encontraron juegos gratis en este momento.',
    emptyUpcoming: 'Aún no hay próximos juegos gratis anunciados.',
    endsIn: 'Termina en {time}',
    startsIn: 'Empieza en {time}',
    expired: 'Finalizado',
    liveNow: 'Disponible ahora',
    lastUpdated: 'Actualizado {time}',
    neverUpdated: 'Sin sincronizar aún',
    mobileFallbackNote: 'El feed de Epic Mobile no está disponible; mostrando juegos de PC.',
    openEpicMobile: 'Abrir Epic Mobile',
    openAllUnclaimed: 'Abrir sin canjear ({count})',
    signInEpic: 'Iniciar sesión en Epic',
    signedInEpic: 'Epic: Sesión iniciada',
    settings: 'Ajustes',
    settingsNotifications: 'Notificaciones de nuevos juegos gratis',
    settingsIncludeMobile: 'Consultar feed de Epic Games Mobile',
    settingsShowIgnored: 'Mostrar juegos ignorados',
    settingsInterval: 'Frecuencia de revisión',
    ignoredHidden: '{count} ignorado(s) oculto(s)',
    show: 'Mostrar',
    notificationTitle: '¡Nuevo juego gratis en Epic Games!',
    notificationTitlePlural: '¡{count} nuevos juegos gratis en Epic Games!',
    notificationBody: '{titles}',
    helperLabel: 'Asistente EG Tools',
    helperOpenCheckout: 'Ir al botón Obtener',
    helperSignIn: 'Inicia sesión en Epic',
    helperMarkClaimed: 'Marcar canjeado',
    helperClaimed: 'Marcado canjeado',
    helperInLibrary: 'En tu biblioteca ✓',
    helperDismiss: 'Cerrar',
  },
} as const;

export type MessageKey = keyof typeof MESSAGES.en;

export function resolveLocale(input?: string | null): Locale {
  if (!input) return 'en';
  return input.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function t(
  locale: Locale,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  let template: string = MESSAGES[locale][key] ?? MESSAGES.en[key];
  if (!params) return template;
  for (const [paramKey, value] of Object.entries(params)) {
    template = template.replaceAll(`{${paramKey}}`, String(value));
  }
  return template;
}

export function formatDuration(diffMs: number, locale: Locale): string {
  if (diffMs <= 0) {
    return locale === 'es' ? '0m' : '0m';
  }
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)}m`;
}

export function formatCountdown(
  targetIso: string,
  status: 'free_now' | 'upcoming',
  nowMs: number,
  locale: Locale,
): string {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return '';
  }
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return status === 'free_now' ? t(locale, 'expired') : t(locale, 'liveNow');
  }
  const formatted = formatDuration(diffMs, locale);
  return status === 'free_now'
    ? t(locale, 'endsIn', { time: formatted })
    : t(locale, 'startsIn', { time: formatted });
}
