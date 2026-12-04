# 0030. Jazykový model čte i popisy, kde pravidla ulice našla – ulice se sjednotí

- Stav: Přijato (rozšiřuje ADR 0019)
- Datum: 2026-12-04
- Autor: vlastník projektu + Claude Code

## Kontext

Podle ADR 0019 četl model (Mistral Small 3.1) jen popisy výpadků, u kterých pravidla (regexy) nenašla
žádnou ulici. Kontrola 4. 12.: SmVaK Opava „Dostojevského 1646/7 a část ul. Tolstého“ – pravidla našla jen
Tolstého, model se tedy nespustil a obyvatelé Dostojevského by upozornění nedostali. Další a další regexy na
volný text jsou křehké; vlastník 4. 12.: na volný text pustit model.

## Rozhodnutí

- Pravidla zůstávají **prvním průchodem** (výpadek je na webu a v upozorněních hned, model běží v AI cronu
  jednou za 10 minut). Strukturované údaje (obec, časy, čísla, typ ze sloupců) čtou jen pravidla.
- Model čte popis i tehdy, když pravidla ulice našla, pokud je popis delší volný text (≥ 25 znaků; bez ulic
  jako dosud ≥ 12). Výpadky se seznamem adres se nečtou (adresy jsou přesné).
- Výsledek se **sjednotí**: ulice z pravidel + ověřené ulice od modelu (každá musí být ve zdrojovém textu,
  ADR 0019); nic se nemaže. `aiStreets` = ulice doplněné modelem.
- Typ od modelu („jen možné omezení“, „není výpadek“) platí jen pro výpadky, kde pravidla ulice nenašla –
  jinak by omyl modelu umlčel výpadek, který pravidla poznala správně.
- Ulice doplněná později změní otisk dat pro upozornění (obsahuje ulice) – upozornění se přepočítají a
  dotčení odběratelé zprávu dostanou se zpožděním nejvýš ~10–20 minut.
- Nové regexy na ulice ve volném textu už nepřidáváme; stávající zůstávají jako rychlý první odhad.

## Důsledky

- Víc textů pro model: jednorázově popisy probíhajících výpadků (desítky), pak jen nové texty (výsledek se
  ukládá podle otisku vstupu) – v bezplatné denní kvótě Workers AI.
- Část ulic přibude až po AI cronu; místo (`place`) na webu ukazuje dál ulice z pravidel, mapa a upozornění
  počítají se všemi.
