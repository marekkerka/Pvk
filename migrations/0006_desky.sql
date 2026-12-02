-- Úřední desky obcí: zpracovaná oznámení distributorů elektřiny (ADR 0026)
CREATE TABLE IF NOT EXISTS desky (
  hash TEXT PRIMARY KEY,      -- hashKey(url PDF)
  board TEXT,                 -- URL JSON desky
  url TEXT,                   -- URL PDF oznámení
  title TEXT,
  vyveseno TEXT,              -- datum vyvěšení (YYYY-MM-DD)
  kind TEXT,                  -- el | zruseni
  data TEXT,                  -- JSON [{distributor, id, start, end, …}] nebo NULL (nerozpoznáno)
  note TEXT,                  -- chyba / začátek nerozpoznaného textu
  at TEXT                     -- kdy zpracováno
);
CREATE INDEX IF NOT EXISTS desky_at ON desky (at);
