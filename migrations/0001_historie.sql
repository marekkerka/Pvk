-- Historie výpadků pro statistiky + poslední stav dat (záloha, když zdroj nejde).
-- Časy first_seen/last_seen jsou ISO UTC, start/end z WFS pražský místní čas (YYYY-MM-DDTHH:MM).

-- Havárie z přehledu pvk.cz. Jedna řádka = jedna epizoda: stejná adresa, která zmizí
-- na víc než 6 hodin a znovu se objeví, je nová havárie.
CREATE TABLE IF NOT EXISTS havarie (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hkey TEXT NOT NULL,                 -- slug části obce a adresy (hId na pvk.cz se mění)
  adresa TEXT NOT NULL,
  ulice TEXT,
  cast_obce TEXT,
  mestska_cast TEXT,
  upresneni TEXT,
  omezeni INTEGER NOT NULL DEFAULT 0, -- někdy omezila dodávku (dotčené adresy nebo náhradní zásobování)
  nzv INTEGER NOT NULL DEFAULT 0,     -- někdy měla náhradní zásobování
  max_cisteren INTEGER NOT NULL DEFAULT 0,
  lat REAL,
  lon REAL,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS havarie_hkey ON havarie (hkey, last_seen);
CREATE INDEX IF NOT EXISTS havarie_first ON havarie (first_seen);

-- Výluky z WFS Veolie (probíhající i plánované), klíč je id události ve WFS.
CREATE TABLE IF NOT EXISTS vyluky (
  event_id TEXT PRIMARY KEY,
  hlasenka TEXT,
  kind TEXT NOT NULL,                 -- poslední stav: probiha / planovana / zakal / nepitna
  planovana INTEGER NOT NULL DEFAULT 0, -- byla někdy ohlášená jako plánovaná
  start TEXT,
  end TEXT,
  nzv INTEGER NOT NULL DEFAULT 0,
  adres INTEGER NOT NULL DEFAULT 0,
  ulice TEXT,                         -- JSON pole dotčených ulic
  lat REAL,
  lon REAL,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS vyluky_start ON vyluky (start);

-- Poslední úspěšně stažená data (jeden řádek).
CREATE TABLE IF NOT EXISTS snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
