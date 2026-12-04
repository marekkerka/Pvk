# 0032. Licence kódu: AGPL-3.0-or-later

- Stav: Přijato
- Datum: 2026-12-04
- Autor: vlastník projektu + Claude Code

## Kontext

Repozitář je veřejný a projekt se prezentuje jako otevřený, ale neměl soubor `LICENSE` – formálně tedy
nešlo o open source (bez licence platí výhradní autorská práva) a GitHub licenci neuváděl. Vlastník 4. 12.:
přidat MIT nebo AGPL-3.0 a doplnit popis repozitáře.

## Rozhodnutí

- Kód pod **GNU AGPL v3.0 nebo novější** (`LICENSE`, `"license": "AGPL-3.0-or-later"` v `package.json`).
  vypadlo.cz je síťová služba: AGPL (na rozdíl od MIT) vyžaduje zveřejnit zdrojový kód i u upravené verze
  provozované jako web nebo API, takže vylepšení zůstanou otevřená. Text licence = oficiální znění (SPDX).
- Licence se týká kódu, ne dat o výpadcích – ta patří provozovatelům a řídí se ADR 0023 (data jen pro web a MCP).
- Popis repozitáře na GitHubu (About): krátký popis, odkaz na https://vypadlo.cz, témata.

## Důsledky

Kdo chce kód použít v uzavřené (proprietární) službě, potřebuje jinou dohodu s autory. Příspěvky do
repozitáře jsou pod stejnou licencí. Případná změna na MIT později je možná jen se souhlasem autorů kódu.
