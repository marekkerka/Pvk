-- Kanál (zdroj), ze kterého výpadek přišel: kód mapy Veolie (PVK, SVAS…) nebo klíč registru SOURCES (bvk, cez, desky…).
-- Výpadek smí ukončit jen jeho vlastní kanál, když se v běhu načetl (ADR 0049) – dřív podle poskytovatele, kterého
-- mohl „nakrmit“ jiný kanál (mapa Veolie i web vodárny, ČEZ i úřední desky).
ALTER TABLE vypadky ADD COLUMN src TEXT;
