import { trackGa4Event } from './ga4.js';
import { isAnalyticsQaSession, setAnalyticsAudience } from './analyticsAudience.js';
import { supabase } from './supabaseClient.js';

const origin = 'https://joonq-ducatist.github.io';
const steps = new Set(['opened', 'selected', 'share_requested', 'share_handoff', 'friend_opened', 'site_clicked']);
const locales = new Set(['ko', 'en', 'zh', 'es']);
const channels = new Set(['threads', 'tumblr', 'pinterest', 'github', 'bluesky', 'medium', 'reddit']);

async function classify() {
  if (!supabase || isAnalyticsQaSession() || !await document.hasStorageAccess?.()) return false;
  const session = await supabase.auth.getSession();
  if (session.error) return false;
  const id = session.data.session?.user.id;
  if (!id) {
    setAnalyticsAudience({ ready: true });
    return true;
  }
  const { data, error } = await supabase.from('profiles').select('role,handle').eq('id', id).maybeSingle();
  if (error || !data?.role || !data.handle) return false;
  setAnalyticsAudience({ ready: true, profile: data });
  return true;
}

if (window.parent !== window && document.referrer.startsWith(origin + '/')) {
  const ready = classify().catch(() => false);
  const sent = new Set();
  window.addEventListener('message', async event => {
    if (event.origin !== origin || event.source !== window.parent) return;
    const { step, locale, channel } = event.data ?? {};
    if (!steps.has(step) || !locales.has(locale) || !channels.has(channel) || sent.has(step)) return;
    sent.add(step);
    if (await ready) trackGa4Event('external_profile_' + step, { locale, ratingType: 'profile', channel });
  });
  window.parent.postMessage('profile-metrics-ready', origin);
}
