/* global L */

const REFRESH_MS = 60_000;
const CESKO = [49.8, 15.47];
const STORE_KEY = "pvk-alert:adresa";

const $ = (sel) => document.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = {
  data: null,
  home: loadHome(), // {nazev, lat, lon}
  showPlanned: false,
  fetchedAt: 0,
};

// ---------- mapa ----------
const map = L.map("map", { zoomControl: true, tap: true, preferCanvas: true }).setView(CESKO, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const layers = {
  events: L.layerGroup().addTo(map),
  planned: L.layerGroup(),
  tankers: L.layerGroup().addTo(map),
  home: L.layerGroup().addTo(map),
};

const tankerIcon = (installed) =>
  L.divIcon({
    className: "",
    html: `<div class="tanker-icon ${installed ? "green" : "orange"}">💧</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
const homeIcon = L.divIcon({ className: "", html: '<div class="home-icon">🏠</div>', iconSize: [28, 28], iconAnchor: [14, 24] });

// ---------- pomocné ----------
function loadHome() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    return v && typeof v.lat === "number" ? v : null;
  } catch {
    return null;
  }
}
function saveHome(h) {
  try {
    if (h) localStorage.setItem(STORE_KEY, JSON.stringify(h));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* soukromý režim apod. */
  }
}

function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function fmtDist(m) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
function walkMin(m) {
  return Math.max(1, Math.round((m * 1.3) / 80)); // ~80 m/min, ulice nejsou vzdušnou čarou
}
function fmtTime(iso) {
  if (!iso) return "neuvedeno";
  const [d, t] = iso.split("T");
  const [y, mo, da] = d.split("-");
  return `${Number(da)}. ${Number(mo)}. ${t && t !== "00:00" ? t : ""}`.trim();
}
function navUrl(lat, lon) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
}
const slugify = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Odkazy na stránky městské části a čtvrti. */
function placeLinks(h) {
  if (!h.mestskaCast) return esc(h.castObce || "");
  const mc = slugify(h.mestskaCast);
  return `<a href="/praha/${mc}/">${esc(h.mestskaCast)}</a>${h.castObce ? `, <a href="/praha/${mc}/${slugify(h.castObce)}/">${esc(h.castObce)}</a>` : ""}`;
}
/** Pražský čas „YYYY-MM-DDTHH:MM“ (stejný formát jako konec výluky). */
function pragueNow() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** „Moje poloha“ nemá adresu – porovnáváme vzdálenost (stejně jako server, 40 m). */
const isPoint = (h) => !h.nazev || h.nazev === "Moje poloha";
const hitsHome = (ev, h) =>
  isPoint(h) ? ev.addresses.some((a) => distanceM(h, a) < 40) : ev.addresses.some((a) => a.adresa === h.nazev || distanceM(h, a) < 12);
const homeLabel = (h) => (h.label || h.nazev || "").replace(/, Praha$/, "");
const inPrague = (h) => / Praha$|Praha( \d+)?$/.test(h.nazev || "") || (h.lat > 49.94 && h.lat < 50.18 && h.lon > 14.22 && h.lon < 14.71);
const zdrojUrl = (z) => `https://mapy.veoliavoda.cz/udalosti/?branch=${encodeURIComponent(z || "PVK")}`;
/** Kdo výpadek hlásí: PVK, jinak obecně vodárna. */
const who = (ev) => (!ev || ev.zdroj === "PVK" || !ev.zdroj ? "PVK" : "vodárna");
const streetOf = (nazev) => String(nazev || "").replace(/\s+\d+[a-zA-Z]?,.*$/, "").replace(/,.*$/, "").trim();

function allTankers() {
  if (!state.data) return [];
  return state.data.havarie.flatMap((h) =>
    h.cisterny.map((c) => ({ ...c, havarie: h })),
  );
}

// ---------- vykreslení ----------
function renderMap() {
  layers.events.clearLayers();
  layers.planned.clearLayers();
  layers.tankers.clearLayers();
  if (!state.data) return;

  for (const ev of state.data.events) {
    const planned = ev.kind === "planovana";
    const color = planned ? "#2f7fd1" : "#d63b3b";
    const target = planned ? layers.planned : layers.events;
    const popup = eventPopup(ev);
    for (const poly of ev.polygons) {
      L.polygon(poly, { color, weight: 2, fillOpacity: 0.25 }).bindPopup(popup).addTo(target);
    }
    for (const a of ev.addresses) {
      L.circleMarker([a.lat, a.lon], { radius: 5, color, weight: 1, fillOpacity: 0.85 })
        .bindPopup(`<strong>${esc(a.adresa)}</strong><br>${popup}`)
        .addTo(target);
    }
  }

  for (const t of allTankers()) {
    if (typeof t.lat !== "number") continue;
    L.marker([t.lat, t.lon], { icon: tankerIcon(t.instalovano), zIndexOffset: 1000 })
      .bindPopup(tankerPopup(t))
      .addTo(layers.tankers);
  }

  const nRun = state.data.events.filter((e) => e.kind !== "planovana").length;
  const nPlan = state.data.events.filter((e) => e.kind === "planovana").length;
  const lr = $("#legendRun");
  const lp = $("#legendPlan");
  if (lr) lr.textContent = `Probíhá (${nRun})`;
  if (lp) lp.textContent = `Plánovaná (${nPlan})`;
  if (state.showPlanned) layers.planned.addTo(map);
  else map.removeLayer(layers.planned);
}

function eventPopup(ev) {
  const label = ev.kind === "planovana" ? "Plánovaná výluka" : ev.kind === "zakal" ? "Zákal vody" : ev.kind === "nepitna" ? "Nepitná voda" : "Přerušení dodávky";
  return `${esc(label)}<br>od ${esc(ev.kind === "planovana" ? fmtTime(ev.start) : ev.startText === "Zahájeno" ? "probíhá" : fmtTime(ev.start))}
    do ${esc(fmtTime(ev.end))}${ev.nzv ? "<br>Náhradní zásobování: ano" : ""}
    <br><a href="${esc(zdrojUrl(ev.zdroj))}" target="_blank" rel="noopener">${ev.zdroj === "PVK" ? "Zdroj: PVK" : "Zdroj: mapa Veolie"}</a>`;
}

/** Bez uložené adresy ukázat mapu přes všechny hlášené výpadky (celá ČR). */
function fitAll() {
  const pts = (state.data?.events || []).filter((e) => e.centroid && e.kind !== "planovana").map((e) => e.centroid);
  if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 11, animate: false });
}

function tankerPopup(t) {
  return `<strong>${esc(t.typ || "Cisterna")}</strong> – ${esc(t.adresa)}<br>
    ${t.instalovano ? `Na místě (potvrzeno ${esc(t.potvrzeno || "")})` : "Na cestě – zatím nepotvrzeno"}<br>
    <span class="muted">Havárie: ${esc(t.havarie.adresa)}</span><br>
    <a href="${navUrl(t.lat, t.lon)}" target="_blank" rel="noopener">Navigovat</a>`;
}

function renderTankers() {
  const el = $("#tankers");
  let list = allTankers();
  if (!state.data) return;
  if (!list.length) {
    el.innerHTML = `<p class="muted">PVK teď nehlásí žádné cisterny.</p>`;
    return;
  }
  if (state.home) {
    for (const t of list) t.dist = typeof t.lat === "number" ? distanceM(state.home, t) : Infinity;
    list = list.sort((a, b) => a.dist - b.dist);
  }
  el.innerHTML = list
    .map(
      (t) => `<div class="item">
        <h3>${esc(t.adresa.replace(/^P\d+,\s*/, ""))}
          <span class="badge ${t.instalovano ? "green" : "orange"}">${t.instalovano ? "na místě" : "na cestě"}</span></h3>
        <div class="meta">${esc(t.typ || "")}${t.instalovano && t.potvrzeno ? ` · potvrzeno ${esc(t.potvrzeno)}` : ""}
          ${state.home && isFinite(t.dist) ? ` · ${fmtDist(t.dist)} od vás (~${walkMin(t.dist)} min pěšky)` : ""}</div>
        <div class="meta">Havárie: ${esc([t.havarie.castObce, t.havarie.adresa].filter(Boolean).join(", "))}</div>
        <div class="actions">
          ${typeof t.lat === "number" ? `<a href="#" data-fly="${t.lat},${t.lon}">Na mapě</a><a href="${navUrl(t.lat, t.lon)}" target="_blank" rel="noopener">Navigovat</a>` : `<span class="muted">poloha nenalezena</span>`}
        </div>
      </div>`,
    )
    .join("");
}

function renderHavarie() {
  const el = $("#havarie");
  if (!state.data) return;
  const list = state.data.havarie;
  if (!list.length) {
    el.innerHTML = `<p class="muted">${state.data.sources.havarie?.ok ? "Žádné havárie." : "Přehled PVK se nepodařilo načíst."}</p>`;
    return;
  }
  const item = (h) => `<div class="item">
        <h3>${h.udalost ? `<a href="${esc(h.udalost)}">${esc(h.adresa)}</a>` : esc(h.adresa)} ${h.cisterny.length ? `<span class="badge green">${h.cisterny.length}× cisterna</span>` : ""}</h3>
        <div class="meta">${placeLinks(h)}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}</div>
        ${h.impactsUrl || h.supplyUrl ? `<div class="actions">
          ${h.impactsUrl ? `<a href="${esc(h.impactsUrl)}" target="_blank" rel="noopener">Dotčené adresy (PVK)</a>` : ""}
          ${h.supplyUrl ? `<a href="${esc(h.supplyUrl)}" target="_blank" rel="noopener">Náhradní zásobování (PVK)</a>` : ""}
        </div>` : ""}
      </div>`;
  // nejdřív havárie s cisternami, pak s omezením dodávky; ostatní (bez vlivu na dodávku) sbalené
  const affecting = list
    .filter((h) => h.impactsUrl || h.supplyUrl)
    .sort((a, b) => (b.cisterny.length > 0) - (a.cisterny.length > 0));
  const other = list.filter((h) => !h.impactsUrl && !h.supplyUrl);
  el.innerHTML =
    (affecting.length ? affecting.map(item).join("") : `<p class="muted">Žádná havárie teď neomezuje dodávku vody.</p>`) +
    (other.length
      ? `<details><summary>Další havárie bez omezení dodávky (${other.length})</summary>${other.map(item).join("")}</details>`
      : "");
}

function renderMine() {
  const el = $("#mine");
  layers.home.clearLayers();
  if (!state.home) {
    el.hidden = true;
    return;
  }
  const h = state.home;
  L.marker([h.lat, h.lon], { icon: homeIcon, zIndexOffset: 2000 }).addTo(layers.home);
  el.hidden = false;

  if (!state.data) {
    el.className = "card mine";
    ensureMineSkeleton(el);
    el.querySelector(".mine-status").innerHTML = `<h2>${esc(homeLabel(h))}</h2><p class="muted">Načítám…</p>`;
    return;
  }

  const street = isPoint(h) ? "" : streetOf(h.nazev);
  const exact = [];
  const sameStreet = [];
  for (const ev of state.data.events) {
    if (hitsHome(ev, h)) exact.push(ev);
    else if (street && ev.addresses.some((a) => streetOf(a.adresa) === street && distanceM(h, a) < 1500)) sameStreet.push(ev);
  }
  const running = exact.filter((e) => e.kind !== "planovana");
  const runningChanged = state.homeRunning !== running.length > 0;
  state.homeRunning = running.length > 0;
  const planned = exact.filter((e) => e.kind === "planovana");

  const tankers = allTankers()
    .filter((t) => typeof t.lat === "number")
    .map((t) => ({ ...t, dist: distanceM(h, t) }))
    .sort((a, b) => a.dist - b.dist);
  const nearest = tankers[0];

  let cls = h.pokryti === false ? "unknown" : "ok";
  let verdict = h.pokryti === false
    ? `ℹ️ Pro tuto adresu zatím data o výpadcích vody nemáme.<div class="meta">Hlídáme Prahu (PVK) a oblasti vodáren skupiny Veolia. Další vodárny, elektřinu a plyn postupně přidáváme – upozornění si můžete zapnout už teď.</div>`
    : "✅ Na vaší adrese žádný výpadek hlášený není.";
  if (running.length) {
    cls = "bad";
    const ev = running[0];
    verdict =
      ev.kind === "zakal"
        ? `⚠️ Na vaší adrese ${who(ev)} hlásí zákal vody. Voda teče, ale může být zakalená.`
        : ev.kind === "nepitna"
          ? `⚠️ Na vaší adrese ${who(ev)} hlásí nepitnou vodu. Nepoužívejte ji k pití ani vaření.`
          : "🚱 Na vaší adrese je přerušená dodávka vody.";
    const passed = ev.end && ev.end < pragueNow();
    verdict += passed
      ? `<div class="meta">Předpokládaný konec <strong>${esc(fmtTime(ev.end))}</strong> už uplynul, ${who(ev) === "PVK" ? "PVK obnovení zatím neohlásila" : "obnovení zatím ohlášené není"}.${ev.nzv ? " Náhradní zásobování zajištěno." : ""}</div>`
      : `<div class="meta">Předpokládaný konec: <strong>${esc(ev.end ? fmtTime(ev.end) : "zatím neuveden")}</strong>${ev.nzv ? " · náhradní zásobování zajištěno" : ""}</div>`;
  } else if (planned.length) {
    cls = "plan";
    const ev = planned[0];
    verdict = `📅 Plánovaná výluka: ${esc(fmtTime(ev.start))} – ${esc(fmtTime(ev.end))}`;
  }

  let extra = "";
  if (!running.length && sameStreet.some((e) => e.kind !== "planovana")) {
    extra += `<p class="meta">⚠️ Ve vaší ulici jsou jiné adresy bez vody.</p>`;
  }
  if (nearest && (running.length || nearest.dist < 1500)) {
    extra += `<p>Nejbližší cisterna: <strong>${esc(nearest.adresa.replace(/^P\d+,\s*/, ""))}</strong>
      <span class="badge ${nearest.instalovano ? "green" : "orange"}">${nearest.instalovano ? "na místě" : "na cestě"}</span><br>
      <span class="meta">${fmtDist(nearest.dist)} (~${walkMin(nearest.dist)} min pěšky)</span>
      · <a href="${navUrl(nearest.lat, nearest.lon)}" target="_blank" rel="noopener">Navigovat</a></p>`;
  } else if (running.length) {
    extra += inPrague(h)
      ? `<p class="meta">PVK zatím neuvádí žádnou cisternu. Dovoz vody pro nemocné či nepohyblivé lze vyžádat na lince 840 111 112.</p>`
      : `<p class="meta">Informace o náhradním zásobování (cisterny) má váš vodárenský provozovatel – kontakt najdete na faktuře za vodu nebo na <a href="${esc(zdrojUrl(running[0].zdroj))}" target="_blank" rel="noopener">mapě Veolie</a>.</p>`;
  }

  if (running.length) {
    extra += `<details class="todo"><summary>Co dělat teď</summary><ul class="checklist">
      <li>${nearest ? "Pitnou vodu berte z cisterny, vezměte si čisté nádoby." : (inPrague(h) ? "Když PVK přistaví cisternu, uvidíte ji tady i na mapě. Vezměte si čisté nádoby." : "Pro pitnou vodu si připravte čisté nádoby.")}</li>
      <li>Až voda poteče, nechte ji chvíli odtéct – může být zakalená.</li>
      ${nearest ? `<li>Dovoz vody pro nemocné či nepohyblivé: PVK <a href="tel:840111112">840 111 112</a>.</li>` : ""}
      <li>Zapněte si upozornění níže – dáme vědět, až má voda znovu téct.</li></ul></details>`;
  } else {
    extra += `<details class="todo"><summary>Neteče vám i tak voda?</summary><ul class="checklist">
      <li>Zeptejte se sousedů – když nemají vodu ani oni, jde o poruchu v ulici nebo v domě.</li>
      <li>Zkontrolujte hlavní uzávěr u vodoměru.</li>
      <li>V panelovém domě volejte správce (domovní čerpadlo). Jen teplá voda? Správce nebo dodavatel tepla.</li>
      <li>${inPrague(h) ? `Nahlaste poruchu PVK nonstop: <a href="tel:840111112">840 111 112</a>.` : "Nahlaste poruchu svému vodárenskému provozovateli – číslo poruchové linky je na faktuře za vodu."}</li></ul>
      <p class="meta"><a href="/netece-voda-co-delat">Celý postup, co dělat, když neteče voda →</a></p></details>`;
  }
  const snap = state.data.sources?.havarie?.snapshot;
  extra += `<p class="meta fresh">${inPrague(h) && snap ? `Přehled PVK k ${esc(snap)} · ` : ""}kontrolujeme každé 2 minuty. Vidíme jen poruchy, které vodárny zveřejní – poruchy uvnitř domu ne.</p>
    <p><button class="btn secondary" type="button" data-share-mine>Sdílet</button></p>`;
  state.shareText = `${homeLabel(h)}: ${running.length ? "hlášené přerušení dodávky vody" : planned.length ? "plánovaná výluka vody" : "žádný hlášený výpadek vody"} – vypadlo.cz`;

  el.className = `card mine ${cls}`;
  ensureMineSkeleton(el);
  // obnova dat každou minutu nesmí zavřít rozbalené „Co dělat teď“
  const box = el.querySelector(".mine-status");
  const open = [...box.querySelectorAll("details[open] summary")].map((x) => x.textContent);
  box.innerHTML = `<h2>${esc(homeLabel(h))}</h2><div class="verdict">${verdict}</div>${extra}`;
  for (const d of box.querySelectorAll("details")) if (open.includes(d.querySelector("summary")?.textContent)) d.open = true;
  if (runningChanged) renderSubscribe();
}

/** Karta adresy má stálou kostru, aby se při obnově dat nepřepsal rozepsaný e-mail. */
function ensureMineSkeleton(el) {
  if (el.querySelector(".mine-status")) return;
  el.innerHTML = `<button class="close" title="Zapomenout adresu" aria-label="Zapomenout adresu">✕</button>
    <div class="mine-status"></div><div class="subscribe"></div>`;
  el.querySelector(".close").onclick = () => {
    state.home = null;
    saveHome(null);
    el.innerHTML = "";
    renderAll();
  };
  renderSubscribe();
}

function renderStatus() {
  const el = $("#status");
  if (!state.data) return;
  const s = state.data.sources;
  const problems = [];
  if (!s.havarie?.ok) problems.push("přehled havárií PVK se nepodařilo načíst");
  else if (s.havarie.stale) problems.push("přehled PVK je dočasně neaktuální");
  if (!s.events?.ok) problems.push("mapu výluk se nepodařilo načíst");
  else if (s.events.stale) problems.push("mapa výluk je dočasně neaktuální");
  const ago = Math.round((Date.now() - state.fetchedAt) / 1000);
  el.className = `status ${problems.length ? "warn" : "muted"}`;
  el.textContent =
    (problems.length ? `⚠️ ${problems.join(", ")}. ` : "") +
    `Načteno před ${ago < 60 ? `${ago} s` : `${Math.round(ago / 60)} min`}` +
    (s.havarie?.snapshot ? ` · přehled PVK k ${s.havarie.snapshot}` : "");
}

function renderAll() {
  renderMap();
  renderMine();
  renderTankers();
  renderHavarie();
  renderStatus();
}

/** Když je na adrese výluka a existuje cisterna, ukáže na mapě obojí. */
function fitHomeAndTanker() {
  if (!state.home || !state.data) return false;
  const t = allTankers()
    .filter((x) => typeof x.lat === "number")
    .map((x) => ({ ...x, dist: distanceM(state.home, x) }))
    .sort((a, b) => a.dist - b.dist)[0];
  const affected = state.data.events.some((ev) => ev.kind !== "planovana" && hitsHome(ev, state.home));
  if (t && affected) {
    map.fitBounds(L.latLngBounds([[state.home.lat, state.home.lon], [t.lat, t.lon]]), { padding: [40, 40], maxZoom: 17, animate: false });
    return true;
  }
  return false;
}

// ---------- upozornění ----------
const SUBS_KEY = "pvk-alert:odbery";
let config = { push: false, email: false, ntfy: false };

function loadSubs() {
  try {
    return JSON.parse(localStorage.getItem(SUBS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function saveSubs(v) {
  try {
    localStorage.setItem(SUBS_KEY, JSON.stringify(v));
  } catch {
    /* ignorovat */
  }
}

// Push: o povolení žádáme až po kliknutí na „Upozornit mě“ (nikdy při načtení stránky).
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;

function b64uToBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

function renderSubscribe(message = "") {
  const box = $("#mine .subscribe");
  if (!box || !state.home) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; // rozepsaný e-mail
  const sub = loadSubs()[state.home.nazev];
  const msg = message ? `<p class="msg">${message}</p>` : "";
  const unsub = `<p><button class="btn secondary" data-unsub>Zrušit upozornění</button></p>`;

  if (sub && sub.channel === "push") {
    box.innerHTML = `<strong>🔔 Upozornění zapnutá na tomto zařízení</strong>
      <p class="note">Ozveme se, jen když se tu něco stane: začne výpadek, změní se jeho konec, přijede cisterna, je plánovaná výluka nebo voda znovu poteče.</p>
      <p class="actions-row"><button class="btn secondary" data-test-push>Poslat zkušební upozornění</button>
      <button class="btn secondary" data-unsub>Zrušit upozornění</button></p>${msg}`;
    return;
  }
  if (sub && sub.channel === "email") {
    box.innerHTML = `<strong>🔔 ${sub.pending ? "Čeká na potvrzení" : "Upozornění zapnutá"}</strong>
      <p class="note">${sub.pending ? `Klikněte na odkaz v e-mailu, který jsme poslali na ${esc(sub.email)}.` : `Zprávy chodí na ${esc(sub.email)}.`}</p>${unsub}${msg}`;
    return;
  }
  if (sub && sub.channel === "ntfy") {
    box.innerHTML = `<strong>🔔 Upozornění přes ntfy zapnutá</strong>
      <p class="note">V aplikaci <a href="https://ntfy.sh" target="_blank" rel="noopener">ntfy</a> přidejte odběr tématu
      <code>${esc(sub.topic)}</code>. Téma nikomu neukazujte.</p>${unsub}${msg}`;
    return;
  }

  const what = `<p class="note">Přijde upozornění, když tu začne výpadek, změní se odhad konce, poblíž přijede cisterna, je plánovaná výluka nebo voda znovu poteče. Bez registrace, zrušíte jedním klepnutím.</p>`;
  const cta = state.homeRunning ? "🔔 Dát vědět, až voda poteče" : "🔔 Upozornit mě na výpadky tady";
  const alt = [];
  if (config.ntfy) alt.push(`<button class="linkish" data-sub-ntfy>aplikaci ntfy</button>`);
  if (config.email) alt.push(`<button class="linkish" data-show-email>e-mail</button>`);
  const altHtml = alt.length ? `<p class="note">Jiná možnost: ${alt.join(" nebo ")}.</p><div class="email-form" hidden></div>` : "";

  let main;
  if (config.push && pushSupported()) {
    if (Notification.permission === "denied") {
      main = `<p class="note">⚠️ Upozornění máte pro tento web v prohlížeči zakázaná. Povolíte je v nastavení webu (ikona zámku nebo „i“ vedle adresy), pak stránku obnovte.</p>`;
    } else {
      main = `<p><button class="btn" data-sub-push>${cta}</button></p>${what}`;
    }
  } else if (config.push && isIos() && !isStandalone()) {
    main = `<p class="note">Na iPhonu a iPadu fungují upozornění, když si web přidáte na plochu: klepněte na <strong>Sdílet</strong>
      <span aria-hidden="true">⬆️</span> → <strong>Přidat na plochu</strong>, otevřete vypadlo.cz z plochy a zapněte upozornění tam.</p>`;
  } else {
    main = `<p class="note">Tento prohlížeč push upozornění nepodporuje.</p>`;
  }
  box.innerHTML = `<strong>🔔 Upozornění na výpadky na této adrese</strong>${main}${altHtml}${msg}`;
}

async function postSubscribe(payload) {
  const h = state.home;
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, nazev: h.nazev, lat: h.lat, lon: h.lon }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function subscribePush() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    throw new Error(perm === "denied" ? "Upozornění jste v prohlížeči zakázali. Povolíte je v nastavení webu." : "Bez povolení upozornění posílat nemůžeme.");
  }
  let ps = await reg.pushManager.getSubscription();
  if (!ps) {
    try {
      ps = await Promise.race([
        reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(config.vapidPublicKey) }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 20000)),
      ]);
    } catch (err) {
      throw new Error(
        err.message === "timeout"
          ? "Push služba prohlížeče neodpovídá. Zkuste to prosím za chvíli znovu."
          : "Prohlížeč upozornění nezaregistroval. Zkuste to znovu, případně v jiném prohlížeči (Chrome, Firefox, Edge, Safari).",
      );
    }
  }
  const data = await postSubscribe({ channel: "push", subscription: ps.toJSON() });
  const subs = loadSubs();
  subs[state.home.nazev] = { id: data.id, token: data.token, channel: "push", pending: false };
  saveSubs(subs);
  return "✅ Upozornění jsou zapnutá. Teď se neozveme – první zpráva přijde, až se na adrese něco stane.";
}

async function subscribe(channel, email) {
  const h = state.home;
  const data = await postSubscribe({ channel, email });
  if (data.alreadyActive) {
    const subs = loadSubs();
    subs[h.nazev] = { id: data.id, token: data.token, channel, email, pending: false };
    saveSubs(subs);
    return "Tahle adresa už je přihlášená.";
  }
  const subs = loadSubs();
  subs[h.nazev] = { id: data.id, token: data.token, channel, email, topic: data.topic, pending: Boolean(data.pending) };
  saveSubs(subs);
  return channel === "email" ? "📧 Poslali jsme potvrzovací e-mail." : "Hotovo – do ntfy jsme poslali první zprávu se stavem.";
}

document.addEventListener("submit", async (e) => {
  const form = e.target.closest("[data-sub-email]");
  if (!form) return;
  e.preventDefault();
  const btn = form.querySelector("button");
  btn.disabled = true;
  try {
    renderSubscribe(await subscribe("email", form.querySelector("input").value.trim()));
  } catch (err) {
    btn.disabled = false;
    renderSubscribe(`⚠️ ${esc(err.message)}`);
  }
});

document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-sub-push]")) {
    const btn = e.target.closest("[data-sub-push]");
    btn.disabled = true;
    btn.textContent = "Povolte upozornění v okně prohlížeče…";
    try {
      renderSubscribe(await subscribePush());
    } catch (err) {
      renderSubscribe(`⚠️ ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-test-push]")) {
    const btn = e.target.closest("[data-test-push]");
    const sub = loadSubs()[state.home?.nazev];
    btn.disabled = true;
    try {
      const r = await fetch(`/api/test-push?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      renderSubscribe("Zkušební upozornění odesláno – mělo by přijít během pár sekund.");
    } catch (err) {
      renderSubscribe(`⚠️ ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-show-email]")) {
    const f = $("#mine .email-form");
    f.hidden = false;
    f.innerHTML = `<form data-sub-email><label for="subEmail" class="visually-hidden">E-mail</label>
      <input id="subEmail" type="email" required placeholder="váš@email.cz" autocomplete="email" />
      <button class="btn secondary" type="submit">Upozorňovat e-mailem</button></form>`;
    f.querySelector("input").focus();
  }
  if (e.target.closest("[data-sub-ntfy]")) {
    e.target.disabled = true;
    try {
      renderSubscribe(await subscribe("ntfy"));
    } catch (err) {
      renderSubscribe(`⚠️ ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-unsub]")) {
    const subs = loadSubs();
    const sub = subs[state.home?.nazev];
    if (sub?.id) {
      await fetch(`/api/subscribe?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`, { method: "DELETE" }).catch(() => {});
    }
    delete subs[state.home.nazev];
    saveSubs(subs);
    renderSubscribe(sub?.id ? "Upozornění zrušena." : "Odhlásit se můžete odkazem v kterémkoli e-mailu.");
  }
});

/** Ověří, že uložené odběry stále platí (např. potvrzení e-mailu proběhlo jinde). */
async function syncSubscription() {
  const subs = loadSubs();
  const sub = state.home && subs[state.home.nazev];
  if (!sub?.id) return;
  try {
    const r = await (await fetch(`/api/subscribe?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`)).json();
    if (!r.active) delete subs[state.home.nazev];
    else sub.pending = !r.confirmed;
    saveSubs(subs);
    renderSubscribe();
  } catch {
    /* ignorovat */
  }
}

fetch("/api/config")
  .then((r) => r.json())
  .then((c) => {
    config = c;
    renderSubscribe();
    syncSubscription();
  })
  .catch(() => {});

// ---------- data ----------
async function refresh() {
  try {
    const res = await fetch("/api/data", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const first = !state.data;
    state.data = await res.json();
    state.fetchedAt = Date.now();
    renderAll();
    if (first && !fitHomeAndTanker() && !state.home) fitAll();
  } catch (err) {
    const el = $("#status");
    el.className = "status warn";
    el.textContent = `⚠️ Data se nepodařilo načíst (${err.message}). Zkusím to znovu za minutu.`;
  }
}

// ---------- hledání ----------
const input = $("#q");
const suggest = $("#suggest");
let searchTimer = null;
let searchSeq = 0;
let results = [];
let active = -1;

function closeSuggest() {
  suggest.hidden = true;
  active = -1;
}

/** Výsledek našeptávače: z RÚIAN přijde jen kód – souřadnice a název pro párování doplní /api/address. */
async function choose(a) {
  input.blur();
  closeSuggest();
  if (a.key && typeof a.lat !== "number") {
    input.value = a.nazev;
    try {
      const r = await fetch(`/api/address?key=${encodeURIComponent(a.key)}&text=${encodeURIComponent(a.nazev)}`);
      if (!r.ok) throw new Error();
      a = await r.json();
    } catch {
      const el = $("#status");
      el.className = "status warn";
      el.textContent = "⚠️ Adresu se nepodařilo načíst, zkuste to prosím znovu.";
      return;
    }
  }
  $("#mine").innerHTML = "";
  $("#locatePrompt")?.remove();
  state.home = { nazev: a.nazev, label: a.label || a.nazev, lat: a.lat, lon: a.lon, pokryti: a.pokryti !== false };
  saveHome(state.home);
  input.value = homeLabel(state.home);
  renderAll();
  if (!fitHomeAndTanker()) map.setView([a.lat, a.lon], 16);
  $("#mine").scrollIntoView({ behavior: "smooth", block: "start" });
}

input.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const q = input.value.trim();
  if (q.length < 3) {
    closeSuggest();
    return;
  }
  searchTimer = setTimeout(async () => {
    const seq = ++searchSeq;
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (seq !== searchSeq) return;
      results = data.results || [];
      active = -1;
      suggest.innerHTML = results.length
        ? results.map((a, i) => `<li role="option" data-i="${i}">${esc(a.nazev.replace(/, Praha$/, ""))}</li>`).join("")
        : `<li class="muted">Nic nenalezeno – zkuste „Ulice číslo“</li>`;
      suggest.hidden = false;
    } catch {
      /* ignorovat */
    }
  }, 250);
});

input.addEventListener("keydown", (e) => {
  if (suggest.hidden || !results.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    active = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
    [...suggest.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
  } else if (e.key === "Enter") {
    e.preventDefault();
    choose(results[active >= 0 ? active : 0]);
  } else if (e.key === "Escape") {
    closeSuggest();
  }
});

suggest.addEventListener("mousedown", (e) => {
  const li = e.target.closest("li[data-i]");
  if (li) {
    e.preventDefault();
    choose(results[Number(li.dataset.i)]);
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search")) closeSuggest();
});

/** Poloha: jen po kliknutí. Najdeme nejbližší adresu, aby šlo hlídat konkrétní dům. */
function locate() {
  if (!navigator.geolocation) return;
  const el = $("#status");
  el.className = "status muted";
  el.textContent = "Zjišťuji polohu…";
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      let home = { nazev: "Moje poloha", lat, lon };
      try {
        const r = await (await fetch(`/api/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`)).json();
        if (r.adresa) home = { nazev: r.adresa.nazev, lat: r.adresa.lat, lon: r.adresa.lon };
      } catch {
        /* zůstane „Moje poloha“ */
      }
      $("#mine").innerHTML = "";
      $("#locatePrompt")?.remove();
      state.home = home;
      saveHome(home);
      input.value = home.nazev === "Moje poloha" ? "" : homeLabel(home);
      map.setView([home.lat, home.lon], 16);
      renderAll();
      renderStatus();
    },
    (err) => {
      el.className = "status warn";
      el.textContent =
        err.code === 1
          ? "⚠️ Přístup k poloze je zakázaný – povolte ho v nastavení webu, nebo zadejte adresu."
          : "⚠️ Polohu se nepodařilo zjistit – zadejte prosím adresu.";
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  );
}
$("#locate").addEventListener("click", locate);
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-locate]")) locate();
});

$("#showPlanned").addEventListener("change", (e) => {
  state.showPlanned = e.target.checked;
  renderMap();
});

document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-fly]");
  if (!a) return;
  e.preventDefault();
  const [lat, lon] = a.dataset.fly.split(",").map(Number);
  map.setView([lat, lon], 17);
  $("#map").scrollIntoView({ behavior: "smooth", block: "center" });
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-share-mine]");
  if (!b) return;
  const url = location.origin + "/";
  if (navigator.share) navigator.share({ title: document.title, text: state.shareText || "", url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(`${state.shareText || ""} ${url}`).then(() => (b.textContent = "Zkopírováno"));
});

/** ?q=Ulice číslo (formuláře na stránkách městských částí): přesná shoda se rovnou vybere, jinak našeptávač. */
async function searchFromUrl() {
  const q = new URLSearchParams(location.search).get("q");
  if (!q) return;
  input.value = q;
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    results = data.results || [];
    const norm = (x) => x.toLowerCase().replace(/, praha$/, "").replace(/\s+/g, " ").trim();
    const exact = results.find((a) => norm(a.nazev) === norm(q));
    if (exact) return choose(exact);
    input.dispatchEvent(new Event("input"));
    input.focus();
  } catch {
    /* ignorovat */
  }
}

/** První návštěva bez adresy: nabídnout polohu tlačítkem (prohlížeč se zeptá až po kliknutí). */
function renderLocatePrompt() {
  if (state.home || !navigator.geolocation || new URLSearchParams(location.search).get("q")) return;
  const el = document.createElement("div");
  el.id = "locatePrompt";
  el.className = "locate-prompt";
  el.innerHTML = `<button class="btn" type="button" data-locate>📍 Zjistit stav podle mé polohy</button>
    <span class="note">Polohu použijeme jen k nalezení nejbližší adresy, nikam ji neukládáme.</span>`;
  $(".search").after(el);
}

// ---------- start ----------
if (state.home) {
  input.value = homeLabel(state.home);
  map.setView([state.home.lat, state.home.lon], 16);
}
if (window.__INITIAL_DATA__) {
  // data vložená serverem do HTML – mapa a stav adresy hned bez dalšího požadavku
  state.data = window.__INITIAL_DATA__;
  // data mohou být z cache serveru (až pár minut stará) – stáří bereme ze zdrojů
  const ages = Object.values(state.data.sources || {}).map((x) => x.ageS || 0);
  state.fetchedAt = Date.now() - Math.max(0, ...ages) * 1000;
  renderAll();
  if (!fitHomeAndTanker() && !state.home) fitAll();
  // data ze zálohy nebo starší než minuta -> hned obnovit
  if (Date.now() - state.fetchedAt > REFRESH_MS) refresh();
} else {
  renderMine();
  refresh();
}
searchFromUrl();
renderLocatePrompt();
setInterval(refresh, REFRESH_MS);
setInterval(renderStatus, 10_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - state.fetchedAt > REFRESH_MS) refresh();
});
