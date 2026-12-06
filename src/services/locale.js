export const DEFAULT_LOCALE = 'en';
export const AVAILABLE_LOCALES = ['ko', 'en', 'zh', 'es'];
const LANGUAGE_KEY = 'facs_language';
export const localeHome = locale => locale !== DEFAULT_LOCALE && AVAILABLE_LOCALES.includes(locale) ? `/${locale}/` : '/';
export const localeTag = locale => locale === 'zh' ? 'zh-Hans' : locale;
export const manifestUrl = locale => locale !== DEFAULT_LOCALE && AVAILABLE_LOCALES.includes(locale) ? `/manifest-${locale}.webmanifest` : '/manifest.webmanifest';

export function normalizeLocale(value) {
  if (typeof value !== 'string') return null;
  const language = value.toLowerCase().split('-')[0];
  return AVAILABLE_LOCALES.includes(language) ? language : null;
}

export function rememberLocale(locale, browser = window) {
  if (!AVAILABLE_LOCALES.includes(locale)) return;
  try { browser.localStorage?.setItem(LANGUAGE_KEY, locale); } catch { /* The URL still retains the selection. */ }
}
const PENDING_AUTH_LOCALE_KEY = 'facs_pending_auth_locale';
const PENDING_AUTH_LOCALE_TTL_MS = 30 * 60 * 1000;

export function rememberAuthLocale(locale, browser = window) {
  if (!AVAILABLE_LOCALES.includes(locale)) return;
  const value = JSON.stringify({ locale, expiresAt: Date.now() + PENDING_AUTH_LOCALE_TTL_MS });
  try {
    browser.localStorage?.setItem(PENDING_AUTH_LOCALE_KEY, value);
    return;
  } catch { /* Fall back to tab storage in private browsing. */ }
  try { browser.sessionStorage?.setItem(PENDING_AUTH_LOCALE_KEY, value); } catch { /* Storage can be unavailable in private browsing. */ }
}

function readPendingAuthLocale(browser, consume) {
  if (!/^\/auth\/callback\/?$/.test(browser?.location?.pathname ?? '')) return null;
  for (const storageName of ['localStorage', 'sessionStorage']) {
    try {
      const storage = browser[storageName];
      const saved = JSON.parse(storage?.getItem(PENDING_AUTH_LOCALE_KEY) ?? 'null');
      if (consume) storage?.removeItem(PENDING_AUTH_LOCALE_KEY);
      if (saved?.expiresAt > Date.now() && AVAILABLE_LOCALES.includes(saved?.locale)) return saved.locale;
    } catch { /* Try the other browser storage area. */ }
  }
  return null;
}

export function resolveLocale(search = window.location.search, browser = window, { restoreAuth = true, consumeAuth = true } = {}) {
  const pathname = browser?.location?.pathname ?? '/';
  if (/^\/ko(?:\/|$)/.test(pathname)) return 'ko';
  if (/^\/zh(?:\/|$)/.test(pathname)) return 'zh';
  if (/^\/es(?:\/|$)/.test(pathname)) return 'es';

  // Authentication providers return through this route. Preserve the locale
  // selected before sign-in instead of interpreting the callback path.
  const pendingAuthLocale = restoreAuth ? readPendingAuthLocale(browser, consumeAuth) : null;
  if (pendingAuthLocale) return pendingAuthLocale;

  // Backward compatibility for links already shared with ?locale=...
  const requested = normalizeLocale(new URLSearchParams(search).get('locale'));
  if (requested) return requested;
  try {
    const saved = normalizeLocale(browser?.localStorage?.getItem(LANGUAGE_KEY));
    if (saved) return saved;
  } catch { /* Browser language also works in restricted browsing. */ }
  const navigator = browser?.navigator;
  const preferred = normalizeLocale(navigator?.languages?.[0] ?? navigator?.language);
  if (preferred === 'zh' || preferred === 'es') return preferred;
  return DEFAULT_LOCALE;
}

export function clearPendingAuthLocale(browser = window) {
  if (!/^\/auth\/callback\/?$/.test(browser?.location?.pathname ?? '')) return;
  for (const storageName of ['localStorage', 'sessionStorage']) {
    try { browser[storageName]?.removeItem(PENDING_AUTH_LOCALE_KEY); } catch { /* Storage can be blocked. */ }
  }
}

export function localeUrl(locale, href = window.location.href) {
  const url = new URL(href);
  if (!AVAILABLE_LOCALES.includes(locale)) return `${url.pathname}${url.search}${url.hash}`;

  if (/^\/(?:auth\/callback|feedback)\/?$/.test(url.pathname)) {
    url.searchParams.set('locale', locale);
    return `${url.pathname}${url.search}${url.hash}`;
  }

  const basePath = url.pathname.replace(/^\/(?:ko|zh|es)(?=\/|$)/, '') || '/';
  url.pathname = localeHome(locale).slice(0, -1) + basePath;
  url.searchParams.delete('locale');
  return `${url.pathname}${url.search}${url.hash}`;
}
