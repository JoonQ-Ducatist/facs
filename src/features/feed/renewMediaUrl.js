import { supabase } from '../../services/supabaseClient.js';

import { signedMediaUrl } from '../../services/mediaUrls.js';

/** Refresh only the failed asset through the existing member's Storage policy. */
export async function renewMediaUrl(storagePath, client = supabase) {
  if (!client || typeof storagePath !== 'string' || !storagePath) return null;
  try {
    return await signedMediaUrl(client, storagePath, { renew: true });
  } catch { return null; }
}
