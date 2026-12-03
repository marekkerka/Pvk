// Úložiště odběrů upozornění a jejich posledních stavů v D1 (tabulky odbery, stavy).
// Rozhraní je malé, aby šlo v testech nahradit pamětí (memoryStore).

const PENDING_TTL_MS = 48 * 3600 * 1000;

function rowToSub(row) {
  return { ...JSON.parse(row.data), id: row.id, token: row.token, channel: row.channel, confirmed: Boolean(row.confirmed), created: row.created };
}

export function d1Store(db) {
  return {
    async listSubs() {
      const { results } = await db.prepare("SELECT * FROM odbery").all();
      return results.map(rowToSub);
    },
    async getSub(id) {
      const row = await db.prepare("SELECT * FROM odbery WHERE id = ?").bind(id).first();
      return row ? rowToSub(row) : null;
    },
    async findByEndpoint(endpoint) {
      const { results } = await db.prepare("SELECT * FROM odbery WHERE endpoint = ?").bind(endpoint).all();
      return results.map(rowToSub);
    },
    async findByEmail(email, hash = null) {
      const { results } = await db
        .prepare("SELECT * FROM odbery WHERE channel = 'email' AND (json_extract(data, '$.email') = ? OR json_extract(data, '$.emailHash') = ?)")
        .bind(email, hash || "")
        .all();
      return results.map(rowToSub);
    },
    async count() {
      const r = await db.prepare("SELECT count(*) AS n, sum(confirmed) AS c FROM odbery").first();
      return { total: r?.n || 0, confirmed: r?.c || 0 };
    },
    async saveSub(sub) {
      const { id, token, channel, confirmed, created, ...rest } = sub;
      await db
        .prepare(
          `INSERT INTO odbery (id, token, channel, endpoint, confirmed, created, data) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET token = excluded.token, channel = excluded.channel, endpoint = excluded.endpoint,
             confirmed = excluded.confirmed, data = excluded.data`,
        )
        .bind(id, token, channel, rest.subscription?.endpoint || null, confirmed ? 1 : 0, created, JSON.stringify(rest))
        .run();
    },
    async deleteSub(id) {
      await db.batch([db.prepare("DELETE FROM odbery WHERE id = ?").bind(id), db.prepare("DELETE FROM stavy WHERE id = ?").bind(id)]);
    },
    async prunePending(now = Date.now()) {
      const limit = new Date(now - PENDING_TTL_MS).toISOString();
      await db.prepare("DELETE FROM odbery WHERE confirmed = 0 AND created < ?").bind(limit).run();
    },
    async loadStates() {
      const { results } = await db.prepare("SELECT id, data FROM stavy").all();
      return Object.fromEntries(results.map((r) => [r.id, JSON.parse(r.data)]));
    },
    /** changed: {[id]: stav}, removed: [id] – zapisuje jen změněné řádky */
    async saveStates(changed, removed = []) {
      const now = new Date().toISOString();
      const stmts = [
        ...Object.entries(changed).map(([id, s]) =>
          db.prepare("INSERT INTO stavy (id, data, updated) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated = excluded.updated").bind(id, JSON.stringify(s), now),
        ),
        ...removed.map((id) => db.prepare("DELETE FROM stavy WHERE id = ?").bind(id)),
      ];
      if (stmts.length) await db.batch(stmts);
    },
  };
}

/** Úložiště v paměti (testy, lokální běh bez D1). */
export function memoryStore(subs = [], states = {}) {
  const S = new Map(subs.map((s) => [s.id, { ...s }]));
  const T = { ...states };
  return {
    _subs: S,
    _states: T,
    async listSubs() {
      return [...S.values()];
    },
    async getSub(id) {
      return S.get(id) || null;
    },
    async findByEndpoint(endpoint) {
      return [...S.values()].filter((s) => s.subscription?.endpoint === endpoint);
    },
    async findByEmail(email, hash = null) {
      return [...S.values()].filter((s) => s.channel === "email" && (s.email === email || (hash && s.emailHash === hash)));
    },
    async count() {
      return { total: S.size, confirmed: [...S.values()].filter((s) => s.confirmed).length };
    },
    async saveSub(sub) {
      S.set(sub.id, { ...sub });
    },
    async deleteSub(id) {
      S.delete(id);
      delete T[id];
    },
    async prunePending() {},
    async loadStates() {
      return { ...T };
    },
    async saveStates(changed, removed = []) {
      Object.assign(T, changed);
      for (const id of removed) delete T[id];
    },
  };
}

export function storeFor(env) {
  return env.DB ? d1Store(env.DB) : null;
}
