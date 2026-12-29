// Jednoduchá paměťová cache v rámci jednoho isolate Workeru.
// Cache API na *.workers.dev nefunguje, a pro pár uživatelů tohle stačí:
// každý isolate se ptá zdrojů nejvýš jednou za TTL a souběžné požadavky
// čekají na jeden společný fetch.

//
// Promise patří ve Workers požadavku, který ji založil. Když ten skončí dřív, než se načtení dokončí
// (návštěvník odejde), promise se už nikdy nevyřídí, `finally` neproběhne a čekání na ni v jiném
// požadavku skončí chybou. Takové opuštěné načtení se proto pozná a nahradí vlastním (25. 12. 2026:
// /praha/praha-11/ jinak vracela 500, dokud izolát běžel).

/** Po této době se načtení na pozadí bere jako opuštěné (nejdelší běh všech zdrojů byl ~130 s). */
const ABANDONED_MS = 3 * 60 * 1000;

const store = new Map();
const background = [];

/** Promisy obnov běžících na pozadí – index.js je předá ctx.waitUntil(). */
export function drainBackground() {
  return background.splice(0);
}

/** Promise, která má doběhnout i po odpovědi návštěvníkovi (index.js ji předá ctx.waitUntil()). */
export function runInBackground(promise) {
  background.push(Promise.resolve(promise).catch(() => {}));
}

/**
 * @param {string} key
 * @param {number} ttlMs   jak dlouho je hodnota čerstvá
 * @param {number} staleMs jak dlouho smí být vrácena stará hodnota, když obnova selže
 * @param {() => Promise<any>} loader
 * @param {{swrMs?: number, ttlOf?: (value:any) => number}} [opts] swrMs: do tohoto stáří vrať hned starou hodnotu a obnov na pozadí;
 *   ttlOf: čerstvost podle hodnoty (adresa bez mapy Veolie jen 5 min, ADR 0046)
 * @returns {Promise<{value:any, fetchedAt:number, stale:boolean, error?:string}>}
 */
export async function cached(key, ttlMs, staleMs, loader, opts = {}) {
  const now = Date.now();
  let entry = store.get(key);

  const ttl = entry && entry.value !== undefined && opts.ttlOf ? Math.min(ttlMs, opts.ttlOf(entry.value)) : ttlMs;
  if (entry && entry.value !== undefined && now - entry.fetchedAt < ttl) {
    return { value: entry.value, fetchedAt: entry.fetchedAt, stale: false };
  }

  if (opts.swrMs && entry && entry.value !== undefined && now - entry.fetchedAt < opts.swrMs) {
    if (!entry.inflight || now - entry.inflight.startedAt > ABANDONED_MS) {
      background.push(startLoad(entry, loader).promise.catch(() => {}));
    }
    return { value: entry.value, fetchedAt: entry.fetchedAt, stale: false, refreshing: true };
  }

  if (!entry) {
    entry = { value: undefined, fetchedAt: 0, inflight: null };
    store.set(key, entry);
  }

  try {
    for (;;) {
      const load = entry.inflight || startLoad(entry, loader);
      try {
        await load.promise;
        break;
      } catch (err) {
        if (load.done) throw err; // zdroj opravdu selhal
        // opuštěné načtení cizího požadavku: zahodit a načíst znovu (nebo čekat na toho, kdo už začal)
        if (entry.inflight === load) entry.inflight = null;
      }
    }
    return { value: entry.value, fetchedAt: entry.fetchedAt, stale: false };
  } catch (err) {
    if (entry.value !== undefined && Date.now() - entry.fetchedAt < staleMs) {
      return { value: entry.value, fetchedAt: entry.fetchedAt, stale: true, error: entry.error };
    }
    throw err;
  }
}

function startLoad(entry, loader) {
  const load = { promise: null, startedAt: Date.now(), done: false };
  entry.inflight = load;
  load.promise = (async () => {
    try {
      const value = await loader();
      entry.value = value;
      entry.fetchedAt = Date.now();
      entry.error = undefined;
    } catch (err) {
      entry.error = String(err && err.message ? err.message : err);
      throw err;
    } finally {
      load.done = true;
      if (entry.inflight === load) entry.inflight = null;
    }
  })();
  return load;
}

/**
 * Jistič pro služby, na které čeká návštěvník (ADR 0046): po chybě se služba `ms` neptá a run() rovnou selže.
 * Platí v rámci isolate.
 */
export function breaker(ms = 5 * 60 * 1000) {
  let downUntil = 0;
  return {
    up: (now = Date.now()) => now >= downUntil,
    trip: (now = Date.now()) => (downUntil = now + ms),
    reset: () => (downUntil = 0),
    async run(fn) {
      if (Date.now() < downUntil) throw new Error("jistič: služba nedávno neodpověděla");
      try {
        return await fn();
      } catch (err) {
        downUntil = Date.now() + ms;
        throw err;
      }
    },
  };
}
