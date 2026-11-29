-- Odběry upozornění (push, e-mail, ntfy) a jejich poslední stav – dřív v KV (limit 1000 zápisů/den).
CREATE TABLE IF NOT EXISTS odbery (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  channel TEXT NOT NULL,      -- push / email / ntfy
  endpoint TEXT,              -- push: adresa push služby (pro dohledání duplicit)
  confirmed INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL,
  data TEXT NOT NULL          -- celý odběr jako JSON (nazev, lat, lon, origin, subscription, email, topic…)
);
CREATE INDEX IF NOT EXISTS odbery_endpoint ON odbery (endpoint);

CREATE TABLE IF NOT EXISTS stavy (
  id TEXT PRIMARY KEY,        -- id odběru
  data TEXT NOT NULL,         -- výsledek computeState() z posledního běhu
  updated TEXT NOT NULL
);
