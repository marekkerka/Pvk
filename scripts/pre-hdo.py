"""PRE „aktuální program HDO“ (XLS z predistribuce.cz/cs/potrebuji-zaridit/zakaznici/stav-hdo/) -> src/hdo-pre.js.

Použití (jednou za čas, když PRE vydá nový program; potřebuje xlrd ve venv):
  curl -A 'vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)' -o /tmp/pre.xls \
    https://www.predistribuce.cz/Files/potrebuji-zaridit/stav-hdo/aktualni-program-hdo-ke-stazeni/
  .venv/bin/python scripts/pre-hdo.py /tmp/pre.xls > src/hdo-pre.js
Záporné kódy (zrušené řádky v tabulce PRE), povely bez časů a servisní a velkoodběrové povely se vynechají.
"""
import json, sys
import xlrd

DAYS = ["pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota", "neděle", "svátek"]
b = xlrd.open_workbook(sys.argv[1])
s = b.sheet_by_index(0)
iso = lambda v: xlrd.xldate_as_datetime(v, 0).date().isoformat()
valid = {"from": iso(s.cell_value(0, 12)), "to": iso(s.cell_value(1, 12))}
codes, cur = [], None
for r in range(3, s.nrows):
    v = s.row_values(r)
    if v[0] != "":
        cur = {"code": int(v[0]), "povel": str(v[1]).strip(), "use": " ".join(str(v[2]).split()), "week": [None] * 8}
        codes.append(cur)
    day = str(v[3]).strip()
    if cur is None or day not in DAYS:
        continue
    t = [x for x in v[4:] if isinstance(x, float)]
    mins = [round(x * 1440) for x in t]
    # konec 0:00 = půlnoc na konci dne
    cur["week"][DAYS.index(day)] = [[mins[i], mins[i + 1] or 1440] for i in range(0, len(mins) - 1, 2)]
out = [c for c in codes if c["code"] > 0 and c["povel"] and all(c["week"])]
print("// Vygenerováno skriptem scripts/pre-hdo.py z „aktuálního programu HDO“ PREdistribuce – needitovat ručně.")
print("// week: po, út, st, čt, pá, so, ne, svátek; úseky NT [od, do] v minutách od půlnoci (do 1440 = do půlnoci).")
print(f"export const PRE_HDO = {json.dumps({'valid': valid, 'codes': out}, ensure_ascii=False, separators=(',', ':'))};")
