const INTERNAL_HANDLES = new Set(['master', 'facsteam', 'facs_team', 'mia_demo1', 'ethan_demo2', 'chloe_demo3', 'noah_demo4', 'sofia_demo5', 'liam_demo6', 'ava_demo7', 'oliver_demo8', 'grace_demo9', 'lucas_demo10']);
const INTERNAL_KEY = 'facs_analytics_internal_v1';

export function isInternalAnalyticsProfile(profile) {
  const handle = String(profile?.handle ?? '').toLowerCase();
  if (/^qa[.-]|@[^@]+[.]test$/i.test(profile?.email ?? '')) return true;
  return ['admin', 'moderator'].includes(profile?.role) || INTERNAL_HANDLES.has(handle) || handle.startsWith('qa_');
}

export function isAnalyticsQaSession(windowRef = globalThis.window) {
  if (new URLSearchParams(windowRef?.location?.search).get('qa') === '1') return true;
  for (const storage of ['sessionStorage', 'localStorage']) {
    try {
      if (windowRef?.[storage]?.getItem(INTERNAL_KEY) === '1') return true;
    } catch { /* The other storage or authenticated server check may still be available. */ }
  }
  return false;
}

export function setAnalyticsAudience({ ready, profile, windowRef = globalThis.window } = {}) {
  if (!windowRef) return;
  const internal = isInternalAnalyticsProfile(profile) || isAnalyticsQaSession(windowRef);
  if (internal) {
    for (const storage of ['sessionStorage', 'localStorage']) {
      try {
        windowRef[storage]?.setItem(INTERNAL_KEY, '1');
      } catch { /* The authenticated server also excludes internal accounts. */ }
    }
  }
  windowRef.__facsAnalyticsBlocked = !ready || internal;
}
