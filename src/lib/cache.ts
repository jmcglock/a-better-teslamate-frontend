/** Simple process-local TTL cache for read-mostly TeslaMate data. */

type Entry = { value: unknown; expires: number };

// Startup warm-up is bundled apart from the pages, so share one cache through globalThis.
const g = globalThis as unknown as {
  teslamateCache?: { store: Map<string, Entry>; inflight: Map<string, Promise<unknown>> };
};
const { store, inflight } = (g.teslamateCache ??= { store: new Map(), inflight: new Map() });
/** Bumped on a full clear so a query that started earlier cannot refill the cache. */
let epoch = 0;

type CacheOptions = {
  /** Serve an expired value for up to this long while one background refresh runs. */
  staleMs?: number;
};

export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  { staleMs = 0 }: CacheOptions = {},
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit) {
    if (hit.expires > now) return hit.value as T;
    if (hit.expires + staleMs > now) {
      if (!inflight.has(key)) {
        load(key, ttlMs, fn).catch((err) => {
          console.error(`cache refresh failed for ${key}`, err instanceof Error ? err.message : err);
        });
      }
      return hit.value as T;
    }
    store.delete(key);
  }

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  return load(key, ttlMs, fn);
}

function load<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const ticket = epoch;
  const promise = fn()
    .then((value) => {
      if (ticket === epoch) store.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

export function cacheClear(prefix?: string): void {
  if (!prefix) {
    epoch += 1;
    inflight.clear();
    store.clear();
    return;
  }
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) store.delete(k);
  }
}
