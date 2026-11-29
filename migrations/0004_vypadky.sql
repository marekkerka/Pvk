-- Jednotný model výpadků (všechny služby a poskytovatelé) – podklad pro články, upozornění a statistiky.
-- Jeden řádek = jeden výpadek; uid = "<poskytovatel>:<id ve zdroji>" je stabilní napříč běhy.
CREATE TABLE IF NOT EXISTS vypadky (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,          -- pvk, veolia-scv, cez, pre, …
  utility TEXT NOT NULL,           -- voda / elektrina / plyn / teplo / jine
  kind TEXT NOT NULL,              -- porucha / planovana / kvalita (zákal, nepitná voda)
  status TEXT NOT NULL,            -- probiha / planovana / ukoncena / zrusena
  place TEXT,                      -- popisek místa („Dudkova, Bechyňská · Praha“)
  obec TEXT,
  cast_obce TEXT,
  mestska_cast TEXT,
  streets TEXT,                    -- JSON pole ulic
  addresses_count INTEGER NOT NULL DEFAULT 0,
  lat REAL,
  lon REAL,
  start TEXT,                      -- začátek (místní čas YYYY-MM-DDTHH:MM, jak ho uvádí zdroj)
  end_est TEXT,                    -- předpokládaný/plánovaný konec (místní čas)
  ended_at TEXT,                   -- skutečný konec podle nás (ISO UTC – kdy zmizel ze zdroje)
  relief TEXT,                     -- JSON: náhradní zásobování (cisterny…) – jen kde dává smysl
  description TEXT,                -- upřesnění ze zdroje
  source_url TEXT,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  updated_at TEXT NOT NULL,        -- poslední věcná změna (pro dateModified článku)
  article_cs TEXT,                 -- později: text článku z LLM (zatím šablona při zobrazení)
  article_en TEXT
);
CREATE INDEX IF NOT EXISTS vypadky_status ON vypadky (status, last_seen);
CREATE INDEX IF NOT EXISTS vypadky_obec ON vypadky (obec, first_seen);

CREATE TABLE IF NOT EXISTS vypadky_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vypadek_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  typ TEXT NOT NULL,               -- zacatek / zmena-konce / spusteno / cisterny / konec / zruseno
  data TEXT                        -- JSON s hodnotami (texty v obou jazycích skládá šablona)
);
CREATE INDEX IF NOT EXISTS vypadky_log_v ON vypadky_log (vypadek_id, at);
