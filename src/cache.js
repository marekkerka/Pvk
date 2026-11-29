// Jednoduchá paměťová cache v rámci jednoho isolate Workeru.
// Cache API na *.workers.dev nefunguje, a pro pár uživatelů tohle stačí:
// každý isolate se ptá zdrojů nejvýš jednou za TTL a souběžné požadavky
// čekají na jeden společný fetch.

const store = new Map();

/**
 * @param {string} key
 * @param {number} ttlMs   jak dlouho je hodnota čerstvá
 * @param {number} staleMs jak dlouho smí být vrácena stará hodnota, když obnova selže
 * @param {() => Promise<any>} loader
 * @returns {Promise<{value:any, fetchedAt:number, stale:boolean, error?:string}>}
 */
export async function cached(key, ttlMs, staleMs, loader) {
  const now = Date.now();
  let entry = store.get(key);

  if (entry && entry.value !== undefined && now - entry.fetchedAt < ttlMs) {
    return { value: entry.value, fetchedAt: entry.fetchedAt, stale: false };
  }

  if (!entry) {
    entry = { value: undefined, fetchedAt: 0, inflight: null };
    store.set(key, entry);
  }

  if (!entry.inflight) {
    entry.inflight = (async () => {
      try {
        const value = await loader();
        entry.value = value;
        entry.fetchedAt = Date.now();
        entry.error = undefined;
      } catch (err) {
        entry.error = String(err && err.message ? err.message : err);
        throw err;
      } finally {
        entry.inflight = null;
      }
    })();
  }

  try {
    await entry.inflight;
    return { value: entry.value, fetchedAt: entry.fetchedAt, stale: false };
  } catch (err) {
    if (entry.value !== undefined && Date.now() - entry.fetchedAt < staleMs) {
      return { value: entry.value, fetchedAt: entry.fetchedAt, stale: true, error: entry.error };
    }
    throw err;
  }
}
