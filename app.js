const API_URL = "https://" + "script.google" + ".com/macros/s/" +
  "AKfycbw7n1e9DtQuqQrmGoWGF8zr3WgNAtmgL6TwJpHLUhOoA1iEsmhWIRNf43tkrL74rPnK/exec";
const API_KEY = "28100cb35c5d457691ca4f549b240d27";
const BANNERS = [
  { k: "doctor who", src: "./banners/doctor_who.jpg", pos: "center 48%" },
  { k: "wynonna earp", src: "./banners/wynonna_earp.jpg", pos: "center 4%" },
  { k: "stranger things", src: "./banners/stranger_things.jpg", pos: "center 100%" },
  { k: "sense8", src: "./banners/sense8.jpg", pos: "center 36%" },
  { k: "skins", src: "./banners/skins.jpg", pos: "center 22%" },
  { k: "black mirror", src: "./banners/black_mirror.jpg", pos: "62% 52%" },
  { k: "dimension 20", src: "./banners/dimension_20.jpg", pos: "center 45%" }
];
const BOOK_BANNER = { src: "./banners/books.jpg", pos: "center 82%" };
const initUser = localStorage.getItem("rt_user") || localStorage.getItem("rt_profile") || "taylor";
const initDataRaw = localStorage.getItem("rt_data_v16_" + initUser) ||
  localStorage.getItem("rt_data_v15_" + initUser) || localStorage.getItem("rt_data_" + initUser) ||
  '{"fics":[],"books":[],"logs":[],"quotes":[],"notes":[],"down":[]}';
let STATE = {
  user: initUser, url: localStorage.getItem("rt_webapp_url") || API_URL,
  tab: "reading", bookSub: "reading", search: "", sort: "default",
  chip: "ALL", fandom: "", ship: "", dateModes: {}, expanded: {},
  tagOpen: { g1: false, g2: false }, plusOpen: null, detail: null,
  dMenu: false, listIdx: null, lastErr: "",
  data: JSON.parse(initDataRaw), chapters: {},
  queue: JSON.parse(localStorage.getItem("rt_queue_v16") || localStorage.getItem("rt_queue_v15") || localStorage.getItem("rt_queue") || "[]")
};
function normId(v) { return String(v || "").trim().replace(/^url:/i, "").replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase(); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "'" }[c])); }
function todayStr() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
function fmtNum(n) { const v = Number(n) || 0; return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(v); }
function fmtWords(n) { const v = Number(n) || 0; return v >= 1000 ? fmtNum(v) : v + "w"; }
function fmtDate(d) {
  if (!d) return "";
  const s = String(d).trim(), m = s.match(/^(\d{4})-(\d{2}-\d{2})/);
  return m ? m[2] + "-" + m[1].slice(2) : s;
}
function fmtMd(t) {
  return esc(t || "")
    .replace(/\s*Anthology containing:\s*/gi, "<br><br><strong>Anthology containing:</strong><br>")
    .replace(/(^|:\s*|\r?\n)\s*\*\*(.+?)\*\*/g, "$1<br><br><strong>$2</strong><br>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^(<br>)+/, "").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\*/g, "").replace(/\r?\n/g, "<br>");
}
function getBanner(fandom, isBook) {
  if (isBook) return BOOK_BANNER;
  const f = String(fandom || "").toLowerCase();
  return BANNERS.find(b => f.includes(b.k)) || BANNERS[2];
}
function packTags(arr) {
  const rem = [...arr], out = []; let rowLen = 0;
  while (rem.length) {
    let i = rem.findIndex(t => rowLen + t.length + 3 <= 44);
    if (i < 0) { i = 0; rowLen = 0; }
    const pick = rem.splice(i, 1)[0]; out.push(pick); rowLen += pick.length + 3;
    if (rowLen >= 40) rowLen = 0;
  }
  return out;
}
function splitTags(raw) {
  const arr = String(raw || "").split(",").map(t => t.trim()).filter(Boolean), g1 = [], g2 = [];
  arr.forEach(t => { (/^[a-z]/.test(t) || /[.!?]/.test(t) ? g2 : g1).push(t); });
  return { g1: packTags(g1), g2: packTags(g2), all: arr };
}
function cleanLogField(v) { const s = String(v || "").trim(); return /^\d{4}-\d{2}-\d{2}/.test(s) ? "" : s; }
function getFicChapters(fic) { return STATE.chapters[normId(fic.Identifiers)] || []; }
function getCurrentPassLogs(item, isBook) {
  const id = isBook ? String(item["Book Id"] || "") : normId(item.Identifiers);
  const logs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"] || "") : normId(l["Fic ID"])) === id);
  let sIdx = 0;
  logs.forEach((l, i) => { const t = String(l.Type || "").toLowerCase(); if (t.includes("reread") || t === "start") sIdx = i; });
  return logs.slice(sIdx);
}

const BANNERS = [
  { k: "doctor who", src: "./banners/doctor_who.jpg", pos: "center 48%" },
  { k: "wynonna earp", src: "./banners/wynonna_earp.jpg", pos: "center 4%" },
  { k: "stranger things", src: "./banners/stranger_things.jpg", pos: "center 100%" },
  { k: "sense8", src: "./banners/sense8.jpg", pos: "center 36%" },
  { k: "skins", src: "./banners/skins.jpg", pos: "center 22%" },
  { k: "black mirror", src: "./banners/black_mirror.jpg", pos: "62% 52%" },
  { k: "dimension 20", src: "./banners/dimension_20.jpg", pos: "center 45%" }
];
const BOOK_BANNER = { src: "./banners/books.jpg", pos: "center 82%" };
const initUser = localStorage.getItem("rt_user") || localStorage.getItem("rt_profile") || "taylor";
const initDataRaw = localStorage.getItem("rt_data_v16_" + initUser) ||
  localStorage.getItem("rt_data_v15_" + initUser) || localStorage.getItem("rt_data_" + initUser) ||
  '{"fics":[],"books":[],"logs":[],"quotes":[],"notes":[],"down":[]}';
let STATE = {
  user: initUser, url: localStorage.getItem("rt_webapp_url") || API_URL,
  tab: "reading", bookSub: "reading", search: "", sort: "default",
  chip: "ALL", fandom: "", ship: "", dateModes: {}, expanded: {},
  tagOpen: { g1: false, g2: false }, plusOpen: null, detail: null,
  dMenu: false, listIdx: null, lastErr: "",
  data: JSON.parse(initDataRaw), chapters: {},
  queue: JSON.parse(localStorage.getItem("rt_queue_v16") || localStorage.getItem("rt_queue_v15") || localStorage.getItem("rt_queue") || "[]")
};
function normId(v) { return String(v || "").trim().replace(/^url:/i, "").replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase(); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "'" }[c])); }
function todayStr() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
function fmtNum(n) { const v = Number(n) || 0; return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(v); }
function fmtWords(n) { const v = Number(n) || 0; return v >= 1000 ? fmtNum(v) : v + "w"; }
function fmtDate(d) {
  if (!d) return "";
  const s = String(d).trim(), m = s.match(/^(\d{4})-(\d{2}-\d{2})/);
  return m ? m[2] + "-" + m[1].slice(2) : s;
}
function fmtMd(t) {
  return esc(t || "")
    .replace(/\s*Anthology containing:\s*/gi, "<br><br><strong>Anthology containing:</strong><br>")
    .replace(/(^|:\s*|\r?\n)\s*\*\*(.+?)\*\*/g, "$1<br><br><strong>$2</strong><br>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^(<br>)+/, "").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\*/g, "").replace(/\r?\n/g, "<br>");
}
function getBanner(fandom, isBook) {
  if (isBook) return BOOK_BANNER;
  const f = String(fandom || "").toLowerCase();
  return BANNERS.find(b => f.includes(b.k)) || BANNERS[2];
}
function packTags(arr) {
  const rem = [...arr], out = []; let rowLen = 0;
  while (rem.length) {
    let i = rem.findIndex(t => rowLen + t.length + 3 <= 44);
    if (i < 0) { i = 0; rowLen = 0; }
    const pick = rem.splice(i, 1)[0]; out.push(pick); rowLen += pick.length + 3;
    if (rowLen >= 40) rowLen = 0;
  }
  return out;
}
function splitTags(raw) {
  const arr = String(raw || "").split(",").map(t => t.trim()).filter(Boolean), g1 = [], g2 = [];
  arr.forEach(t => { (/^[a-z]/.test(t) || /[.!?]/.test(t) ? g2 : g1).push(t); });
  return { g1: packTags(g1), g2: packTags(g2), all: arr };
}
function cleanLogField(v) { const s = String(v || "").trim(); return /^\d{4}-\d{2}-\d{2}/.test(s) ? "" : s; }
function getFicChapters(fic) { return STATE.chapters[normId(fic.Identifiers)] || []; }
function getCurrentPassLogs(item, isBook) {
  const id = isBook ? String(item["Book Id"] || "") : normId(item.Identifiers);
  const logs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"] || "") : normId(l["Fic ID"])) === id);
  let sIdx = 0;
  logs.forEach((l, i) => { const t = String(l.Type || "").toLowerCase(); if (t.includes("reread") || t === "start") sIdx = i; });
  return logs.slice(sIdx);
}
function getProgressInfo(item, isBook) {
  const logs = getCurrentPassLogs(item, isBook);
  if (isBook) {
    let lp = 0; logs.forEach(l => { lp += Number(l["Pages Read"]) || 0; });
    const tp = Number(item["Number of Pages"]) || 0;
    return { maxCh: 0, loggedWords: 0, loggedPages: lp, pill: lp > 0 ? lp + "/" + (tp || "?") + "p" : "" };
  }
  let maxCh = 0, loggedWords = 0;
  logs.forEach(l => {
    loggedWords += Number(cleanLogField(l["Words Logged"])) || 0;
    cleanLogField(l["Chapters Read"]).split(/[-,\s]+/).forEach(tok => { const n = parseInt(tok, 10); if (!isNaN(n) && n > maxCh) maxCh = n; });
  });
  const rawCh = String(item.Chapters || "").replace(/^'/, ""), totCh = rawCh.includes("/") ? rawCh.split("/")[1] : rawCh;
  return { maxCh, loggedWords, loggedPages: 0, pill: maxCh > 0 ? maxCh + "/" + (totCh || "?") : "" };
}
function formatStatsPill(fic, hasProg, isWipTab) {
  const st = String(fic["Short Status"] || ""), ok = st.includes("✅"), zzz = st.includes("😴");
  const emoji = isWipTab ? "😴" : (ok ? "✅" : zzz ? "😴" : "");
  const rawCh = String(fic.Chapters || "").replace(/^'/, "");
  let chDisp = rawCh;
  if (rawCh.includes("/")) { const [a, b] = rawCh.split("/"); chDisp = a === b ? a : rawCh; }
  const parts = [!hasProg && chDisp ? chDisp + "ch" : "", fic.Words ? fmtWords(fic.Words) : "", fic["Kobo Pages"] ? fic["Kobo Pages"] + "p" : ""].filter(Boolean).join(" • ");
  return parts ? `<span class="pill purple">${emoji ? emoji + " " : ""}${esc(parts)}</span>` : "";
}
function renderDatePill(item, key, isBook) {
  const mode = STATE.dateModes[key] || (isBook ? "read" : "pub");
  const raw = isBook
    ? (mode === "start" ? (item["Date Started"] || item["Date Read"]) : (item["Date Read"] || item["Date Started"]))
    : (mode === "upd" ? (item["Date Updated"] || item["Date Published"]) : (item["Date Published"] || item["Date Updated"]));
  const val = fmtDate(raw), cls = (!isBook && mode === "upd") || (isBook && mode === "start") ? "pill purple tap" : "pill tap";
  return val ? `<span class="${cls}" onclick="toggleDate(event,'${esc(key)}',${isBook})">${esc(val)}</span>` : "";
}
function toggleDate(e, key, isBook) {
  e.stopPropagation();
  const cur = STATE.dateModes[key] || (isBook ? "read" : "pub");
  STATE.dateModes[key] = isBook ? (cur === "read" ? "start" : "read") : (cur === "pub" ? "upd" : "pub");
  render(); if (STATE.detail) renderDetail();
}
function saveLocal() {
  localStorage.setItem("rt_data_v16_" + STATE.user, JSON.stringify(STATE.data));
  localStorage.setItem("rt_data_" + STATE.user, JSON.stringify(STATE.data));
  localStorage.setItem("rt_queue_v16", JSON.stringify(STATE.queue));
}
function queueAction(act) { STATE.queue.push({ ...act, profile: STATE.user }); saveLocal(); flushQueue(); }
async function flushQueue() {
  if (!STATE.queue.length || !STATE.url) return;
  const pill = document.getElementById("syncPill");
  if (pill) { pill.textContent = "Syncing..."; pill.className = "sync-pill"; }
  while (STATE.queue.length) {
    const act = STATE.queue[0], payload = { key: API_KEY, user: act.profile || STATE.user, ...act };
    delete payload.profile;
    try {
      const res = await fetch(STATE.url, { method: "POST", body: JSON.stringify(payload) }), j = await res.json();
      if (!j || !j.ok) { STATE.lastErr = j?.error || "POST rejected"; break; }
      STATE.queue.shift(); saveLocal();
    } catch (e) { STATE.lastErr = String(e?.message || e); break; }
  }
  if (pill) {
    pill.textContent = STATE.queue.length ? `Queued (${STATE.queue.length})` : "Synced";
    pill.className = STATE.queue.length ? "sync-pill err" : "sync-pill ok";
  }
}
async function syncNow(manual) {
  const pill = document.getElementById("syncPill");
  if (pill) { pill.textContent = "Syncing..."; pill.className = "sync-pill"; }
  try {
    const r2 = await fetch("./chapters.json?v=16");
    if (r2 && r2.ok) {
      const j2 = await r2.json(), map = {};
      (j2.chapters || []).forEach(c => { const k = normId(c[0]); if (k) (map[k] = map[k] || []).push(c); });
      STATE.chapters = map;
    }
  } catch {}
  await flushQueue();
  try {
    const r1 = await fetch(`${STATE.url}?key=${API_KEY}&user=${STATE.user}`);
    const raw = await r1.json(), js = (raw && raw.data) ? raw.data : raw;
    if (js && (js.fics || js.Fics)) {
      STATE.data = { fics: js.fics || js.Fics || [], books: js.books || js.Books || [], logs: js.logs || js.Reading_Log || [], quotes: js.quotes || js.Quotes || [], notes: js.notes || js.Notes || [], down: js.down || js.Down || [] };
      STATE.lastErr = ""; saveLocal();
    }
    if (pill) { pill.textContent = "Synced"; pill.className = "sync-pill ok"; }
    render();
  } catch (e) {
    STATE.lastErr = String(e?.message || e);
    if (pill) { pill.textContent = manual ? "Offline" : "Cached"; pill.className = "sync-pill err"; }
    render();
  }
}
function toggleUser() {
  STATE.user = STATE.user === "taylor" ? "char" : "taylor";
  localStorage.setItem("rt_user", STATE.user);
  const raw = localStorage.getItem("rt_data_v16_" + STATE.user) || localStorage.getItem("rt_data_v15_" + STATE.user) || localStorage.getItem("rt_data_" + STATE.user);
  if (raw) STATE.data = JSON.parse(raw);
  render(); syncNow(true);
}
function toggleFav(idx, isBook) {
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  if (!item) return;
  item.Favorite = String(item.Favorite || "").toLowerCase() === "yes" ? "" : "Yes";
  saveLocal();
  queueAction({ action: "upsert", tab: isBook ? "Books" : "Fics", keyCol: isBook ? "Book Id" : "Identifiers", row: { [isBook ? "Book Id" : "Identifiers"]: isBook ? item["Book Id"] : item.Identifiers, Favorite: item.Favorite } });
  render(); if (STATE.detail) renderDetail();
}
function toggleNeedsUpdate(idx) {
  const f = STATE.data.fics[idx];
  if (!f) return;
  f["Needs Update"] = String(f["Needs Update"] || "").toLowerCase() === "yes" ? "" : "Yes";
  saveLocal();
  queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, "Needs Update": f["Needs Update"] } });
  render(); if (STATE.detail) renderDetail();
}
function cycleGrade(idx, field) {
  const f = STATE.data.fics[idx], order = ["", "Green", "Yellow", "Red"];
  if (!f) return;
  f[field] = order[(order.indexOf(String(f[field] || "")) + 1) % order.length];
  saveLocal();
  queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, [field]: f[field] } });
  renderDetail();
}
function gPill(lbl, val, idx, field) {
  const v = String(val || "").trim();
  const c = v === "Green" ? "g-green" : v === "Yellow" ? "g-yellow" : v === "Red" ? "g-red" : "";
  return `<span class="pill ${c} tap" onclick="cycleGrade(${idx},'${field}')">${v ? esc(lbl) : esc(lbl) + ": Set"}</span>`;
}
function renderPlusMenu(idx, isBook) {
  const chBtn = !isBook ? `<button onclick="closePlus();openLogChapterModal(${idx})">+ Log Ch.</button>` : `<button onclick="closePlus();openLogPagesModal(${idx})">+ Log Pg.</button>`;
  return `<div class="plus-menu" onclick="event.stopPropagation()">${chBtn}<button onclick="closePlus();openQuoteModal(${idx},${isBook})">+ Quote</button><button onclick="closePlus();openNoteModal(${idx},${isBook})">+ Note</button></div>`;
}
function togglePlus(ev, id) { ev.stopPropagation(); STATE.plusOpen = STATE.plusOpen === id ? null : id; render(); }
function closePlus() { STATE.plusOpen = null; }
function renderActiveCard(item, idx, isBook, onHoldView) {
  const b = getBanner(item.Fandom, isBook), fav = String(item.Favorite || "").toLowerCase() === "yes";
  const needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes", prog = getProgressInfo(item, isBook);
  const key = (isBook ? "bk_" : "fc_") + idx, isOpen = !!STATE.expanded[key], yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, !!prog.pill, false);
  const tags = isBook ? { all: [] } : splitTags(item.Tags), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = isBook ? [] : String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const actBtn = onHoldView ? `<button class="btn-pill sm" onclick="resumeItem(${idx},${isBook})">Resume</button>` : "";
  const sub = isBook ? esc(item.Author) : `${esc(item.Author)} • ${esc(item.Fandom)}`;
  const row2 = !isBook ? `<div class="pill-row">${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${item.Ship ? `<span class="pill">${esc(item.Ship)}</span>` : ""}<button class="exp-btn" onclick="STATE.expanded['${key}']=!STATE.expanded['${key}'];render()">${isOpen ? "▲" : "▼"}</button></div>` : "";
  const expBox = isOpen && !isBook ? `<div class="exp-box"><button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>` : "";
  return `<div class="card">${needsUpd ? `<div class="update-ribbon"></div>` : ""}<div class="banner-wrap"><img src="${b.src}" style="object-position:${b.pos}" /><div class="banner-actions">${actBtn}<button class="round-btn" onclick="togglePlus(event,'${key}')">+</button><button class="round-btn ${fav ? "fav-on" : ""}" onclick="toggleFav(${idx},${isBook})">♥</button>${STATE.plusOpen === key ? renderPlusMenu(idx, isBook) : ""}</div></div><div class="title-box" onclick="openDetail(${idx},${isBook})"><div class="card-title">${esc(item.Title)}</div><div class="card-sub">${sub}</div></div><div class="card-body"><div class="pill-row">${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, key, isBook)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}${isBook && item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}<button class="btn-pill pink sm" style="margin-left:auto" onclick="openFinishModal(${idx},${isBook})">Finish</button></div>${row2}${expBox}</div></div>`;
}
function renderCompactCard(item, idx, isBook, sub) {
  const fav = String(item.Favorite || "").toLowerCase() === "yes", needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes";
  const key = (isBook ? "bk_" : "fc_") + idx, isOpen = !!STATE.expanded[key], isWip = !isBook && STATE.tab === "wip", isRtd = !isBook && STATE.tab === "rtd";
  const actLbl = isBook ? (sub === "rtd" ? "+ Reread" : "+ Start") : (isRtd ? "+ Reread" : "+ Start");
  const actFn = isBook ? (sub === "rtd" ? `startReread(${idx},true)` : (sub === "reading" ? (item["Exclusive Shelf"] === "on-hold" ? `resumeItem(${idx},true)` : `openFinishModal(${idx},true)`) : `startReading(${idx},true)`)) : (isRtd ? `startReread(${idx},false)` : `startReading(${idx},false)`);
  const btnTxt = isBook && sub === "reading" ? (item["Exclusive Shelf"] === "on-hold" ? "Resume" : "Finish") : actLbl;
  const prog = isBook ? getProgressInfo(item, true) : { pill: "" }, yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const finCnt = isBook ? STATE.data.logs.filter(l => String(l["Book ID"]) === String(item["Book Id"]) && (String(l.Type || "").toLowerCase().includes("finish") || String(l.Type || "").toLowerCase().includes("goodreads"))).length : 0;
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, false, isWip);
  const tags = isBook ? { all: [] } : splitTags(item.Tags), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = isBook ? [] : String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const row2 = isBook
    ? `<span class="pill author-pill">${esc(item.Author)}</span>${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, key, true)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}`
    : `<span class="pill author-pill">${esc(item.Author)}</span>${renderDatePill(item, key, false)}${stats}`;
  const row3 = isBook
    ? `${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}${finCnt > 1 ? `<span class="pill">${finCnt}x</span>` : ""}`
    : `${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${item.Ship ? `<span class="pill">${esc(item.Ship)}</span>` : ""}<button class="exp-btn" onclick="STATE.expanded['${key}']=!STATE.expanded['${key}'];render()">${isOpen ? "▲" : "▼"}</button>`;
  const expBox = isOpen && !isBook ? `<div class="exp-box"><button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>` : "";
  return `<div class="card compact-card">${needsUpd ? `<div class="update-ribbon"></div>` : ""}<div class="cmp-band"><div class="c-title" onclick="openDetail(${idx},${isBook})">${fav ? "♥ " : ""}${esc(item.Title)}</div><button class="btn-pill pink sm" onclick="${actFn}">${btnTxt}</button></div><div class="cmp-inner"><div class="pill-row">${row2}</div><div class="pill-row">${row3}</div>${expBox}</div></div>`;
}
function toggleTagSec(sec) { STATE.tagOpen[sec] = !STATE.tagOpen[sec]; if (STATE.listIdx != null) openListPopup(STATE.listIdx, "tags"); }
function openListPopup(idx, kind) {
  STATE.listIdx = idx;
  const fromDet = STATE.detail && STATE.detail.idx === idx && !STATE.detail.isBook, f = STATE.data.fics[idx], mc = document.getElementById("modalCard");
  mc.classList.add("auto-h"); let body = "", title = "";
  if (kind === "tags") {
    const t = splitTags(f.Tags); title = "Tags (" + t.all.length + ")";
    const g1H = STATE.tagOpen.g1 ? `<div class="tag-grid">${t.g1.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>` : "";
    const g2H = STATE.tagOpen.g2 ? `<div class="tag-grid">${t.g2.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>` : "";
    body = (t.g1.length ? `<button class="tag-acc" onclick="toggleTagSec('g1')"><span>Standard/Trope (${t.g1.length})</span><span>${STATE.tagOpen.g1 ? "▲" : "▼"}</span></button>${g1H}` : "")
      + (t.g2.length ? `<div style="margin-top:6px"><button class="tag-acc" onclick="toggleTagSec('g2')"><span>Author Commentary (${t.g2.length})</span><span>${STATE.tagOpen.g2 ? "▲" : "▼"}</span></button>${g2H}</div>` : "");
  } else if (kind === "chars") {
    const arr = String(f.Characters || "").split(",").map(s => s.trim()).filter(Boolean); title = "Characters (" + arr.length + ")";
    body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`;
  } else {
    const arr = String(f.Relationships || "").split(",").map(s => s.trim()).filter(Boolean); title = "Relationships (" + arr.length + ")";
    body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`;
  }
  const backBtn = fromDet ? `<button class="btn-pill" onclick="renderDetail()">Back to Detail</button>` : `<button class="btn-pill" onclick="closeModal()">Close</button>`;
  mc.innerHTML = `<div class="form-box"><h3>${title}</h3><div>${body}</div><div class="row-btns">${backBtn}</div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function openDetail(idx, isBook, tabIdx) {
  STATE.detail = { idx, isBook, tab: tabIdx || 0 }; STATE.dMenu = false;
  document.getElementById("modalBackdrop").classList.remove("hidden");
  renderDetail();
}
function closeModal() {
  if (STATE.detail && document.querySelector("#modalCard .form-box")) { renderDetail(); return; }
  STATE.detail = null; STATE.dMenu = false;
  document.getElementById("modalBackdrop").classList.add("hidden");
}
function renderDetail() {
  if (!STATE.detail) return;
  const { idx, isBook, tab } = STATE.detail, item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  if (!item) return closeModal();
  const mc = document.getElementById("modalCard"); mc.classList.remove("auto-h");
  const b = getBanner(item.Fandom, isBook), fav = String(item.Favorite || "").toLowerCase() === "yes", idVal = isBook ? String(item["Book Id"]) : normId(item.Identifiers);
  const st = isBook ? String(item["Exclusive Shelf"] || "") : String(item["Reading Status"] || "");
  const isAct = isBook ? st === "currently-reading" : st === "Reading", isHold = isBook ? st === "on-hold" : st === "On Hold";
  const needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes", ao3 = !isBook ? String(item.Identifiers || "").replace(/^url:/i, "") : "";
  const prog = getProgressInfo(item, isBook), chs = isBook ? [] : getFicChapters(item), yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const qts = STATE.data.quotes.filter(q => (isBook ? String(q["Book ID"]) === idVal : normId(q["Fic ID"]) === idVal));
  const nts = STATE.data.notes.filter(n => (isBook ? String(n["Book ID"]) === idVal : normId(n["Fic ID"]) === idVal));
  const lgs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"]) === idVal : normId(l["Fic ID"]) === idVal) && (!isBook || l["Date Started"] || l["Date Finished"] || l["Local Date"]));
  const tList = isBook ? [`Summary`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${lgs.length}`] : [`Summary`, `Chapters ${chs.length}`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${lgs.length}`];
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, !!prog.pill, st === "WIP");
  const metaRow = isBook ? `${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, "d_b_" + idx, true)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}` : `${renderDatePill(item, "d_f_" + idx, false)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${item.Ship ? `<span class="pill">${esc(item.Ship)}</span>` : ""}`;
  let mItems = `<button onclick="toggleFav(${idx},${isBook});STATE.dMenu=false;renderDetail()">${fav ? "♥ Favorited" : "♡ Favorite"}</button>`;
  if (isAct) mItems += `<button onclick="STATE.dMenu=false;holdItem(${idx},${isBook})">⏸ On Hold</button><button onclick="STATE.dMenu=false;openFinishModal(${idx},${isBook})">✓ Finish</button>`;
  else if (isHold) mItems += `<button onclick="STATE.dMenu=false;resumeItem(${idx},${isBook})">▶ Resume</button>`;
  else if ((!isBook && st === "RTD") || (isBook && st === "read")) mItems += `<button onclick="STATE.dMenu=false;startReread(${idx},${isBook})">↻ Reread</button>`;
  else mItems += `<button onclick="STATE.dMenu=false;startReading(${idx},${isBook})">▶ Start Reading</button>`;
  mItems += `<button onclick="STATE.dMenu=false;openPastReadModal(${idx},${isBook})">+ Log Past Read</button>`;
  if (ao3) mItems += `<button onclick="STATE.dMenu=false;window.open('${esc(ao3)}','_blank')">🌐 Open on AO3</button>`;
  if (!isBook) mItems += `<button onclick="STATE.dMenu=false;toggleNeedsUpdate(${idx})">⚑ Needs Update</button><button onclick="STATE.dMenu=false;sendToChar(${idx})">↗ Send to Char</button>`;
  const menuHtml = STATE.dMenu ? `<div class="d-menu" onclick="event.stopPropagation()">${mItems}</div>` : "";
  const logicalTab = isBook && tab > 0 ? tab + 1 : tab; let paneHtml = "";
  if (logicalTab === 0) {
    if (isBook) paneHtml = fmtMd([item.Genre ? "Genre: " + item.Genre : "", item["Date Started"] ? "Started: " + fmtDate(item["Date Started"]) : "", item["Date Read"] ? "Read: " + fmtDate(item["Date Read"]) : "", item.Notes || ""].filter(Boolean).join("\n\n") || "No additional book details.");
    else {
      const tags = splitTags(item.Tags), chars = String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
      paneHtml = `${fmtMd(item.Comments || "No summary.")}<div class="pill-row" style="margin-top:8px"><button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>`;
    }
  } else if (logicalTab === 1) {
    const isAnth = chs.some((x, i) => i > 0 && x[2] !== chs[0][2]); let lastPart = "";
    paneHtml = chs.length ? chs.map(c => { const num = Number(c[1]) || 0, pH = isAnth && c[2] && c[2] !== lastPart ? `<div class="ch-part-head">${esc(c[2])}</div>` : ""; if (c[2]) lastPart = c[2]; const done = num <= prog.maxCh ? "✓ " : "", an = c[7] === "Yes" ? ` <span class="pill" style="padding:1px 5px;font-size:9px">AN</span>` : ""; return `${pH}<div class="ch-row" onclick="openLogChapterModal(${idx},${num})"><div>${done}${num}. ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}${an} <span style="font-size:10px;color:var(--muted)">• ${esc(fmtDate(c[5]))}</span></div><span class="pill purple">${fmtWords(c[6])}</span></div>`; }).join("") : `<i>No chapters cataloged.</i>`;
  } else if (logicalTab === 2) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openQuoteModal(${idx},${isBook})">+ Add Quote</button></div>` + (qts.length ? qts.map(q => { const cleanQ = String(q.Quote || "").replace(/^["\u201C]+|["\u201D]+$/g, ""), meta = [String(q["Page or Chapter"] || "").replace(/\s*\u2014\s*/g, " • "), fmtDate(q["Date Added"])].filter(Boolean).join(" • "); return `<div class="log-card"><div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(meta)}</div><div style="margin-top:2px">"${esc(cleanQ)}"</div></div>`; }).join("") : `<i>No quotes yet.</i>`);
  } else if (logicalTab === 3) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openNoteModal(${idx},${isBook})">+ Add Note</button></div>` + (nts.length ? nts.map(n => `<div class="log-card"><div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(fmtDate(n.Date))}</div><div style="margin-top:2px">${esc(n.Note)}</div></div>`).join("") : `<i>No notes yet.</i>`);
  } else {
    const addFn = isBook ? `openLogPagesModal(${idx})` : `openLogChapterModal(${idx})`, wcRow = !isBook ? `<div class="pill-row">${gPill("W", item.W, idx, "W")}${gPill("C", item.C, idx, "C")}</div>` : "";
    paneHtml = `<div class="pill-row" style="justify-content:space-between;margin-bottom:5px"><button class="btn-pill pink sm" onclick="${addFn}">+ Add Log</button>${wcRow}</div>` + (lgs.length ? lgs.map(l => { const ds = fmtDate(l["Date Started"]), df = fmtDate(l["Date Finished"] || l["Local Date"]), dtTxt = [ds ? "Start Date: " + ds : "", df ? "Finish Date: " + df : ""].filter(Boolean).join(" • "), chC = cleanLogField(l["Chapters Read"]), wC = cleanLogField(l["Words Logged"]), pRaw = cleanLogField(l["Pages Read"]) || (isBook ? (cleanLogField(l["Pages Range"]) || (/^\d+-\d+$/.test(wC) ? wC : "")) : ""), pNum = pRaw.includes("-") ? pRaw.split("-").pop() : pRaw, det = [!isBook && chC ? "Ch: " + esc(chC) : "", pNum ? esc(pNum) + "p" : "", !isBook && Number(wC) > 0 ? fmtWords(wC) : ""].filter(Boolean).join(" • "); return `<div class="log-card"><div style="display:flex;justify-content:space-between;align-items:center"><strong>${esc(dtTxt || "Undated")}</strong>${l["Log ID"] ? `<button class="del-x" onclick="delLog('${esc(l["Log ID"])}')">×</button>` : ""}</div>${det ? `<div style="font-size:11px;color:var(--muted);margin-top:2px">${det}</div>` : ""}</div>`; }).join("") : `<i>No reading logs yet.</i>`);
  }
  mc.innerHTML = `${needsUpd ? `<div class="update-ribbon"></div>` : ""}<div class="d-banner"><img src="${b.src}" style="object-position:${b.pos}" /></div><div class="d-acts"><div class="d-ibtn" onclick="STATE.dMenu=!STATE.dMenu;renderDetail()">⋯</div><div class="d-ibtn" onclick="closeModal()">✕</div></div>${menuHtml}<div class="d-title-box"><div class="card-title">${esc(item.Title)}</div><div class="card-sub">${isBook ? esc(item.Author) : `${esc(item.Author)} • ${esc(item.Fandom)}`}</div></div><div class="d-body"><div class="pill-row">${metaRow}</div><div class="d-tabs">${tList.map((t, i) => `<button class="d-tab ${i === tab ? "active" : ""}" onclick="STATE.detail.tab=${i};renderDetail()">${t}</button>`).join("")}</div><div class="d-pane">${paneHtml}</div></div>`;
}
function delLog(logId) { if (!logId || !confirm("Delete this reading log entry?")) return; STATE.data.logs = STATE.data.logs.filter(l => String(l["Log ID"]) !== String(logId)); saveLocal(); queueAction({ action: "delete", tab: "Reading_Log", keyCol: "Log ID", keyVal: logId }); render(); if (STATE.detail) renderDetail(); }
function sendToChar(idx) { queueAction({ action: "sendToChar", fic: STATE.data.fics[idx] }); alert("Sent to Char TBR."); }
function openFinishModal(idx, isBook) {
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx], prog = getProgressInfo(item, isBook), remW = Math.max(0, (Number(item.Words) || 0) - prog.loggedWords);
  const gOpts = ["", "Green", "Yellow", "Red"], wSel = gOpts.map(v => `<option value="${v}" ${item.W === v ? "selected" : ""}>${v || "Not set"}</option>`).join(""), cSel = gOpts.map(v => `<option value="${v}" ${item.C === v ? "selected" : ""}>${v || "Not set"}</option>`).join("");
  const fav = String(item.Favorite || "").toLowerCase() === "yes", mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>Finish — ${esc(item.Title)}</h3>${!isBook ? `<div style="font-size:11.5px;color:var(--muted)">Remaining words to log: <strong>${remW.toLocaleString()}w</strong></div><div class="sf-grid"><label>Writing [W]<select id="finW">${wSel}</select></label><label>Content [C]<select id="finC">${cSel}</select></label></div>` : `<label class="char-opt"><input type="checkbox" id="finFav" ${fav ? "checked" : ""}><span>Mark Favorite (♥)</span></label>`}<label>Finish Date<input id="finDate" type="date" value="${todayStr()}"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitFinish(${idx},${isBook},${remW})">Confirm Finish</button></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitFinish(idx, isBook, remW) {
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx], dt = document.getElementById("finDate").value || todayStr();
  if (isBook) { const fVal = document.getElementById("finFav")?.checked ? "Yes" : ""; item["Exclusive Shelf"] = "read"; item["Date Read"] = dt; item.Favorite = fVal; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "read", "Date Read": dt, Favorite: fVal } }); }
  else { const w = document.getElementById("finW").value, c = document.getElementById("finC").value; item["Reading Status"] = "RTD"; item.W = w; item.C = c; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "RTD", W: w, C: c } }); }
  const logRow = { "Log ID": "log_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Type: "Finish", "Date Started": String(item["Date Started"] || "").slice(0, 10) || dt, "Date Finished": dt, "Words Logged": isBook ? "" : remW, "Pages Range": "", "Pages Read": isBook ? (item["Number of Pages"] || "") : (item["Kobo Pages"] || ""), "Chapters Read": isBook ? "" : String(item.Chapters || "").replace(/^'/, ""), "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt };
  STATE.data.logs.push(logRow); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: logRow }); closeModal(); render();
}
function holdItem(idx, isBook) { const item = (isBook ? STATE.data.books : STATE.data.fics)[idx]; if (isBook) { item["Exclusive Shelf"] = "on-hold"; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "on-hold" } }); } else { item["Reading Status"] = "On Hold"; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "On Hold" } }); } saveLocal(); closeModal(); render(); }
function resumeItem(idx, isBook) { const item = (isBook ? STATE.data.books : STATE.data.fics)[idx]; if (!confirm(`Resume "${item.Title}"?`)) return; if (isBook) { item["Exclusive Shelf"] = "currently-reading"; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "currently-reading" } }); } else { item["Reading Status"] = "Reading"; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "Reading" } }); } saveLocal(); closeModal(); render(); }
function startReading(idx, isBook) { const item = (isBook ? STATE.data.books : STATE.data.fics)[idx]; if (!confirm(`Start reading "${item.Title}"?`)) return; const dt = todayStr(); if (isBook) { item["Exclusive Shelf"] = "currently-reading"; item["Date Started"] = dt; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "currently-reading", "Date Started": dt } }); } else { item["Reading Status"] = "Reading"; item["Date Started"] = dt; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "Reading", "Date Started": dt } }); } const logRow = { "Log ID": "log_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Type: "Start", "Date Started": dt, "Date Finished": "", "Words Logged": 0, "Pages Range": "", "Pages Read": "", "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt }; STATE.data.logs.push(logRow); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: logRow }); closeModal(); render(); }
function startReread(idx, isBook) { const item = (isBook ? STATE.data.books : STATE.data.fics)[idx]; if (!confirm(`Start reread of "${item.Title}"?`)) return; const dt = todayStr(); if (isBook) { item["Exclusive Shelf"] = "currently-reading"; item["Date Started"] = dt; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "currently-reading", "Date Started": dt } }); } else { item["Reading Status"] = "Reading"; item["Date Started"] = dt; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "Reading", "Date Started": dt } }); } const logRow = { "Log ID": "log_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Type: "Reread", "Date Started": dt, "Date Finished": "", "Words Logged": 0, "Pages Range": "", "Pages Read": "", "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt }; STATE.data.logs.push(logRow); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: logRow }); closeModal(); render(); }
function openLogChapterModal(idx, preCh) {
  const f = STATE.data.fics[idx], chs = getFicChapters(f), opts = chs.map(c => `<option value="${c[1]}" ${Number(c[1]) === Number(preCh) ? "selected" : ""}>Ch ${c[1]}: ${esc((c[2] ? c[2] + " - " : "") + String(c[4] || "").replace(/^\d+\.\s*/, ""))} (${fmtWords(c[6])})</option>`).join(""), mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>Log Ch. — ${esc(f.Title)}</h3>${chs.length ? `<label>From Chapter<select id="lcStart">${opts}</select></label><label>To Chapter (optional range)<select id="lcEnd"><option value="">Single chapter only</option>${opts}</select></label>` : ""}<label>Or Pages Read (optional)<input id="lcPages" type="number" placeholder="e.g. 45"></label><label>Date<input id="lcDate" type="date" value="${todayStr()}"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitLogChapter(${idx})">Save Log</button></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitLogChapter(idx) {
  const f = STATE.data.fics[idx], chs = getFicChapters(f), sEl = document.getElementById("lcStart"), eEl = document.getElementById("lcEnd"), pages = Number(document.getElementById("lcPages").value) || 0; let chRead = "", words = 0;
  if (sEl && chs.length) { const s = Number(sEl.value), e = eEl && eEl.value ? Math.max(s, Number(eEl.value)) : s; chRead = e > s ? s + "-" + e : String(s); chs.forEach(c => { if (Number(c[1]) >= s && Number(c[1]) <= e) words += Number(c[6]) || 0; }); }
  const dt = document.getElementById("lcDate").value || todayStr(), row = { "Log ID": "log_" + Date.now(), "Fic ID": f.Identifiers, "Book ID": "", Type: "Chapter", "Date Started": String(f["Date Started"] || "").slice(0, 10) || dt, "Date Finished": dt, "Words Logged": words, "Pages Range": "", "Pages Read": pages || "", "Chapters Read": chRead, "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt };
  STATE.data.logs.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row }); closeModal(); render();
}
function openLogPagesModal(idx) { const b = STATE.data.books[idx], mc = document.getElementById("modalCard"); mc.classList.add("auto-h"); mc.innerHTML = `<div class="form-box"><h3>Log Pg. — ${esc(b.Title)}</h3><label>Pages Read<input id="lpPages" type="number" placeholder="Pages read"></label><label>Date<input id="lpDate" type="date" value="${todayStr()}"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitLogPages(${idx})">Save</button></div></div>`; document.getElementById("modalBackdrop").classList.remove("hidden"); }
function submitLogPages(idx) { const b = STATE.data.books[idx], pages = Number(document.getElementById("lpPages").value) || 0, dt = document.getElementById("lpDate").value || todayStr(), row = { "Log ID": "log_" + Date.now(), "Fic ID": "", "Book ID": b["Book Id"], Type: "Pages", "Date Started": String(b["Date Started"] || "").slice(0, 10) || dt, "Date Finished": dt, "Words Logged": "", "Pages Range": "", "Pages Read": pages, "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt }; STATE.data.logs.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row }); closeModal(); render(); }
function openQuoteModal(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], chs = isBook ? [] : getFicChapters(item), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
  const chSel = chs.length ? `<select id="qChap"><option value="">No specific chapter</option>${chs.map(c => `<option value="Ch. ${c[1]} (${esc(c[4])})">Ch. ${c[1]}: ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}</option>`).join("")}</select>` : `<input id="qChap" placeholder="Page or Chapter (optional)">`;
  const charPick = !isBook && chars.length ? `<div style="font-size:11.5px;font-weight:700">Speaker / Character</div><div class="char-grid"><label class="char-opt"><input type="checkbox" id="qNone" onchange="if(this.checked)document.querySelectorAll('.qChar').forEach(c=>c.checked=false)"><span>None / Narration</span></label>${chars.map(c => `<label class="char-opt"><input type="checkbox" class="qChar" value="${esc(c)}" onchange="const n=document.getElementById('qNone');if(n)n.checked=false"><span>${esc(c)}</span></label>`).join("")}</div>` : (isBook ? `<input id="qSpeaker" placeholder="Speaker / Character (optional)">` : "");
  const mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>Add Quote</h3>${chSel}${charPick}<textarea id="qText" rows="3" placeholder="Paste or type quote..."></textarea><label>Date<input id="qDate" type="date" value="${todayStr()}"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitQuote(${idx},${isBook})">Save Quote</button></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitQuote(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], txt = document.getElementById("qText").value.trim(); if (!txt) return;
  const chVal = document.getElementById("qChap").value.trim(), spk = isBook ? (document.getElementById("qSpeaker")?.value || "").trim() : (document.getElementById("qNone")?.checked ? "None / Narration" : Array.from(document.querySelectorAll(".qChar:checked")).map(c => c.value).join(", "));
  const row = { "Quote ID": "qt_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Quote: txt, "Page or Chapter": [chVal, spk].filter(Boolean).join(" — "), "Date Added": document.getElementById("qDate").value || todayStr() };
  STATE.data.quotes.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Quotes", keyCol: "Quote ID", row }); if (STATE.detail) openDetail(idx, isBook, isBook ? 1 : 2); else closeModal();
}
function openNoteModal(idx, isBook) { const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], chs = isBook ? [] : getFicChapters(item), chSel = chs.length ? `<select id="nChap"><option value="">General note</option>${chs.map(c => `<option value="Ch. ${c[1]}">Ch. ${c[1]}: ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}</option>`).join("")}</select>` : "", mc = document.getElementById("modalCard"); mc.classList.add("auto-h"); mc.innerHTML = `<div class="form-box"><h3>Add Note</h3>${chSel}<textarea id="nText" rows="3" placeholder="Write your note..."></textarea><label>Date<input id="nDate" type="date" value="${todayStr()}"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitNote(${idx},${isBook})">Save Note</button></div></div>`; document.getElementById("modalBackdrop").classList.remove("hidden"); }
function submitNote(idx, isBook) { const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], raw = document.getElementById("nText").value.trim(); if (!raw) return; const chVal = (document.getElementById("nChap")?.value || "").trim(), row = { "Note ID": "nt_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Date: document.getElementById("nDate").value || todayStr(), Note: chVal ? `[${chVal}] ${raw}` : raw }; STATE.data.notes.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Notes", keyCol: "Note ID", row }); if (STATE.detail) openDetail(idx, isBook, isBook ? 2 : 3); else closeModal(); }
function openPastReadModal(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], chs = isBook ? [] : getFicChapters(item), opts = chs.map(c => `<option value="${c[1]}">Ch ${c[1]}: ${esc((c[2] ? c[2] + " - " : "") + String(c[4] || "").replace(/^\d+\.\s*/, ""))} (${fmtWords(c[6])})</option>`).join("");
  const chFields = !isBook ? (chs.length ? `<label>From Chapter<select id="prStart">${opts}</select></label><label>To Chapter<select id="prEnd"><option value="">Same / Single chapter</option>${opts}</select></label>` : `<label>Chapters Read (e.g. 1-5)<input id="prChTxt" placeholder="e.g. 1-5"></label>`) : "";
  const mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>Log Past Read — ${esc(item.Title)}</h3>${chFields}<label>Pages Read (optional)<input id="prPages" type="number" placeholder="e.g. 120"></label><label>Start Date or Year (optional)<input id="prStartDt" placeholder="e.g. 2026 or 2026-01-15"></label><label>Finish Date or Year (optional)<input id="prEndDt" placeholder="e.g. 2026 or 2026-02-01"></label><div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitPastRead(${idx},${isBook})">Save Past Read</button></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitPastRead(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], chs = isBook ? [] : getFicChapters(item), pages = Number(document.getElementById("prPages").value) || 0, ds = (document.getElementById("prStartDt").value || "").trim(), df = (document.getElementById("prEndDt").value || "").trim() || ds || todayStr(); let chRead = "", words = 0;
  if (!isBook && chs.length) { const s = Number(document.getElementById("prStart").value), eV = document.getElementById("prEnd").value, e = eV ? Math.max(s, Number(eV)) : s; chRead = e > s ? s + "-" + e : String(s); chs.forEach(c => { if (Number(c[1]) >= s && Number(c[1]) <= e) words += Number(c[6]) || 0; }); } else if (!isBook) chRead = (document.getElementById("prChTxt")?.value || "").trim();
  const row = { "Log ID": "log_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Type: "Past Read", "Date Started": ds, "Date Finished": df, "Words Logged": isBook ? "" : words, "Pages Range": "", "Pages Read": pages || "", "Chapters Read": chRead, "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": df };
  STATE.data.logs.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row }); closeModal(); render();
}
function renderSortFilter() {
  const fb = document.getElementById("filterBar"), fandoms = [...new Set(STATE.data.fics.map(f => f.Fandom).filter(Boolean))].sort(), ships = [...new Set(STATE.data.fics.map(f => f.Ship).filter(Boolean))].sort(), chips = ["ALL", "Needs Update", "Favorites", "On Kobo"];
  fb.innerHTML = `<div class="sf-grid"><select onchange="STATE.sort=this.value;render()"><option value="default" ${STATE.sort==="default"?"selected":""}>Sort: Default</option><option value="upd" ${STATE.sort==="upd"?"selected":""}>Date Updated</option><option value="pub" ${STATE.sort==="pub"?"selected":""}>Date Published</option><option value="w_desc" ${STATE.sort==="w_desc"?"selected":""}>Words (Longest)</option><option value="w_asc" ${STATE.sort==="w_asc"?"selected":""}>Words (Shortest)</option><option value="title" ${STATE.sort==="title"?"selected":""}>Title (A–Z)</option><option value="author" ${STATE.sort==="author"?"selected":""}>Author (A–Z)</option></select><select onchange="STATE.fandom=this.value;render()"><option value="">All Fandoms</option>${fandoms.map(fd => `<option value="${esc(fd)}" ${STATE.fandom===fd?"selected":""}>${esc(fd)}</option>`).join("")}</select></div><select onchange="STATE.ship=this.value;render()"><option value="">All Ships</option>${ships.map(sh => `<option value="${esc(sh)}" ${STATE.ship===sh?"selected":""}>${esc(sh)}</option>`).join("")}</select><div class="chip-row">${chips.map(c => `<button class="chip ${STATE.chip===c?"active":""}" onclick="STATE.chip='${c}';renderSortFilter();render()">${c}</button>`).join("")}</div>`;
}
function filterAndSortFics(list) {
  const q = STATE.q ? STATE.q.toLowerCase() : STATE.search.trim().toLowerCase(), cleanT = s => String(s || "").replace(/^[^a-z0-9]+/i, "");
  const out = list.filter(({ item }) => { if (q && ![item.Title, item.Author, item.Fandom, item.Ship, item.Tags, item.Characters].join(" ").toLowerCase().includes(q)) return false; if (STATE.fandom && item.Fandom !== STATE.fandom) return false; if (STATE.ship && item.Ship !== STATE.ship) return false; if (STATE.chip === "Needs Update" && String(item["Needs Update"] || "").toLowerCase() !== "yes") return false; if (STATE.chip === "Favorites" && String(item.Favorite || "").toLowerCase() !== "yes") return false; if (STATE.chip === "On Kobo" && String(item["On Kobo"] || "").toLowerCase() !== "yes") return false; return true; });
  if (STATE.sort === "upd") out.sort((a, b) => String(b.item["Date Updated"] || "").localeCompare(String(a.item["Date Updated"] || "")));
  if (STATE.sort === "pub") out.sort((a, b) => String(b.item["Date Published"] || "").localeCompare(String(a.item["Date Published"] || "")));
  if (STATE.sort === "w_desc") out.sort((a, b) => (Number(b.item.Words) || 0) - (Number(a.item.Words) || 0));
  if (STATE.sort === "w_asc") out.sort((a, b) => (Number(a.item.Words) || 0) - (Number(b.item.Words) || 0));
  if (STATE.sort === "title") out.sort((a, b) => cleanT(a.item.Title).localeCompare(cleanT(b.item.Title)));
  if (STATE.sort === "author") out.sort((a, b) => String(a.item.Author || "").localeCompare(String(b.item.Author || "")));
  return out;
}
function render() {
  const mv = document.getElementById("mainView"), up = document.getElementById("userPill"); if (up) up.textContent = STATE.user === "taylor" ? "tbeanz" : "Char";
  const allF = STATE.data.fics.map((item, idx) => ({ item, idx })), allB = STATE.data.books.map((item, idx) => ({ item, idx })), q = STATE.search.trim().toLowerCase();
  if (STATE.tab === "reading") {
    const rf = filterAndSortFics(allF.filter(({ item }) => q ? item["Reading Status"] !== "RTD" : item["Reading Status"] === "Reading"));
    const rb = allB.filter(({ item }) => { const sh = String(item["Exclusive Shelf"] || ""), ok = q ? (sh === "currently-reading" || sh === "on-hold") : sh === "currently-reading"; return ok && (!q || (item.Title + " " + item.Author + " " + item.Genre).toLowerCase().includes(q)); });
    mv.innerHTML = (rf.length ? `<div class="sec-head">FICS (${rf.length})</div>` + rf.map(({ item, idx }) => renderActiveCard(item, idx, false, item["Reading Status"] === "On Hold")).join("") : "") + (rb.length ? `<div class="sec-head">BOOKS (${rb.length})</div>` + rb.map(({ item, idx }) => renderActiveCard(item, idx, true, item["Exclusive Shelf"] === "on-hold")).join("") : "") || `<div class="sec-head">Nothing currently reading</div>`;
  } else if (STATE.tab === "tbr" || STATE.tab === "wip" || STATE.tab === "rtd") {
    const mapSt = { tbr: "TBR", wip: "WIP", rtd: "RTD" }, list = filterAndSortFics(allF.filter(({ item }) => item["Reading Status"] === mapSt[STATE.tab]));
    mv.innerHTML = `<div class="sec-head">${mapSt[STATE.tab]} (${list.length})</div>` + (list.length ? list.map(({ item, idx }) => renderCompactCard(item, idx, false, STATE.tab)).join("") : `<div class="sec-head">No fics here.</div>`);
  } else if (STATE.tab === "books") {
    const bySub = { reading: allB.filter(({ item }) => ["currently-reading", "on-hold"].includes(String(item["Exclusive Shelf"] || ""))), tbr: allB.filter(({ item }) => String(item["Exclusive Shelf"] || "") === "to-read"), rtd: allB.filter(({ item }) => String(item["Exclusive Shelf"] || "") === "read") };
    const subTabs = `<div class="sub-tabs"><button class="chip ${STATE.bookSub==="reading"?"active":""}" onclick="STATE.bookSub='reading';render()">Reading/Holds (${bySub.reading.length})</button><button class="chip ${STATE.bookSub==="tbr"?"active":""}" onclick="STATE.bookSub='tbr';render()">TBR (${bySub.tbr.length})</button><button class="chip ${STATE.bookSub==="rtd"?"active":""}" onclick="STATE.bookSub='rtd';render()">RTD (${bySub.rtd.length})</button></div>`;
    const list = (bySub[STATE.bookSub] || []).filter(({ item }) => !q || (item.Title + " " + item.Author + " " + item.Genre).toLowerCase().includes(q));
    mv.innerHTML = subTabs + (list.length ? list.map(({ item, idx }) => renderCompactCard(item, idx, true, STATE.bookSub)).join("") : `<div class="sec-head">No books here.</div>`);
  } else if (STATE.tab === "onhold") {
    const hf = allF.filter(({ item }) => item["Reading Status"] === "On Hold"), hb = allB.filter(({ item }) => item["Exclusive Shelf"] === "on-hold");
    mv.innerHTML = `<div class="sec-head">ON HOLD FICS (${hf.length})</div>` + hf.map(({ item, idx }) => renderActiveCard(item, idx, false, true)).join("") + `<div class="sec-head">ON HOLD BOOKS (${hb.length})</div>` + hb.map(({ item, idx }) => renderActiveCard(item, idx, true, true)).join("");
  } else if (STATE.tab === "stats") {
    const fics = STATE.data.fics, rtd = fics.filter(f => f["Reading Status"] === "RTD").length, totW = fics.filter(f => f["Reading Status"] === "RTD").reduce((s, f) => s + (Number(f.Words) || 0), 0);
    mv.innerHTML = `<div class="sec-head">STATS OVERVIEW</div><div class="card compact-card"><div class="cmp-inner"><div><strong>Fics Read:</strong> ${rtd} / ${fics.length}</div><div><strong>Words Read:</strong> ${totW.toLocaleString()}</div><div><strong>Books Logged:</strong> ${STATE.data.books.length}</div></div></div>`;
  } else if (STATE.tab === "down") {
    mv.innerHTML = `<div class="sec-head">LINKS (${STATE.data.down.length})</div>` + (STATE.data.down.length ? STATE.data.down.map(d => `<div class="card compact-card"><div class="cmp-inner"><div class="card-title">${esc(d.URL)}</div><div class="card-sub">Added: ${esc(fmtDate(d["Added At"]))}</div></div></div>`).join("") : `<div class="sec-head">No links queued.</div>`);
  }
}
function initUI() {
  document.querySelectorAll("#tabbar .tab").forEach(b => b.onclick = () => { STATE.search = ""; document.getElementById("searchInput").value = ""; document.getElementById("searchBar").classList.add("hidden"); document.querySelectorAll("#tabbar .tab").forEach(x => x.classList.remove("active")); b.classList.add("active"); STATE.tab = b.dataset.tab; render(); });
  document.getElementById("searchToggle").onclick = e => { e.stopPropagation(); document.getElementById("searchBar").classList.toggle("hidden"); document.getElementById("filterBar").classList.add("hidden"); if (!document.getElementById("searchBar").classList.contains("hidden")) document.getElementById("searchInput").focus(); };
  document.getElementById("searchInput").oninput = e => { STATE.search = e.target.value; render(); };
  document.getElementById("searchClear").onclick = () => { STATE.search = ""; document.getElementById("searchInput").value = ""; render(); };
  document.getElementById("filterToggle").onclick = e => { e.stopPropagation(); const fb = document.getElementById("filterBar"); fb.classList.toggle("hidden"); document.getElementById("searchBar").classList.add("hidden"); if (!fb.classList.contains("hidden")) renderSortFilter(); };
  document.getElementById("menuBtn").onclick = e => { e.stopPropagation(); const dr = document.getElementById("navDrawer"); dr.classList.toggle("hidden"); dr.innerHTML = `<button onclick="document.getElementById('navDrawer').classList.add('hidden');STATE.tab='onhold';render()">On Hold</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');STATE.tab='stats';render()">Stats</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');STATE.tab='down';render()">Links</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');syncNow(true)">Force Sync Now</button>${STATE.lastErr ? `<button onclick="alert(STATE.lastErr)">Last Error</button>` : ""}`; };
  document.getElementById("modalBackdrop").onclick = e => { if (e.target.id === "modalBackdrop") closeModal(); };
  document.body.onclick = e => { if (!e.target.closest("#navDrawer") && !e.target.closest("#menuBtn")) document.getElementById("navDrawer").classList.add("hidden"); if (STATE.plusOpen && !e.target.closest(".plus-menu") && !e.target.closest(".round-btn")) { STATE.plusOpen = null; render(); } };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js?v=16").catch(() => {});
  render(); syncNow(false);
}
initUI();
