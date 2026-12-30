// Only reuse URLs in memory for the same client and signed-in account.
const sessions = new WeakMap();
const reuseMs = 5 * 60_000;

export function resetMediaUrls(client) {
  sessions.delete(client);
}

export async function signedMediaUrl(client, path, { renew = false } = {}) {
  let entries = sessions.get(client);
  if (!entries) {
    entries = new Map();
    sessions.set(client, entries);
  }
  const now = Date.now();
  const previous = entries.get(path);
  if (!renew && previous && previous.expires > now) return previous.request;
  for (const [key, entry] of entries) {
    if (entry.expires <= now) entries.delete(key);
  }
  if (entries.size >= 200) entries.delete(entries.keys().next().value);
  const request = client.storage.from('facs-media').createSignedUrl(path, 3600)
    .then(({ data, error }) => error ? null : data?.signedUrl ?? null)
    .catch(() => null);
  entries.set(path, { request, expires: now + reuseMs });
  const url = await request;
  if (!url && entries.get(path)?.request === request) entries.delete(path);
  return url;
}
