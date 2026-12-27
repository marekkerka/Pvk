# 0042. HTML úřední desky obcí bez otevřených dat (pilot)

- Stav: Přijato – pilot (rozhodnutí vlastníka 22. 12. 2026); rozšiřuje [0026](0026-uredni-desky.md)
- Datum: 2026-12-22

## Kontext

Oznámení distributorů o plánovaném přerušení dodávky (EG.D, ČEZ, vodárny) vyvěšují obce na úřední desky 15 a více
dní předem; pro EG.D jsou jediným veřejným strojově čitelným zdrojem. Desky v otevřených datech (OFN, ADR 0026)
vydává jen asi 1 % obcí (průzkum 22. 12.: 30 nových z ~2 700 obcí nad 500 obyvatel). Ostatní mají desku jen jako
webovou stránku – seznam odkazů s názvy dokumentů.

## Rozhodnutí

- Pilot: **400 HTML desek** obcí nad 500 obyvatel, přednostně v území EG.D (Jihočeský, Jihomoravský kraj, Vysočina),
  seznam `src/desky-html-list.js` z `scripts/hledani-html-desek.mjs` (Wikidata: web obce; titulní stránka → odkaz
  „Úřední deska“). Bere se jen deska, kterou robots.txt nezakazuje a která nemá ochranu proti robotům; nic se neobchází.
- AI cron stahuje vlastní kolo **10 HTML desek na běh** (400 desek ≈ jednou za 6,7 h; jeden dotaz na desku).
  Oznámení pozná `noticeKind()` podle textu odkazu – **bez LLM**. Datum vyvěšení z textu za odkazem (nebo se slovem
  „vyvěšeno“ před ním), jinak den prvního výskytu; starší než 30 dní se přeskočí.
- Odkaz vede na PDF, nebo na detail dokumentu – z něj se vezme první PDF (jeden dotaz navíc, v rozpočtu PDF_PER_RUN).
  Dál stejná cesta jako u otevřených dat (šablony ČEZ/EG.D, LLM jen výjimečně, LLM_PER_RUN), tabulka `desky`
  (sloupec `board` = URL stránky desky). Obec desky je známá ze seznamu (pro LLM místo odhadu `boardTownOf`).

## Důsledky

- Kapacita (měřeno 1.–22. 12.): CPU Workeru ~22 % měsíčního limitu → odhad +1–2 %; Workers AI ~10 % denní kvóty →
  +100–400 neuronů denně; požadavků ven +10 na běh (pod limitem 50); D1 zanedbatelně.
- Desky vykreslené skriptem nebo v iframe pilot neumí (při hledání se vyřadí). Po týdnu vyhodnotit: kolik oznámení
  přineslo navíc, kolik chybných – a podle toho rozšířit na celou ČR, nebo upravit.

## Vyhodnocení a rozšíření (27. 12. 2026)

Pilot (400 desek, 22.–27. 12.): stahování bez chyb, 7 použitelných oznámení o výpadku elektřiny navíc (3× EG.D, pro kterou jiný
zdroj nemáme), vytížení CPU a Workers AI zanedbatelné. Na podnět vlastníka rozšířeno na všechny obce s webem ve Wikidatech
bez omezení velikosti: 1 148 desek, `DESKY_HTML_PER_RUN` 20 se stahováním po 6 souběžně (kolo ≈ 9,6 h). Pravidla
(robots.txt, žádné obcházení ochran) beze změny.

Týž den: vyhledávací skript vyřazoval jako „ochranu proti robotům“ každou stránku se slovem „captcha“, tedy i běžné weby se
skriptem reCAPTCHA u formuláře. Po opravě (výzva = známá stránka s výzvou nebo krátká stránka s captchou) přibylo dalších
1 157 desek – celkem 2 304, `DESKY_HTML_PER_RUN` 40 (kolo ≈ 9,6 h).
