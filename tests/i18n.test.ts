import { describe, expect, it } from 'vitest';
import { formatCountdown, resolveLocale, t } from '../src/i18n';

describe('i18n and countdown formatting', () => {
  it('resolves Spanish and defaults to English', () => {
    expect(resolveLocale('es-MX')).toBe('es');
    expect(resolveLocale('ES')).toBe('es');
    expect(resolveLocale('en-US')).toBe('en');
    expect(resolveLocale('fr-FR')).toBe('en');
    expect(resolveLocale(undefined)).toBe('en');
  });

  it('interpolates parameters in English and Spanish', () => {
    expect(t('en', 'endsIn', { time: '2d 4h' })).toBe('Ends in 2d 4h');
    expect(t('es', 'endsIn', { time: '2d 4h' })).toBe('Termina en 2d 4h');
  });

  it('formats active and expired countdowns', () => {
    const nowMs = Date.parse('2026-12-19T12:00:00.000Z');
    expect(formatCountdown('2026-12-21T16:00:00.000Z', 'free_now', nowMs, 'en')).toBe(
      'Ends in 2d 4h',
    );
    expect(formatCountdown('2026-12-19T11:00:00.000Z', 'free_now', nowMs, 'es')).toBe('Finalizado');
    expect(formatCountdown('2026-12-19T14:30:00.000Z', 'upcoming', nowMs, 'es')).toBe(
      'Empieza en 2h 30m',
    );
  });
});
