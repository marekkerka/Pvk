-- Výsledky čtení popisů výpadků jazykovým modelem (Workers AI, ADR 0019).
-- Klíč = otisk vstupního textu: stejný text se modelu posílá jen jednou; data = ověřený JSON nebo NULL
-- (model nevrátil použitelný výsledek – znovu se nezkouší).
CREATE TABLE IF NOT EXISTS ai_extract (
  hash TEXT PRIMARY KEY,
  src TEXT,
  data TEXT,
  model TEXT,
  at TEXT NOT NULL
);
