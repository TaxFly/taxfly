/* TaxFly+ — funciones nuevas que se suman sin tocar la lógica existente.
   Hoy · Tu viaje día a día · Gasto rápido · Semáforo del día · Recordatorios ·
   Lista de compras → Gastos · Pesos argentinos · Gasto compartido con el grupo ·
   Resumen para compartir · Documentos a mano · Modo parque.
   Lee los datos que la app ya guarda en este dispositivo y escribe gastos por la
   misma cola sin conexión que usa el resto de TaxFly. */
(function () {
  "use strict";
  if (window.__tfPlus) return;
  window.__tfPlus = true;

  const PAGE = (location.pathname.split("/").pop() || "index.html").toLowerCase() || "index.html";
  const $ = (s, r = document) => r.querySelector(s);
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
    json(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }
  };
  const lang = () => { const l = ls.get("appLang") || "es"; return l === "en" || l === "pt" ? l : "es"; };
  const L = (es, en, pt) => ({ es, en: en || es, pt: pt || es })[lang()];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = n => "USD " + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd0 = n => "USD " + Math.round(Number(n) || 0).toLocaleString("en-US");
  const ars = n => "$" + Math.round(Number(n) || 0).toLocaleString("es-AR");

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    pin: '<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'
  };
  const ic = (n, s = 18) => `<svg class="tfp-ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

  /* ---------------- Contexto: usuario, perfil, viaje ---------------- */
  function ctx() {
    const uid = ls.get("taxusa_offline_uid") || ls.get("perfilActivoUid") || "";
    const pid = ls.get("perfilActivoId") || "";
    let tripId = "orlando", trip = null;
    try {
      if (window.TripContext && uid && pid) {
        tripId = window.TripContext.view(uid, pid);
        trip = window.TripContext.readTrips(uid, pid).find(t => t.id === tripId) || null;
      }
    } catch (_) {}
    if (!trip && tripId === "orlando") trip = { id: "orlando", name: "Orlando", destinations: [{ city: "Orlando", state: "Florida" }] };
    const zone = window.TaxflyTravel ? window.TaxflyTravel.destination(trip).timeZone : "America/New_York";
    return { uid, pid, tripId, trip, zone };
  }
  const todayIn = zone => window.TaxflyTravel ? window.TaxflyTravel.localDate(Date.now(), zone) : new Date().toISOString().slice(0, 10);

  /* ---------------- Fechas de los días del itinerario ---------------- */
  const MES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, jan: 1, apr: 4, aug: 8, dec: 12 };
  function dayISO(str, refISO) {
    if (!str) return "";
    const s = String(str).toLowerCase();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    let d, mo;
    if ((m = s.match(/(\d{1,2})\/(\d{1,2})/))) { d = +m[1]; mo = +m[2]; }
    else if ((m = s.match(/(\d{1,2})\s*(?:de\s*)?([a-záéíóúñ]{3,})/i)) && MES[m[2].slice(0, 3)]) { d = +m[1]; mo = MES[m[2].slice(0, 3)]; }
    else return "";
    const ref = refISO ? new Date(refISO + "T12:00:00") : new Date();
    let y = ref.getFullYear();
    if (refISO && mo < ref.getMonth() + 1 - 6) y++;
    if (!refISO) { const cand = new Date(y, mo - 1, d); if (cand < new Date(Date.now() - 200 * 864e5)) y++; }
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const fmtDay = (iso, opts) => { try { return new Date(iso + "T12:00:00").toLocaleDateString(lang() === "en" ? "en-US" : lang() === "pt" ? "pt-BR" : "es-AR", opts); } catch (_) { return iso; } };

  /* ---------------- Itinerario y lista de compras (copia local) ---------------- */
  const mirrorKey = (kind, c) => `tfp-mirror::${kind}::${c.uid}::${c.pid}::${c.tripId}`;
  function scopedPlanKey(base, c) { return base + "::" + (c.pid || "sinperfil") + (c.tripId && c.tripId !== "orlando" ? "::" + c.tripId : ""); }
  function readItin(c = ctx()) {
    const m = ls.json(mirrorKey("itin", c), null);
    if (m && Array.isArray(m.dias)) return m;
    const local = ls.json(scopedPlanKey("orlando-itinerario-v1", c), null);
    if (local && Array.isArray(local.dias)) return local;
    return null;
  }
  function readShop(c = ctx()) {
    const m = ls.json(mirrorKey("shop", c), null) || ls.json(scopedPlanKey("outlets-shopping-list", c), null);
    if (!m) return [];
    const done = new Set(m.checked || []);
    return (m.items || []).filter(it => it && it.name && !done.has(it.id) && it.needIt !== false);
  }
  function sortedDays(it, c) {
    const ref = c.trip?.startDate || "";
    return (it?.dias || []).map((d, i) => ({ ...d, _i: i, _iso: dayISO(d.fecha, ref) })).filter(d => d._iso).sort((a, b) => a._iso.localeCompare(b._iso));
  }

  // En Planificación: guardar una copia de lo que llega de la nube para usarla en otras pantallas.
  function mirrorPlanning() {
    const save = () => {
      const c = ctx();
      if (!c.uid || !c.pid) return;
      if (window._tripId) c.tripId = window._tripId;
      if (window._itinFromFb && Array.isArray(window._itinFromFb.dias)) ls.set(mirrorKey("itin", c), JSON.stringify({ dias: window._itinFromFb.dias, hechos: window._itinFromFb.hechos || [], ts: Date.now() }));
      const loc = ls.json(scopedPlanKey("orlando-itinerario-v1", c), null);
      if (loc && Array.isArray(loc.dias) && ls.get(scopedPlanKey("orlando-itinerario-v1", c) + "::pending")) ls.set(mirrorKey("itin", c), JSON.stringify({ ...loc, ts: Date.now() }));
      if (window._shopFromFb && Array.isArray(window._shopFromFb.items)) ls.set(mirrorKey("shop", c), JSON.stringify({ items: window._shopFromFb.items, checked: window._shopFromFb.checked || [], ts: Date.now() }));
    };
    let n = 0; const t = setInterval(() => { save(); if (++n > 20) clearInterval(t); }, 1500);
    ["_setItinData", "_setShopData"].forEach(name => {
      let wrapped = false;
      const wrap = () => {
        const fn = window[name];
        if (typeof fn !== "function" || wrapped || fn.__tfp) return;
        const w = function () { const r = fn.apply(this, arguments); setTimeout(save, 50); return r; };
        w.__tfp = true; window[name] = w; wrapped = true;
      };
      wrap(); setTimeout(wrap, 1500); setTimeout(wrap, 4000);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
    window.addEventListener("pagehide", save);
  }

  // En otras pantallas: si la app ya abrió la base de datos, leer el itinerario directo (funciona sin conexión).
  async function fetchPlanDoc(docId) {
    const c = ctx();
    if (!c.uid || !c.pid) return null;
    try {
      const base = "https://www.gstatic.com/firebasejs/12.12.1/";
      const [appMod, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js")]);
      if (!appMod.getApps().length) return null;
      const db = fs.getFirestore(appMod.getApp());
      const ref = c.tripId === "orlando" ? fs.doc(db, "usuarios", c.uid, "perfiles", c.pid, "orlando", docId)
        : fs.doc(db, "usuarios", c.uid, "perfiles", c.pid, "tripPlanning", c.tripId, "data", docId);
      const snap = await Promise.race([fs.getDoc(ref), new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 8000))]);
      if (!snap.exists()) return null;
      const data = snap.data();
      if (docId === "itinerario" && Array.isArray(data.dias)) ls.set(mirrorKey("itin", c), JSON.stringify({ dias: data.dias, hechos: data.hechos || [], ts: Date.now() }));
      if (docId === "shopping" && Array.isArray(data.items)) ls.set(mirrorKey("shop", c), JSON.stringify({ items: data.items, checked: data.checked || [], ts: Date.now() }));
      return data;
    } catch (_) { return null; }
  }

  /* ---------------- Gastos y presupuesto ---------------- */
  function readExpenses(c = ctx()) {
    const cache = ls.json(`taxusa_gastos_cache_${c.pid}::${c.uid}`, []);
    const pend = ls.json(`taxusa_gastos_pending_${c.pid}::${c.uid}`, []);
    let list = Array.isArray(cache) ? cache.slice() : [];
    try { if (window.TaxflyTravel?.overlayExpenses) list = window.TaxflyTravel.overlayExpenses(list, pend); } catch (_) {}
    (Array.isArray(pend) ? pend : []).forEach(op => { if (op && op.type === "add" && op.data) list.push({ ...op.data, _pending: true }); });
    return list.filter(g => { try { return window.TripContext ? window.TripContext.matches(g, c.tripId) : true; } catch (_) { return true; } });
  }
  function budgetToday(c = ctx()) {
    const T = window.TaxflyTravel;
    const base = Number(ls.get(`taxusa_budget_cache_${c.pid}::${c.uid}` + (c.tripId === "orlando" ? "" : "::" + c.tripId)));
    const exps = readExpenses(c);
    const spent = exps.reduce((s, g) => s + (Number(g.valor) || 0), 0) + (Number(ls.get(`taxusa_maps_budget_cache_${c.pid}::${c.uid}_${c.tripId}`)) || 0);
    const today = todayIn(c.zone);
    const day = g => { const f = Number(g.fecha) || Date.parse(g.fecha); return Number.isFinite(f) && T ? T.localDate(f, c.zone) : ""; };
    const spentToday = exps.filter(g => day(g) === today).reduce((s, g) => s + (Number(g.valor) || 0), 0);
    if (!T || !Number.isFinite(base) || base <= 0) return { spentToday, daily: null, base: null };
    const res = T.readReservations(c.uid, c.pid, c.tripId);
    const b = T.budget(base, spent, res, exps, c.trip);
    const dailyStart = b.days > 0 ? Math.max(0, b.available + spentToday) / b.days : null;
    return { spentToday, daily: dailyStart, base, available: b.available, days: b.days };
  }
  function lightFor(spent, daily) {
    if (!daily) return { cls: "", pct: 0, txt: "" };
    const r = spent / daily;
    return { cls: r >= 1 ? "red" : r >= .75 ? "amber" : "green", pct: Math.min(100, r * 100),
      txt: r >= 1 ? L("Te pasaste del tope de hoy: lo de mañana se ajusta solo.", "Over today's limit: tomorrow adjusts automatically.", "Passou do limite de hoje: amanhã se ajusta sozinho.")
        : r >= .75 ? L("Cerca del tope de hoy.", "Close to today's limit.", "Perto do limite de hoje.")
          : L("Vas bien. Lo que no gastes hoy se suma a los próximos días.", "On track. Whatever you don't spend carries over.", "Tudo certo. O que sobrar passa para os próximos dias.") };
  }

  /* ---------------- Dólar tarjeta ---------------- */
  let fxPromise = null;
  function fxTarjeta() {
    const raw = ls.json("shared-dolarapi-raw-v1", null);
    const pick = d => (Array.isArray(d) ? d.find(x => x.casa === "tarjeta")?.venta : 0) || 0;
    if (raw && raw.data && pick(raw.data)) return Promise.resolve(pick(raw.data));
    if (!fxPromise) fxPromise = fetch("https://dolarapi.com/v1/dolares", { signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined })
      .then(r => r.json()).then(d => { ls.set("shared-dolarapi-raw-v1", JSON.stringify({ data: d, ts: Date.now() })); return pick(d); }).catch(() => 0);
    return fxPromise;
  }
  const arsLine = (amount, rate) => rate && amount > 0 ? `≈ ${ars(amount * rate)} ${L("con dólar tarjeta", "at card rate (ARS)", "no dólar cartão")}` : "";

  /* ---------------- Toast ---------------- */
  function toast(msg) {
    if (window.tfToast) { try { window.tfToast(msg); return; } catch (_) {} }
    let t = $("#tfp-toast");
    if (!t) { t = document.createElement("div"); t.id = "tfp-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3200);
  }

  /* ================= Gasto rápido ================= */
  const CATS = [["🛍️ Compras", L("Compras", "Shopping", "Compras")], ["🍔 Comida", L("Comida", "Food", "Comida")], ["🎢 Entretenimiento", L("Parques", "Parks", "Parques")],
    ["🚗 Transporte", L("Transporte", "Transport", "Transporte")], ["👟 Ropa", L("Ropa", "Clothes", "Roupa")], ["💊 Farmacia", L("Farmacia", "Pharmacy", "Farmácia")],
    ["🏨 Alojamiento", L("Alojamiento", "Lodging", "Hospedagem")], ["✈️ Vuelos", L("Vuelos", "Flights", "Voos")], ["📦 Otros", L("Otros", "Other", "Outros")]];
  const GROUP_CAT = { "🍔 Comida": "comida", "🏨 Alojamiento": "alojamiento", "🚗 Transporte": "transporte", "✈️ Vuelos": "transporte", "🎢 Entretenimiento": "actividad", "🛍️ Compras": "compras", "👟 Ropa": "compras", "💊 Farmacia": "compras" };
  function myGroups(c) {
    const out = [];
    (ls.json("misGrupos", []) || []).forEach(g => {
      const data = ls.json("taxusa_grupo_cache_" + g.id, null);
      const me = data?.miembros?.find(m => m.uid === c.uid && (!m.perfilId || m.perfilId === c.pid)) || data?.miembros?.find(m => m.uid === c.uid);
      if (data && me) out.push({ id: g.id, nombre: g.nombre || data.nombre || "Grupo", data, me });
    });
    return out;
  }
  const memberId = m => m ? m.uid + "::" + (m.perfilId ? m.perfilId : "n:" + String(m.nombre || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()) : "";
  function parseAmount(v) {
    const s = String(v || "").replace(/,/g, ".").replace(/\s+/g, "");
    if (!s || !/^[+-]?\d*\.?\d+([+-]\d*\.?\d+)*$/.test(s)) return NaN;
    const n = (s.match(/[+-]?\d*\.?\d+/g) || []).reduce((a, x) => a + parseFloat(x), 0);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  function buildSheet() {
    if ($("#tfp-sheet")) return $("#tfp-sheet");
    const wrap = document.createElement("div");
    wrap.id = "tfp-sheet"; wrap.className = "tfp-sheet"; wrap.hidden = true;
    wrap.innerHTML = `<div class="tfp-sheet-bg" data-close></div>
      <form class="tfp-sheet-card" role="dialog" aria-modal="true" aria-labelledby="tfp-sheet-title" novalidate>
        <div class="tfp-sheet-grip" aria-hidden="true"></div>
        <div class="tfp-sheet-head"><h2 id="tfp-sheet-title">${L("Cargar gasto", "Add expense", "Adicionar gasto")}</h2>
          <button type="button" class="tfp-icon-btn" data-close aria-label="${L("Cerrar", "Close", "Fechar")}">${ic("x", 20)}</button></div>
        <label class="tfp-amount"><span>USD</span><input id="tfp-amt" inputmode="decimal" autocomplete="off" placeholder="0.00" aria-label="${L("Monto en dólares", "Amount in USD", "Valor em dólares")}"></label>
        <div class="tfp-ars" id="tfp-amt-ars" aria-live="polite"></div>
        <input id="tfp-name" class="tfp-input" placeholder="${L("¿En qué? (ej: Starbucks)", "What for? (e.g. Starbucks)", "Com o quê? (ex: Starbucks)")}" autocomplete="off" maxlength="80">
        <div class="tfp-shop" id="tfp-shop" hidden><div class="tfp-mini">${ic("bag", 14)} ${L("De tu lista de compras", "From your shopping list", "Da sua lista de compras")}</div><div class="tfp-chips" id="tfp-shop-chips"></div></div>
        <div class="tfp-mini">${L("Categoría", "Category", "Categoria")}</div>
        <div class="tfp-chips" id="tfp-cats" role="radiogroup">${CATS.map(([v, l], i) => `<button type="button" role="radio" class="tfp-chip${i ? "" : " on"}" aria-checked="${i ? "false" : "true"}" data-cat="${esc(v)}">${esc(v.split(" ")[0])} ${esc(l)}</button>`).join("")}</div>
        <label class="tfp-group" id="tfp-group" hidden><input type="checkbox" id="tfp-group-on"> <span>${ic("users", 16)} <span id="tfp-group-lbl"></span></span><select id="tfp-group-sel" aria-label="${L("Grupo", "Group", "Grupo")}"></select></label>
        <div class="tfp-light" id="tfp-light"></div>
        <button type="submit" class="tfp-save">${ic("check", 18)} ${L("Guardar gasto", "Save expense", "Salvar gasto")}</button>
      </form>`;
    document.body.appendChild(wrap);
    const form = $("form", wrap), amt = $("#tfp-amt", wrap), arsEl = $("#tfp-amt-ars", wrap);
    let rate = 0; fxTarjeta().then(r => { rate = r; upd(); });
    const upd = () => { const n = parseAmount(amt.value); arsEl.textContent = Number.isFinite(n) ? arsLine(n, rate) : ""; };
    amt.addEventListener("input", upd);
    wrap.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(); });
    $("#tfp-cats", wrap).addEventListener("click", e => {
      const b = e.target.closest(".tfp-chip"); if (!b) return;
      $("#tfp-cats", wrap).querySelectorAll(".tfp-chip").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); });
    });
    $("#tfp-shop-chips", wrap).addEventListener("click", e => {
      const b = e.target.closest(".tfp-chip"); if (!b) return;
      $("#tfp-name", wrap).value = b.dataset.name;
      const cat = b.dataset.cat === "calzado" || b.dataset.cat === "remeras" || b.dataset.cat === "pantalones" || b.dataset.cat === "ropa-deportiva" ? "👟 Ropa" : "🛍️ Compras";
      $(`#tfp-cats .tfp-chip[data-cat="${cat}"]`, wrap)?.click();
      amt.focus();
    });
    wrap.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
    form.addEventListener("submit", e => { e.preventDefault(); saveQuick(); });
    return wrap;
  }
  let lastFocus = null;
  function openSheet() {
    const w = buildSheet(), c = ctx();
    lastFocus = document.activeElement;
    $("#tfp-amt", w).value = ""; $("#tfp-name", w).value = ""; $("#tfp-amt-ars", w).textContent = "";
    const shop = readShop(c).slice(0, 8);
    $("#tfp-shop", w).hidden = !shop.length;
    $("#tfp-shop-chips", w).innerHTML = shop.map(it => `<button type="button" class="tfp-chip" data-name="${esc(it.name + (it.store ? " · " + it.store : ""))}" data-cat="${esc(it.catId || "")}">${esc(it.name)}${it.size ? ` <small>${esc(it.size)}</small>` : ""}</button>`).join("");
    const groups = myGroups(c);
    $("#tfp-group", w).hidden = !groups.length;
    $("#tfp-group-on", w).checked = false;
    if (groups.length) {
      $("#tfp-group-lbl", w).textContent = L("Dividir con el grupo", "Split with group", "Dividir com o grupo");
      $("#tfp-group-sel", w).innerHTML = groups.map(g => `<option value="${esc(g.id)}">${esc(g.nombre)}</option>`).join("");
      $("#tfp-group-sel", w).hidden = groups.length < 2;
    }
    const b = budgetToday(c), lt = lightFor(b.spentToday, b.daily);
    $("#tfp-light", w).innerHTML = b.daily ? `<div class="tfp-light-row"><span>${L("Hoy", "Today", "Hoje")}: <b>${usd(b.spentToday)}</b> ${L("de", "of", "de")} ${usd0(b.daily)}</span></div><div class="tfp-bar ${lt.cls}"><i style="width:${lt.pct}%"></i></div>` : "";
    w.hidden = false; requestAnimationFrame(() => w.classList.add("open"));
    document.documentElement.classList.add("tfp-lock");
    setTimeout(() => $("#tfp-amt", w).focus(), 60);
  }
  function closeSheet() {
    const w = $("#tfp-sheet"); if (!w || w.hidden) return;
    w.classList.remove("open"); document.documentElement.classList.remove("tfp-lock");
    setTimeout(() => { w.hidden = true; }, 200);
    try { lastFocus?.focus?.(); } catch (_) {}
  }
  function saveQuick() {
    const w = $("#tfp-sheet"), c = ctx();
    const amount = parseAmount($("#tfp-amt", w).value);
    if (!Number.isFinite(amount) || amount <= 0) { $("#tfp-amt", w).focus(); $(".tfp-amount", w).classList.add("err"); setTimeout(() => $(".tfp-amount", w).classList.remove("err"), 600); return; }
    if (!c.uid || !c.pid) { toast(L("Iniciá sesión para guardar gastos.", "Sign in to save expenses.", "Entre para salvar gastos.")); return; }
    const cat = $("#tfp-cats .tfp-chip.on", w)?.dataset.cat || "🛍️ Compras";
    const nombre = ($("#tfp-name", w).value || "").trim() || cat.replace(/^\S+\s/, "");
    let tripId = c.tripId; try { tripId = window.TripContext.assign(c.uid, c.pid); } catch (_) {}
    const data = { nombre, valor: amount, cat, fecha: Date.now(), thumb: "", tripId };
    const key = `taxusa_gastos_pending_${c.pid}::${c.uid}`;
    const ops = ls.json(key, []); ops.push({ type: "add", data, ts: Date.now() }); ls.set(key, JSON.stringify(ops));
    // Grupo
    if ($("#tfp-group-on", w)?.checked) {
      const g = myGroups(c).find(x => x.id === $("#tfp-group-sel", w).value) || myGroups(c)[0];
      if (g) {
        const miembros = g.data.miembros || [];
        const gasto = { id: Date.now().toString(), desc: nombre, monto: amount, cat: GROUP_CAT[cat] || "otro", pagadorUid: g.me.uid, pagadorKey: memberId(g.me), pagadorNombre: g.me.nombre,
          fecha: new Date().toLocaleDateString("es-AR"), entre: miembros.map(m => m.uid), entreKeys: miembros.map(memberId) };
        const gk = "taxusa_pending_ops::" + c.uid, gops = ls.json(gk, []);
        gops.push({ type: "add_gasto", groupId: g.id, gasto, uid: c.uid }); ls.set(gk, JSON.stringify(gops));
        try { g.data.gastos = [...(g.data.gastos || []), gasto]; ls.set("taxusa_grupo_cache_" + g.id, JSON.stringify(g.data)); } catch (_) {}
      }
    }
    window.dispatchEvent(new Event("taxfly-pending-updated"));
    try { window.flushPendingGastos?.(); } catch (_) {}
    try { window.taxflyRetryPending?.(); } catch (_) {}
    try { window.refreshHomePendingExpenses?.(); } catch (_) {}
    closeSheet();
    toast(L(`Guardado: ${usd(amount)} · ${nombre}`, `Saved: ${usd(amount)} · ${nombre}`, `Salvo: ${usd(amount)} · ${nombre}`));
    renderToday(); renderStrip();
  }
  function mountFab() {
    if ($("#tfp-fab")) return;
    const b = document.createElement("button");
    b.id = "tfp-fab"; b.className = "tfp-fab"; b.type = "button";
    b.setAttribute("aria-label", L("Cargar gasto rápido", "Quick expense", "Gasto rápido"));
    b.innerHTML = ic("plus", 24) + `<span>${L("Gasto", "Expense", "Gasto")}</span>`;
    b.addEventListener("click", openSheet);
    document.body.appendChild(b);
    const side = document.createElement("button");
    side.id = "tfp-side-add"; side.type = "button";
    side.innerHTML = ic("plus", 18) + `<span>${L("Cargar gasto", "Add expense", "Adicionar gasto")}</span><kbd>G</kbd>`;
    side.addEventListener("click", openSheet);
    document.body.appendChild(side);
    document.addEventListener("keydown", e => {
      if (e.key.toLowerCase() === "g" && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement?.tagName || "") && !document.activeElement?.isContentEditable) { e.preventDefault(); openSheet(); }
    });
  }

  /* ================= Inicio: Hoy + Tu viaje día a día + Documentos a mano ================= */
  const TAGS = [
    [/disney|epcot|magic|hollywood|animal|kingdom|typhoon|blizzard/i, "D", "Disney"],
    [/universal|epic|island|ioa|volcano|citywalk|u\.s/i, "U", "Universal"],
    [/outlet|walmart|compra|mall|target|premium|shopping|florida mall/i, "S", L("Compras", "Shopping", "Compras")],
    [/llegada|vuelta|vuelo|aeropuerto|arrival|flight|salida/i, "V", L("Viaje", "Travel", "Viagem")],
    [/libre|descanso|pileta|piscina|free|rest/i, "N", L("Libre", "Free", "Livre")]
  ];
  const tagOf = name => { for (const [re, k, l] of TAGS) if (re.test(name || "")) return { k, l }; return { k: "P", l: L("Plan", "Plan", "Plano") }; };
  const dayLink = d => `planificacion.html?section=parques&searchDay=${encodeURIComponent(d.id)}`;
  function previewISO(c, days) {
    const p = new URLSearchParams(location.search).get("hoy");
    if (!p) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
    return c.trip?.startDate || days[0]?._iso || null;
  }

  function homeSlot(id, after) {
    let el = document.getElementById(id);
    if (el) return el;
    const wrap = $("body > .wrap"); if (!wrap) return null;
    el = document.createElement("section"); el.id = id;
    const ref = after && $(after, wrap);
    if (ref) ref.after(el); else wrap.appendChild(el);
    return el;
  }

  function renderToday() {
    if (PAGE !== "index.html" && PAGE !== "") return;
    const c = ctx(), it = readItin(c), days = sortedDays(it, c);
    const today = previewISO(c, days) || todayIn(c.zone);
    const inTrip = (c.trip?.startDate && c.trip?.endDate && today >= c.trip.startDate && today <= c.trip.endDate) || days.some(d => d._iso === today);
    const el = homeSlot("tfp-today", ".next-event-card");
    if (!el) return;
    if (!inTrip) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; el.className = "tfp-card tfp-today";
    const day = days.find(d => d._iso === today);
    const done = new Set(it?.hechos || []);
    const blocks = (day?.bloques || []).slice().sort((a, b) => (a.hora || "99:99").localeCompare(b.hora || "99:99"));
    const nowHM = (() => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: c.zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()); } catch (_) { return "00:00"; } })();
    const isPreview = !!new URLSearchParams(location.search).get("hoy");
    const next = blocks.find(b => !done.has(b.id) && (!b.hora || b.hora >= nowHM || isPreview));
    const nDone = blocks.filter(b => done.has(b.id)).length;
    const b = budgetToday(c), lt = lightFor(b.spentToday, b.daily);
    const tag = tagOf(day?.nombre);
    const remind = ls.get("tfp-remind") === "1";
    const park = document.documentElement.classList.contains("tf-park");
    el.innerHTML = `
      <div class="tfp-today-head">
        <div><div class="tfp-eyebrow">${ic("sun", 14)} ${L("Hoy", "Today", "Hoje")} · ${esc(fmtDay(today, { weekday: "long", day: "numeric", month: "long" }))}${isPreview ? ` <span class="tfp-pill">${L("vista previa", "preview", "prévia")}</span>` : ""}</div>
          <h2 class="tfp-today-title">${esc(day?.nombre || L("Día libre", "Free day", "Dia livre"))} <span class="tfp-tag t-${tag.k}">${esc(tag.l)}</span></h2></div>
        <div class="tfp-today-actions">
          <button type="button" class="tfp-ghost${remind ? " on" : ""}" data-act="remind" aria-pressed="${remind}">${ic("bell", 16)} ${remind ? L("Avisos activos", "Reminders on", "Avisos ativos") : L("Avisarme", "Remind me", "Avisar-me")}</button>
          <button type="button" class="tfp-ghost${park ? " on" : ""}" data-act="park" aria-pressed="${park}">${ic("sun", 16)} ${L("Modo parque", "Park mode", "Modo parque")}</button>
        </div>
      </div>
      <div class="tfp-today-grid">
        <div class="tfp-today-plan">
          ${next ? `<div class="tfp-next"><span class="tfp-next-time">${esc(next.hora || "—")}</span><div><div class="tfp-mini">${L("Lo próximo", "Up next", "Próximo")}</div><div class="tfp-next-title">${esc(next.titulo || "")}</div>${next.zona ? `<div class="tfp-sub">${esc(next.zona)}</div>` : ""}</div></div>` : `<div class="tfp-sub">${blocks.length ? L("¡Terminaste todo lo del día!", "All done for today!", "Tudo feito hoje!") : L("No hay bloques cargados para hoy.", "No blocks planned for today.", "Sem blocos para hoje.")}</div>`}
          ${blocks.length ? `<ol class="tfp-blocks">${blocks.slice(0, 6).map(x => `<li class="${done.has(x.id) ? "done" : ""}${x === next ? " now" : ""}"><span>${esc(x.hora || "·")}</span><span>${esc(x.titulo || "")}</span></li>`).join("")}${blocks.length > 6 ? `<li class="more"><span></span><span>+${blocks.length - 6} ${L("más", "more", "mais")}</span></li>` : ""}</ol>
          <div class="tfp-progress"><div class="tfp-bar green"><i style="width:${blocks.length ? nDone / blocks.length * 100 : 0}%"></i></div><span>${nDone}/${blocks.length}</span></div>` : ""}
          ${day ? `<a class="tfp-link" href="${dayLink(day)}">${L("Ver el día completo", "See full day", "Ver o dia completo")} ${ic("arrow", 16)}</a>` : ""}
        </div>
        <div class="tfp-today-money">
          <div class="tfp-mini">${L("Gastado hoy", "Spent today", "Gasto hoje")}</div>
          <div class="tfp-money-big">${usd(b.spentToday)}</div>
          ${b.daily ? `<div class="tfp-sub">${L("Tope del día", "Daily limit", "Limite do dia")}: ${usd0(b.daily)}</div><div class="tfp-bar ${lt.cls}"><i style="width:${lt.pct}%"></i></div><div class="tfp-sub tfp-light-txt">${esc(lt.txt)}</div>` : `<div class="tfp-sub">${L("Cargá un presupuesto en Gastos para ver tu tope diario.", "Set a budget in Expenses to see your daily limit.", "Defina um orçamento em Gastos para ver o limite diário.")}</div>`}
          <button type="button" class="tfp-cta" data-act="add">${ic("plus", 18)} ${L("Cargar gasto", "Add expense", "Adicionar gasto")}</button>
        </div>
      </div>`;
    el.onclick = e => {
      const a = e.target.closest("[data-act]"); if (!a) return;
      if (a.dataset.act === "add") openSheet();
      if (a.dataset.act === "park") { setPark(!document.documentElement.classList.contains("tf-park")); renderToday(); }
      if (a.dataset.act === "remind") toggleRemind().then(renderToday);
    };
  }

  function renderStrip() {
    if (PAGE !== "index.html" && PAGE !== "") return;
    const c = ctx(), it = readItin(c), days = sortedDays(it, c);
    const el = homeSlot("tfp-days", ".widget-budget") ;
    if (!el) return;
    el.className = "tfp-card tfp-days";
    const today = previewISO(c, days) || todayIn(c.zone);
    if (!days.length) {
      el.innerHTML = `<div class="tfp-card-head"><h2>${ic("cal", 18)} ${L("Tu viaje día a día", "Your trip day by day", "Sua viagem dia a dia")}</h2></div>
        <div class="tfp-empty">${L("Abrí Planificación una vez y tu itinerario aparece acá, también sin conexión.", "Open Planning once and your itinerary shows up here, even offline.", "Abra o Planejamento uma vez e o roteiro aparece aqui, também offline.")} <a class="tfp-link" href="planificacion.html?section=parques">${L("Ir a Planificación", "Go to Planning", "Ir ao Planejamento")} ${ic("arrow", 16)}</a></div>`;
      return;
    }
    const done = new Set(it?.hechos || []);
    el.innerHTML = `<div class="tfp-card-head"><h2>${ic("cal", 18)} ${L("Tu viaje día a día", "Your trip day by day", "Sua viagem dia a dia")}</h2><a class="tfp-link" href="planificacion.html?section=parques">${L("Planificación", "Planning", "Planejamento")} ${ic("arrow", 16)}</a></div>
      <div class="tfp-days-row" role="list">${days.map(d => {
        const t = tagOf(d.nombre), n = (d.bloques || []).length, k = (d.bloques || []).filter(b => done.has(b.id)).length;
        const state = d._iso === today ? " today" : d._iso < today ? " past" : "";
        return `<a role="listitem" class="tfp-day${state}" href="${dayLink(d)}"${d._iso === today ? ' aria-current="date"' : ""}>
          <span class="tfp-day-date"><b>${esc(fmtDay(d._iso, { day: "numeric" }))}</b><small>${esc(fmtDay(d._iso, { weekday: "short" }).replace(".", ""))}</small></span>
          <span class="tfp-day-name">${esc(d.nombre || "")}</span>
          <span class="tfp-day-foot"><span class="tfp-tag t-${t.k}">${esc(t.l)}</span>${n ? `<small>${k}/${n}</small>` : ""}</span></a>`;
      }).join("")}</div>`;
    const cur = $(".tfp-day.today", el) || $(".tfp-day:not(.past)", el);
    if (cur) { const row = $(".tfp-days-row", el); row.scrollLeft = Math.max(0, cur.offsetLeft - row.offsetLeft - 12); }
  }

  /* ================= Documentos a mano ================= */
  const pinKey = () => "tfp-pins::" + (ls.get("perfilActivoId") || "");
  const readPins = () => ls.json(pinKey(), []);
  function renderHomeDocs() {
    if (PAGE !== "index.html") return;
    const pins = readPins();
    const el = homeSlot("tfp-docs", "#tfp-days");
    if (!el) return;
    if (!pins.length) { el.hidden = true; return; }
    el.hidden = false; el.className = "tfp-card tfp-docs";
    el.innerHTML = `<div class="tfp-card-head"><h2>${ic("doc", 18)} ${L("Documentos a mano", "Documents at hand", "Documentos à mão")}</h2><a class="tfp-link" href="tickets.html">${L("Todos", "All", "Todos")} ${ic("arrow", 16)}</a></div>
      <div class="tfp-chips">${pins.map(p => `<a class="tfp-chip doc" href="tickets.html?doc=${encodeURIComponent(p.id)}">${ic("doc", 15)} ${esc(p.name)}</a>`).join("")}</div>`;
  }
  function ticketsPins() {
    const list = $("#doc-list"); if (!list) return;
    const decorate = () => {
      const pins = readPins(), ids = new Set(pins.map(p => p.id));
      list.querySelectorAll(".doc-card").forEach(card => {
        const id = (card.getAttribute("onclick") || "").match(/openViewer\('([^']+)'\)/)?.[1];
        if (!id) return;
        let btn = card.querySelector(".tfp-pin");
        if (!btn) {
          btn = document.createElement("button"); btn.type = "button"; btn.className = "tfp-pin";
          const btns = card.querySelector(".doc-pin-slot") || card.querySelector(".doc-btns") || card.querySelector(".doc-top");
          (btns || card).prepend(btn);
          btn.addEventListener("click", ev => {
            ev.stopPropagation();
            const cur = readPins(), on = cur.some(p => p.id === id);
            const name = card.querySelector(".doc-name")?.textContent.trim() || "Documento";
            const next = on ? cur.filter(p => p.id !== id) : [...cur, { id, name }].slice(-8);
            ls.set(pinKey(), JSON.stringify(next)); decorate();
            toast(on ? L("Quitado de «a mano».", "Removed from at hand.", "Removido de à mão.") : L("Fijado: aparece en Inicio y arriba de esta lista.", "Pinned: shows on Home and on top of this list.", "Fixado: aparece no Início e no topo."));
          });
        }
        const on = ids.has(id);
        btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", String(on));
        btn.setAttribute("aria-label", on ? L("Quitar de documentos a mano", "Unpin document", "Desafixar") : L("Tener a mano (fijar)", "Pin document", "Fixar documento"));
        btn.title = btn.getAttribute("aria-label");
        btn.innerHTML = ic("star", 16);
      });
      let bar = $("#tfp-docbar");
      if (!pins.length) { bar?.remove(); return; }
      if (!bar) { bar = document.createElement("div"); bar.id = "tfp-docbar"; bar.className = "tfp-docbar"; list.before(bar); }
      bar.innerHTML = `<div class="tfp-mini">${ic("star", 14)} ${L("A mano", "At hand", "À mão")}</div><div class="tfp-chips">${pins.map(p => `<button type="button" class="tfp-chip doc" data-doc="${esc(p.id)}">${ic("doc", 15)} ${esc(p.name)}</button>`).join("")}</div>`;
      bar.onclick = e => { const b = e.target.closest("[data-doc]"); if (b && window.openViewer) window.openViewer(b.dataset.doc); };
    };
    new MutationObserver(() => { clearTimeout(decorate._t); decorate._t = setTimeout(decorate, 60); }).observe(list, { childList: true });
    decorate();
  }

  /* ================= Recordatorios del itinerario ================= */
  async function toggleRemind() {
    if (ls.get("tfp-remind") === "1") { ls.set("tfp-remind", "0"); toast(L("Avisos desactivados.", "Reminders off.", "Avisos desativados.")); return; }
    let ok = false;
    try { if ("Notification" in window) ok = (Notification.permission === "granted") || (await Notification.requestPermission()) === "granted"; } catch (_) {}
    ls.set("tfp-remind", "1");
    toast(ok ? L("Te aviso 15 minutos antes de cada bloque del día mientras la app esté abierta.", "I'll remind you 15 minutes before each block while the app is open.", "Aviso 15 minutos antes de cada bloco com o app aberto.")
      : L("Sin permiso de notificaciones: te aviso dentro de la app.", "No notification permission: reminders will show in the app.", "Sem permissão: aviso dentro do app."));
    tickReminders();
  }
  function tickReminders() {
    if (ls.get("tfp-remind") !== "1" || !window.TaxflyTravel) return;
    const c = ctx(), it = readItin(c); if (!it) return;
    const today = todayIn(c.zone), day = sortedDays(it, c).find(d => d._iso === today); if (!day) return;
    const fired = ls.json("tfp-fired", {}), now = Date.now(), done = new Set(it.hechos || []);
    (day.bloques || []).forEach(b => {
      if (!b.hora || done.has(b.id)) return;
      const t = window.TaxflyTravel.instant(today, b.hora, c.zone);
      const k = today + ":" + b.id;
      if (!Number.isFinite(t) || fired[k] || now < t - 15 * 60000 || now > t) return;
      fired[k] = now;
      const title = `${b.hora} · ${b.titulo || L("Próximo bloque", "Next block", "Próximo bloco")}`;
      const body = L("Empieza en unos minutos", "Starts in a few minutes", "Começa em alguns minutos") + (b.zona ? " · " + b.zona : "");
      toast("⏰ " + title);
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          const opts = { body, icon: "assets/icon-192.png", badge: "assets/icon-192.png", tag: "tfp-" + k };
          if (navigator.serviceWorker?.ready) navigator.serviceWorker.ready.then(r => r.showNotification(title, opts)).catch(() => new Notification(title, opts));
          else new Notification(title, opts);
        }
      } catch (_) {}
    });
    Object.keys(fired).forEach(k => { if (now - fired[k] > 2 * 864e5) delete fired[k]; });
    ls.set("tfp-fired", JSON.stringify(fired));
  }

  /* ================= Modo parque ================= */
  function setPark(on) {
    document.documentElement.classList.toggle("tf-park", on);
    ls.set("tfp-park", on ? "1" : "0");
    let exit = $("#tfp-park-exit");
    if (on && !exit) {
      exit = document.createElement("button"); exit.id = "tfp-park-exit"; exit.type = "button"; exit.className = "tfp-park-exit";
      exit.innerHTML = `${ic("sun", 16)} ${L("Modo parque · salir", "Park mode · exit", "Modo parque · sair")}`;
      exit.addEventListener("click", () => { setPark(false); renderToday(); });
      document.body.appendChild(exit);
    } else if (!on && exit) exit.remove();
  }

  /* ================= Calculadora: pesos argentinos ================= */
  function calcArs() {
    const targets = ["#final-total", "#cart-total"].map(s => $(s)).filter(Boolean);
    if (!targets.length) return;
    let rate = 0;
    const paint = () => targets.forEach(el => {
      const n = parseFloat((el.textContent || "").replace(/[^\d.]/g, ""));
      let line = el.parentElement.querySelector(":scope > .tfp-ars-line");
      if (!line) { line = document.createElement("div"); line.className = "tfp-ars-line"; el.parentElement.appendChild(line); }
      line.textContent = Number.isFinite(n) && n > 0 ? arsLine(n, rate) : "";
    });
    fxTarjeta().then(r => { rate = r; paint(); });
    targets.forEach(el => new MutationObserver(paint).observe(el, { childList: true, characterData: true, subtree: true }));
  }

  /* ================= PC: título de la página junto al buscador ================= */
  function mountTitle() {
    const host = $("body > .wrap > .app-header"); if (!host) return;
    $(".tf-page-title", host)?.remove();
    const name = {
      "compras.html": L("Gastos", "Expenses", "Gastos"),
      "tax.html": L("Calculadora", "Calculator", "Calculadora"),
      "rutas.html": L("Rutas", "Routes", "Rotas"),
      "unidades.html": L("Ayuda y referencias", "Help & reference", "Ajuda e referências"),
      "lugares.html": L("Lugares", "Places", "Lugares"),
      "grupo.html": L("Grupo", "Group", "Grupo"),
    }[PAGE];
    if (!name) return;
    const h = document.createElement("h1"); h.className = "tf-page-title"; h.textContent = name;
    host.prepend(h);
  }

  /* ================= Ayuda y referencias: equivalencias listas para tocar ================= */
  const QUICK = {
    "grp-temp": ["f", "°F", "°C", v => (v - 32) * 5 / 9, 0, [32, 50, 68, 77, 86, 95]],
    "grp-speed": ["mph", "mph", "km/h", v => v * 1.60934, 0, [25, 35, 45, 55, 65, 70]],
    "grp-weight": ["lb", "lb", "kg", v => v * .453592, 1, [1, 5, 10, 20, 40, 50]],
    "grp-oz": ["oz", "oz", "g", v => v * 28.3495, 0, [1, 4, 6, 8, 12, 16]],
    "grp-liquid": ["floz", "fl oz", "ml", v => v * 29.5735, 0, [8, 12, 16.9, 20, 32, 64]],
    "grp-length": ["ft", "ft", "cm", v => v * 30.48, 0, [1, 3, 5, 5.5, 6, 6.5]],
  };
  function mountUnits() {
    for (const [id, [input, from, to, fn, dec, values]] of Object.entries(QUICK)) {
      const tip = $(`#${id} .group-tip`); if (!tip || $(`#${id} .conv-quick`)) continue;
      const box = document.createElement("div"); box.className = "conv-quick";
      box.innerHTML = values.map(v => `<button type="button" data-v="${v}"><b>${v} ${from}</b><span>${fn(v).toFixed(dec)} ${to}</span></button>`).join("");
      box.addEventListener("click", e => {
        const b = e.target.closest("button"), field = document.getElementById(input); if (!b || !field) return;
        field.value = b.dataset.v; window.conv?.(input);
      });
      tip.before(box);
    }
  }

  /* ================= Grupo (PC): cómo funciona, con un ejemplo ================= */
  function mountGroupInfo() {
    const lobby = $("#s-lobby"); if (!lobby) return;
    $("#tfp-group-info")?.remove();
    const step = (n, t, d) => `<li><i>${n}</i><div><b>${t}</b><span>${d}</span></div></li>`;
    const pay = (who, what, usd) => `<li><b>${who}</b><span>${what}</span><em>USD ${usd}</em></li>`;
    const el = document.createElement("section"); el.id = "tfp-group-info"; el.className = "card";
    el.innerHTML = `<span class="slabel">${L("Cómo funciona", "How it works", "Como funciona")}</span>
      <ol class="tfp-steps">
        ${step(1, L("Creá el grupo", "Create the group", "Crie o grupo"), L("Te da un código de 6 caracteres.", "You get a 6-character code.", "Você recebe um código de 6 caracteres."))}
        ${step(2, L("Pasá el código", "Share the code", "Compartilhe o código"), L("Cada uno entra con su cuenta y vos aprobás quién se suma.", "Everyone joins with their own account and you approve them.", "Cada um entra com a própria conta e você aprova."))}
        ${step(3, L("Carguen los gastos", "Add expenses", "Adicionem os gastos"), L("Con quién pagó alcanza: la app divide y dice quién le debe a quién.", "Just say who paid: the app splits it and shows who owes whom.", "Basta dizer quem pagou: o app divide e mostra quem deve a quem."))}
      </ol>
      <div class="tfp-example">
        <span class="slabel">${L("Ejemplo", "Example", "Exemplo")}</span>
        <div class="tfp-example-cols">
          <ul>${pay("Ana", L("Cena", "Dinner", "Jantar"), 90)}${pay("Beto", L("Combustible", "Gas", "Combustível"), 60)}${pay("Caro", L("Todavía nada", "Nothing yet", "Nada ainda"), 0)}</ul>
          <ul class="res">${pay("Caro → Ana", L("le paga", "pays", "paga"), 40)}${pay("Caro → Beto", L("le paga", "pays", "paga"), 10)}</ul>
        </div>
        <p>${L("Total USD 150: a cada uno le tocan 50.", "USD 150 total: 50 each.", "Total USD 150: 50 para cada um.")}</p>
      </div>`;
    lobby.append(el);
  }

  /* ================= Rutas (PC): los tres pasos ================= */
  function mountRouteSteps() {
    const grid = $("#builder-card .rt-grid"); if (!grid) return;
    $("#tfp-route-steps")?.remove();
    const step = (n, t, d) => `<li><i>${n}</i><div><b>${t}</b><span>${d}</span></div></li>`;
    const ol = document.createElement("ol"); ol.id = "tfp-route-steps"; ol.className = "tfp-steps";
    ol.innerHTML = step(1, L("Punto de partida", "Starting point", "Ponto de partida"), L("Tu alojamiento y los días.", "Your stay and the days.", "Sua hospedagem e os dias."))
      + step(2, L("Paradas", "Stops", "Paradas"), L("Pegá links, subí un CSV o traelas de Planificación.", "Paste links, upload a CSV or bring them from Planning.", "Cole links, envie um CSV ou traga do Planejamento."))
      + step(3, L("Ruta con IA", "AI route", "Rota com IA"), L("Las ordena por día para que manejes menos.", "It orders them by day so you drive less.", "Organiza por dia para dirigir menos."));
    grid.before(ol);
  }
  function mountDesktopExtras() {
    mountTitle();
    if (PAGE === "unidades.html") mountUnits();
    if (PAGE === "grupo.html") mountGroupInfo();
    if (PAGE === "rutas.html") mountRouteSteps();
  }

  /* ================= Resumen para compartir ================= */
  function mountSummary() {
    const anchor = $("#budget-card"); if (!anchor || $("#tfp-summary")) return;
    const card = document.createElement("div");
    card.id = "tfp-summary"; card.className = "tfp-card tfp-summary";
    card.innerHTML = `<div><div class="tfp-mini">${ic("share", 14)} ${L("Resumen del viaje", "Trip summary", "Resumo da viagem")}</div>
      <div class="tfp-sub">${L("Una imagen con tu total, categorías y el día más caro, lista para compartir.", "An image with your total, categories and priciest day, ready to share.", "Uma imagem com total, categorias e dia mais caro, pronta para compartilhar.")}</div></div>
      <button type="button" class="tfp-cta">${ic("share", 18)} ${L("Crear imagen", "Create image", "Criar imagem")}</button>`;
    anchor.after(card);
    $("button", card).addEventListener("click", makeSummary);
  }
  async function makeSummary() {
    const c = ctx(), exps = readExpenses(c);
    if (!exps.length) { toast(L("Todavía no hay gastos para resumir.", "No expenses yet.", "Ainda não há gastos.")); return; }
    const total = exps.reduce((s, g) => s + (Number(g.valor) || 0), 0);
    const byCat = {}; exps.forEach(g => { const k = g.cat || "📦 Otros"; byCat[k] = (byCat[k] || 0) + (Number(g.valor) || 0); });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const byDay = {}; exps.forEach(g => { const f = Number(g.fecha) || Date.parse(g.fecha); if (!Number.isFinite(f)) return; const d = window.TaxflyTravel ? window.TaxflyTravel.localDate(f, c.zone) : new Date(f).toISOString().slice(0, 10); byDay[d] = (byDay[d] || 0) + (Number(g.valor) || 0); });
    const top = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    const base = Number(ls.get(`taxusa_budget_cache_${c.pid}::${c.uid}` + (c.tripId === "orlando" ? "" : "::" + c.tripId)));
    const parks = sortedDays(readItin(c), c).filter(d => /D|U/.test(tagOf(d.nombre).k)).length;
    try { await document.fonts?.load?.("700 40px 'DM Sans'"); } catch (_) {}
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), F = (w, s) => `${w} ${s}px 'DM Sans', system-ui, sans-serif`;
    g.fillStyle = "#0E1320"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#161D2D"; roundRect(g, 60, 60, W - 120, H - 120, 40); g.fill();
    g.fillStyle = "#F5A524"; g.beginPath(); g.arc(130, 140, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1B1203"; g.beginPath(); g.moveTo(112, 148); g.lineTo(152, 128); g.lineTo(140, 160); g.lineTo(133, 150); g.closePath(); g.fill();
    g.fillStyle = "#EEF1F6"; g.font = F(700, 38); g.fillText("TaxFly", 182, 152);
    g.fillStyle = "#A6AFC0"; g.font = F(500, 30); g.fillText(c.trip?.name || "Mi viaje", 120, 250);
    if (c.trip?.startDate && c.trip?.endDate) g.fillText(`${fmtDay(c.trip.startDate, { day: "numeric", month: "short" })} – ${fmtDay(c.trip.endDate, { day: "numeric", month: "short", year: "numeric" })}`, 120, 292);
    g.fillStyle = "#A6AFC0"; g.font = F(600, 28); g.fillText(L("GASTO TOTAL", "TOTAL SPENT", "GASTO TOTAL"), 120, 380);
    g.fillStyle = "#F5A524"; g.font = F(800, 104); g.fillText(usd(total), 120, 490);
    if (Number.isFinite(base) && base > 0) {
      const pct = Math.min(1, total / base);
      g.fillStyle = "#273044"; roundRect(g, 120, 530, W - 240, 18, 9); g.fill();
      g.fillStyle = "#F5A524"; roundRect(g, 120, 530, Math.max(18, (W - 240) * pct), 18, 9); g.fill();
      g.fillStyle = "#A6AFC0"; g.font = F(500, 26); g.fillText(`${Math.round(pct * 100)}% ${L("de", "of", "de")} ${usd0(base)}`, 120, 588);
    }
    let y = 680; g.fillStyle = "#EEF1F6"; g.font = F(700, 32); g.fillText(L("En qué se fue", "Where it went", "Para onde foi"), 120, y); y += 30;
    const max = cats[0]?.[1] || 1;
    cats.forEach(([k, v]) => {
      y += 56; g.fillStyle = "#EEF1F6"; g.font = F(600, 28); g.fillText(k.replace(/^\S+\s/, ""), 120, y);
      g.textAlign = "right"; g.fillText(usd0(v), W - 120, y); g.textAlign = "left";
      g.fillStyle = "#273044"; roundRect(g, 120, y + 14, W - 240, 10, 5); g.fill();
      g.fillStyle = "#F5A524"; roundRect(g, 120, y + 14, Math.max(10, (W - 240) * v / max), 10, 5); g.fill();
    });
    const stats = [[String(exps.length), L("gastos", "expenses", "gastos")], [top ? usd0(top[1]) : "—", top ? L("día más caro · ", "priciest day · ", "dia mais caro · ") + fmtDay(top[0], { day: "numeric", month: "short" }) : ""], [String(parks || "—"), L("días de parque", "park days", "dias de parque")]];
    const sw = (W - 240 - 40) / 3;
    stats.forEach(([a, b], i) => {
      const x = 120 + i * (sw + 20);
      g.fillStyle = "#1E2638"; roundRect(g, x, H - 300, sw, 150, 24); g.fill();
      g.fillStyle = "#EEF1F6"; g.font = F(800, 44); g.fillText(a, x + 26, H - 228);
      g.fillStyle = "#A6AFC0"; g.font = F(500, 22); wrapText(g, b, x + 26, H - 192, sw - 40, 28);
    });
    g.fillStyle = "#8D96A8"; g.font = F(500, 22); g.fillText(L("Hecho con TaxFly", "Made with TaxFly", "Feito com TaxFly"), 120, H - 100);
    cv.toBlob(blob => showSummary(blob, cv.toDataURL("image/png")), "image/png");
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrapText(g, text, x, y, max, lh) { const words = String(text).split(" "); let line = ""; for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > max && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t; } if (line) g.fillText(line, x, y); }
  function showSummary(blob, url) {
    let m = $("#tfp-modal");
    if (!m) { m = document.createElement("div"); m.id = "tfp-modal"; m.className = "tfp-sheet"; document.body.appendChild(m); }
    m.hidden = false;
    m.innerHTML = `<div class="tfp-sheet-bg" data-close></div><div class="tfp-sheet-card tfp-modal-card" role="dialog" aria-modal="true" aria-label="${L("Resumen del viaje", "Trip summary", "Resumo da viagem")}">
      <div class="tfp-sheet-head"><h2>${L("Resumen del viaje", "Trip summary", "Resumo da viagem")}</h2><button type="button" class="tfp-icon-btn" data-close aria-label="${L("Cerrar", "Close", "Fechar")}">${ic("x", 20)}</button></div>
      <img src="${url}" alt="${L("Imagen con el resumen de gastos del viaje", "Trip expense summary image", "Imagem com o resumo de gastos")}" class="tfp-summary-img">
      <div class="tfp-row"><a class="tfp-ghost" download="TaxFly-resumen.png" href="${url}">${L("Descargar", "Download", "Baixar")}</a><button type="button" class="tfp-cta" data-share>${ic("share", 18)} ${L("Compartir", "Share", "Compartilhar")}</button></div></div>`;
    requestAnimationFrame(() => m.classList.add("open"));
    m.onclick = async e => {
      if (e.target.closest("[data-close]")) { m.classList.remove("open"); setTimeout(() => { m.hidden = true; }, 200); }
      if (e.target.closest("[data-share]")) {
        const file = new File([blob], "TaxFly-resumen.png", { type: "image/png" });
        try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "TaxFly" }); else $("a[download]", m).click(); } catch (_) {}
      }
    };
  }

  /* ================= Arranque ================= */
  function start() {
    if (/^(login|profiles|offline|404|mascota|itinerario)\.html$/.test(PAGE)) return;
    if (ls.get("tfp-park") === "1") setPark(true);
    mountFab();
    if (PAGE === "planificacion.html" || PAGE === "lugares.html") mirrorPlanning();
    if (PAGE === "index.html" || PAGE === "") {
      renderToday(); renderStrip(); renderHomeDocs();
      const refresh = () => { renderToday(); renderStrip(); };
      window.addEventListener("taxfly:tripchange", refresh);
      window.addEventListener("taxfly:budget-updated", refresh);
      window.addEventListener("storage", e => { if (/^(taxusa_gastos|tfp-mirror|taxusa_budget)/.test(e.key || "")) refresh(); });
      let tries = 0;
      const pull = async () => { tries++; const a = await fetchPlanDoc("itinerario"); if (a) refresh(); fetchPlanDoc("shopping"); if (!a && tries < 3) setTimeout(pull, 6000); };
      setTimeout(pull, 3500);
      setInterval(renderToday, 60000);
    }
    if (PAGE === "tickets.html") ticketsPins();
    if (PAGE === "tax.html") calcArs();
    mountDesktopExtras();
    let shown = lang();
    document.addEventListener("click", e => { if (e.target.closest(".lang-opt,[data-lang]")) setTimeout(() => { if (lang() !== shown) { shown = lang(); mountDesktopExtras(); } }, 0); });
    if (PAGE === "compras.html") mountSummary();
    tickReminders(); setInterval(tickReminders, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.TaxflyPlus = { openSheet, setPark, makeSummary };
})();
