import { growthRequest } from '../../services/growthApi.js';
import { isAnalyticsQaSession } from '../../services/analyticsAudience.js';
import { trackGa4Event } from '../../services/ga4.js';

const KEY = 'facs_viral_referral_v1';
const TOKEN = /^[a-f0-9]{64}$/;
const WEEK = 7 * 24 * 60 * 60 * 1000;

function referralStorage() { try { return window.localStorage; } catch { return null; } }

function pendingReferral(storage, now) {
  try {
    const value = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (TOKEN.test(value?.claim ?? '') && Number.isFinite(value.expiresAt) && value.expiresAt > now) return value;
    storage?.removeItem(KEY);
  } catch { /* A blocked storage must not prevent an evaluation. */ }
  return null;
}

export function rememberViralReferral(claim, storage = referralStorage(), now = Date.now()) {
  if (!TOKEN.test(claim ?? '') || isAnalyticsQaSession()) return;
  if (pendingReferral(storage, now)) return;
  try { storage?.setItem(KEY, JSON.stringify({ claim, expiresAt: now + WEEK })); } catch { /* Optional attribution. */ }
}

let inFlight = false;
export async function claimViralReferral(locale, storage = referralStorage(), request = growthRequest, track = trackGa4Event) {
  if (isAnalyticsQaSession() || inFlight) return false;
  const pending = pendingReferral(storage, Date.now());
  if (!pending) return false;
  inFlight = true;
  try {
    const result = await request('claim-viral-referral', { claim: pending.claim });
    if (!result?.ok) return false;
    try { storage?.removeItem(KEY); } catch { /* The server claim is idempotent. */ }
    if (result.claimed === true) track('invite_referral_claimed', { locale });
    return result.claimed === true;
  } catch { return false; }
  finally { inFlight = false; }
}
