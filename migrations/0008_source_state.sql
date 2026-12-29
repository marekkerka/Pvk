-- Stav zdrojů dat (ADR 0049): jeden řádek na zdroj registru SOURCES a „wfs:other“ (vodárny mapy Veolie mimo PVK).
-- meta = {ok, fetchedAt, triedAt, count, error…}, items = {outages, merged, tankers} nebo {events, failed}.
-- Cron z něj bere minulý stav (převzetí dat po chybě, rozvrh); snapshot je jen data pro web.
CREATE TABLE IF NOT EXISTS source_state (key TEXT PRIMARY KEY, at TEXT NOT NULL, meta TEXT NOT NULL, items TEXT NOT NULL);
