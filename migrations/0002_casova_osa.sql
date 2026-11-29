-- Časová osa událostí: co se u havárie změnilo a kdy (zobrazuje se na /udalost/<id>).
CREATE TABLE IF NOT EXISTS udalosti_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  havarie_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  typ TEXT NOT NULL,   -- zacatek / omezeni / nzv / cisterny / upresneni
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS udalosti_log_h ON udalosti_log (havarie_id, at);

-- havárie zapsané před touto migrací dostanou úvodní záznam
INSERT INTO udalosti_log (havarie_id, at, typ, text)
SELECT id, first_seen, 'zacatek', 'Havárie se objevila v přehledu PVK (už probíhala při spuštění sběru dat).'
FROM havarie WHERE NOT EXISTS (SELECT 1 FROM udalosti_log l WHERE l.havarie_id = havarie.id);
