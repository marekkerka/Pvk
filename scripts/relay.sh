#!/usr/bin/env bash
# Relay (ADR 0040): stáhne stránky, které neodpovídají IP adresám Cloudflare, a pošle je Workeru.
#   relay.sh          CHEVAK, PPD – server vlastníka (Oracle), cron po 30 min:
#                     7,37 * * * *  $HOME/vypadlo-relay.sh >> $HOME/vypadlo-relay.log 2>&1
#   relay.sh veolia   mapa Veolie (PVK), SčVK, cisterny NZV, teplo VECR, BVK Brno, SmVaK (HTML) – jen z domácího připojení v ČR
#                     (ze zahraničí neodpovídají), Orange Pi, cron po 5 min:
#                     */5 * * * *  $HOME/vypadlo-relay.sh veolia >> $HOME/vypadlo-relay.log 2>&1
#                     Co stáhnout (klíče a URL) určuje Worker: GET /api/relay/plan.
# Token: soubor ~/.vypadlo-relay (jen řádek s tokenem, chmod 600) = secret RELAY_TOKEN Workeru.
set -euo pipefail
API="${RELAY_API:-https://vypadlo.cz/api/relay}"
UA="vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)"
TOKEN="$(tr -d '\n' < "$HOME/.vypadlo-relay")"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
get() { curl -fsS -A "$UA" -m 20 -o "$TMP" "$1"; }
post() { curl -fsS -m 30 -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: text/html; charset=utf-8" --data-binary "@$TMP" "$1"; }
log() { echo "$(date -u +%FT%TZ) $*"; }

if [ "${1:-}" = "veolia" ]; then
  plan="$(curl -fsS -m 20 -H "Authorization: Bearer $TOKEN" "$API/plan")"
  printf '%s' "$plan" | python3 -c 'import json,sys; [print(i["key"], i["url"]) for i in json.load(sys.stdin)["items"]]' |
    while read -r key url; do
      if curl -fsS -A "$UA" -m 40 -o "$TMP" "$url"; then
        if curl -fsS -m 60 -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" --data-binary "@$TMP" "$API/$key" > /dev/null; then log "$key ok"; else log "$key chyba odeslání"; fi
      else
        log "$key chyba stažení"
      fi
      sleep 1
    done
  exit 0
fi

if get "https://www.chevak.cz/zakaznik/havarie-a-odstavky/"; then post "$API/chevak" > /dev/null && log "chevak ok"; else log "chevak chyba stažení"; fi

if get "https://www.ppdistribuce.cz/cs/zakaznik/planovane-odstavky"; then
  want="$(post "$API/ppd")"
  log "ppd ok $want"
  # detaily, o které Worker požádal (nejvýš 3)
  for url in $(printf '%s' "$want" | python3 -c 'import json,sys; print("\n".join(json.load(sys.stdin).get("want", [])[:3]))'); do
    sleep 2
    if get "$url"; then post "$API/ppd-detail?url=$(python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$url")" > /dev/null && log "ppd detail ok"; else log "ppd detail chyba stažení"; fi
  done
else
  log "ppd chyba stažení"
fi
