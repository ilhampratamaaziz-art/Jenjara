interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const clientCaches = new WeakMap<object, Map<string, CacheEntry<unknown>>>();

function getClientStore(scope: object): Map<string, CacheEntry<unknown>> {
  let store = clientCaches.get(scope);
  if (!store) {
    store = new Map<string, CacheEntry<unknown>>();
    clientCaches.set(scope, store);
  }
  return store;
}

/**
 * Lightweight, client-scoped TTL cache strictly for non-sensitive, rarely changing
 * reference data (e.g., active units, published approval rules).
 * Never cache approval statuses, RBAC assignments, active delegations, or audit logs.
 */
export async function getOrLoadReference<T>(
  scope: object,
  key: string,
  loader: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<T> {
  const store = getClientStore(scope);
  const now = Date.now();
  const cached = store.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const fresh = await loader();
  store.set(key, { value: fresh, expiresAt: now + ttlMs });
  return fresh;
}

export function invalidateReferenceCache(scope: object, prefix?: string): void {
  const store = clientCaches.get(scope);
  if (!store) return;
  if (!prefix) {
    store.clear();
    return;
  }
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      store.delete(k);
    }
  }
}
