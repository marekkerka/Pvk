# 0051. Stránky proudu a tepla podle městských částí Prahy

- Stav: Přijato (zadal vlastník 31. 12. 2026)
- Datum: 2026-12-31

## Kontext

Lidé hledají „výpadek proudu praha 4“ nebo „výpadek teplé vody praha 4“, stránky `/praha/praha-4/` jsou ale hlavně o vodě.
Čtvrti web znal jen z havárií vody, takže teplo z čtvrtí bez havárie (Černý Most) se k městské části nepřiřadilo.
PRE uvádí starý (poštovní) obvod 1–10, teplárny jen čtvrť.

## Rozhodnutí

- Pro Prahu 1–22 samostatné stránky `/praha/praha-<n>/vypadky-proudu/` a `/vypadky-tepla/` (anglicky `power-outages`, `heating-outages`).
- Čtvrť -> městská část podle pevné tabulky správních obvodů (`src/prague-services.js`), navíc podle starého obvodu:
  Chodov je na stránce Prahy 11 i Prahy 4. Čtvrť ve více částech je u všech, pokud dodavatel část neuvede.
- Hlášený výpadek bez čtvrti se ukáže zvlášť na všech stránkách dané služby.
- Indexace, mapa webu a odkazy jen tam, kde jsou za půl roku záznamy; jinak `noindex`.
- Stránka městské části s vlastní stránkou proudu má v titulku jen vodu, ať si stránky nekonkurují.

## Důsledky

Data jsou od 30. 11. 2026. PRE zveřejňuje hlavně plánované odstávky, stránka to říká. Vyhodnotit v Search Console koncem ledna 2027.
