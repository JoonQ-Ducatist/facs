import { clients, HOME, json, UUID } from './growthCore.js';
import { digest } from './feedbackRules.js';

export function isSamplePreview(request, input) {
  return process.env.VERCEL_ENV === 'preview' && input.preview === true
    && request.headers.get('origin') === 'https://product-test-git-preview-facs-joonq-ducatist.vercel.app';
}

export async function saveReferralSample(request, input) {
  if ((!isSamplePreview(request, input) && ![HOME, 'https://factsmack.com'].includes(request.headers.get('origin')))
    || request.headers.has('authorization')) return json({ ok: false }, 403);
  const { source, sample, choice, visitor } = input;
  const allowed = source === 'free5' ? sample === 'work'
    : ['ignlab', 'freenosignup'].includes(source) && ['profile-default', 'profile-wide', 'profile-close'].includes(sample);
  if (!allowed || !['yes', 'no'].includes(choice) || typeof visitor !== 'string' || !UUID.test(visitor)) {
    return json({ ok: false }, 400);
  }
  if (input.preview === true || process.env.VERCEL_ENV !== 'production') {
    return json({ ok: true, preview: true });
  }
  const { service } = clients();
  if (!service) throw Error('UNAVAILABLE');
  const address = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const key = digest(process.env.SUPABASE_SERVICE_ROLE_KEY + ':' + new Date().toISOString().slice(0, 10) + ':' + address);
  for (const [scope_key, max_requests] of [['sample:global', 2000], ['sample:' + key, 40]]) {
    const result = await service.rpc('feedback_claim_budget', { scope_key, max_requests });
    if (result.error) throw Error('UNAVAILABLE');
    if (!result.data) return json({ ok: false }, 429);
  }
  const { data, error } = await service.rpc('record_referral_sample', {
    p_sample: sample, p_source: source, p_hash: digest(sample + ':' + visitor), p_choice: choice,
  });
  if (error || !data) throw Error('UNAVAILABLE');
  return json({ ok: true, ...data });
}
