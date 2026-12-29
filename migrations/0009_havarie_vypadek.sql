-- Havárie PVK (rejstřík pvk.cz) navázaná na výpadek v hlavní evidenci (ADR 0049): havárie s omezením dodávky je týž
-- výpadek jako záznam mapy Veolie (vypadky, provider pvk) – stránka havárie pak přesměruje na článek výpadku.
ALTER TABLE havarie ADD COLUMN vypadek_id INTEGER;
