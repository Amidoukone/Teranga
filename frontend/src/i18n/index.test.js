import i18n, { getStoredLanguage, normalizeLanguage, setLanguage } from './index';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('fr');
});

test('normalizeLanguage reduces locale variants to fr/en and rejects the rest', () => {
  expect(normalizeLanguage('fr-FR')).toBe('fr');
  expect(normalizeLanguage('en-US')).toBe('en');
  expect(normalizeLanguage('EN')).toBe('en');
  expect(normalizeLanguage('es')).toBeNull();
  expect(normalizeLanguage(null)).toBeNull();
});

test('setLanguage switches the active language and persists it', async () => {
  expect(setLanguage('en')).toBe('en');
  await i18n.changeLanguage('en');
  expect(normalizeLanguage(i18n.resolvedLanguage || i18n.language)).toBe('en');
  expect(getStoredLanguage()).toBe('en');

  expect(setLanguage('fr')).toBe('fr');
  await i18n.changeLanguage('fr');
  expect(normalizeLanguage(i18n.resolvedLanguage || i18n.language)).toBe('fr');
  expect(getStoredLanguage()).toBe('fr');
});

test('interpolation substitutes values in both languages', async () => {
  expect(i18n.t('homePage.footer.copyright', { year: 2026 })).toBe(
    '© 2026 <0>Teranga</0> - Tous droits réservés.'
  );
  await i18n.changeLanguage('en');
  expect(i18n.t('homePage.footer.copyright', { year: 2026 })).toBe(
    '© 2026 <0>Teranga</0> - All rights reserved.'
  );
});

test('pluralization resolves the one/other suffixes in both languages', async () => {
  expect(i18n.t('requestWorkspace.results', { count: 1 })).toBe('1 demande');
  expect(i18n.t('requestWorkspace.results', { count: 2 })).toBe('2 demandes');

  await i18n.changeLanguage('en');
  expect(i18n.t('requestWorkspace.results', { count: 1 })).toBe('1 request');
  expect(i18n.t('requestWorkspace.results', { count: 2 })).toBe('2 requests');
});

test('an intentionally empty translation stays empty instead of falling back to the raw key', async () => {
  expect(i18n.t('adminPropertiesPage.list.scopePrefix')).toBe('');
  await i18n.changeLanguage('en');
  expect(i18n.t('adminPropertiesPage.list.scopePrefix')).toBe('');
});
