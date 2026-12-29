const API_URL = "https://" + "script.google" + ".com/macros/s/" +
  "AKfycbw7n1e9DtQuqQrmGoWGF8zr3WgNAtmgL6TwJpHLUhOoA1iEsmhWIRNf43tkrL74rPnK/exec";
const API_KEY = "28100cb35c5d457691ca4f549b240d27";
const EMPTY_DB = '{"fics":[],"books":[],"logs":[],"quotes":[],"notes":[],"down":[]}';
function safeParse(raw, fb) { try { return raw ? JSON.parse(raw) : JSON.parse(fb); } catch { return JSON.parse(fb); } }
const BANNER_MODE = "top-left";
function bannerSrc(s){return "./banners/"+(BANNER_MODE==="bottom"?"cropped_bottom/"+s+"_bottom":"cropped_top_left/"+s+"_top-left")+".jpg";}
const BANNERS = [
  { k: "doctor who", src: bannerSrc("doctor_who"), pos: "center 48%" },
  { k: "wynonna earp", src: bannerSrc("wynonna_earp"), pos: "center 4%" },
  { k: "stranger things", src: bannerSrc("stranger_things"), pos: "center 100%" },
  { k: "sense8", src: bannerSrc("sense8"), pos: "center 36%" },
  { k: "skins", src: bannerSrc("skins"), pos: "center 22%" },
  { k: "black mirror", src: bannerSrc("black_mirror"), pos: "62% 52%" },
  { k: "dimension 20", src: bannerSrc("dimension_20"), pos: "center 45%" }
];
const BOOK_BANNER = { src: bannerSrc("books"), pos: "center 82%" };
const initUser = localStorage.getItem("rt_user") || localStorage.getItem("rt_profile") || "taylor";
const initDataRaw = localStorage.getItem("rt_data_v32_" + initUser) || localStorage.getItem("rt_data_v31_" + initUser) || localStorage.getItem("rt_data_" + initUser);
let STATE = {
  user: initUser, url: localStorage.getItem("rt_webapp_url") || API_URL,
  tab: "reading", bookSub: "reading", search: "", sort: "author", sortDir: 1,
  toggles: [], fandoms: [], ships: [], chars: [], ratings: [], genres: [], sfPop: null, dateModes: {}, expanded: {},
  tagOpen: { g1: false, g2: false }, quickPop: null, detail: null, listIdx: null, lastErr: "",
  holdTimer: null, lastTouch: 0, lastAct: 0, logSt: null,
  data: safeParse(initDataRaw, EMPTY_DB), chapters: {},
  queue: safeParse(localStorage.getItem("rt_queue_v32") || localStorage.getItem("rt_queue_v31") || localStorage.getItem("rt_queue"), "[]")
};
function normId(v) { return String(v || "").trim().replace(/^url:/i, "").replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase(); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function todayStr() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
function fmtNum(n) { const v = Number(n) || 0; return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(v); }
function fmtWords(n) { const v = Number(n) || 0; return v >= 1000 ? fmtNum(v) : v + "w"; }
function fmtDate(d) { if (!d) return ""; const s = String(d).trim(), m = s.match(/^(\d{4})-(\d{2}-\d{2})/); return m ? m[2] + "-" + m[1].slice(2) : s; }
function fmtMd(t) { return esc(t || "").replace(/\s*Anthology containing:\s*/gi, "<br><br><strong>Anthology containing:</strong><br>").replace(/(^|:\s*|\r?\n)\s*\*\*(.+?)\*\*/g, "$1<br><br><strong>$2</strong><br>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/^(<br>)+/, "").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\*/g, "").replace(/\r?\n/g, "<br>"); }
function getBanner(fandom, isBook) { if (isBook) return BOOK_BANNER; const f = String(fandom || "").toLowerCase(); return BANNERS.find(b => f.includes(b.k)) || BANNERS[2]; }
function packTags(arr) { const rem = [...arr], out = []; let rowLen = 0; while (rem.length) { let i = rem.findIndex(t => rowLen + t.length + 3 <= 44); if (i < 0) { i = 0; rowLen = 0; } const pick = rem.splice(i, 1)[0]; out.push(pick); rowLen += pick.length + 3; if (rowLen >= 40) rowLen = 0; } return out; }
function splitTags(raw) { const arr = String(raw || "").split(",").map(t => t.trim()).filter(Boolean), g1 = [], g2 = []; arr.forEach(t => { (/^[a-z]/.test(t) || /[.!?]/.test(t) ? g2 : g1).push(t); }); return { g1: packTags(g1), g2: packTags(g2), all: arr }; }
function cleanLogField(v) { const s = String(v || "").trim(); return /^\d{4}-\d{2}-\d{2}/.test(s) ? "" : s; }
function cleanChaptersStr(raw, fic) {
  const s = String(raw || "").replace(/^'/, "").trim();
  const iso = s.match(/^\d{4}-(\d{2})-(\d{2})T/);
  if (iso) { const catLen = fic ? getFicChapters(fic).length : 0; return Number(iso[1]) + "/" + (catLen || Number(iso[2])); }
  return s.replace(/T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/i, "");
}
function getFicChapters(fic) { return STATE.chapters[normId(fic.Identifiers)] || []; }
function logSortKey(l, i) { return (l["Timestamp UTC"] || l["Local Date"] || l["Date Finished"] || l["Date Started"] || "") + "_" + String(i).padStart(5, "0"); }
function getCurrentPassLogs(item, isBook) {
  const id = isBook ? String(item["Book Id"] || "") : normId(item.Identifiers);
  const logs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"] || "") : normId(l["Fic ID"])) === id)
    .map((l, i) => ({ l, k: logSortKey(l, i) })).sort((a, b) => a.k.localeCompare(b.k)).map(x => x.l);
  let sIdx = 0;
  logs.forEach((l, i) => { const t = String(l.Type || "").toLowerCase(); if (t.includes("reread") || t === "start") sIdx = i; });
  return logs.slice(sIdx);
}
function isRereadPass(item, isBook) {
  const pl = getCurrentPassLogs(item, isBook);
  return pl.some(l => String(l.Type || "").toLowerCase().includes("reread"));
}
function getCompletedPassCount(item, isBook) {
  const id = isBook ? String(item["Book Id"] || "") : normId(item.Identifiers);
  const rawCh = !isBook ? cleanChaptersStr(item.Chapters, item) : "";
  const totCh = !isBook ? Number(rawCh.includes("/") ? rawCh.split("/")[1] : rawCh) || getFicChapters(item).length : 0;
  const totPg = Number(isBook ? item["Number of Pages"] : item["Kobo Pages"]) || 0;
  let cnt = 0;
  STATE.data.logs.forEach(l => {
    if ((isBook ? String(l["Book ID"] || "") : normId(l["Fic ID"])) !== id) return;
    const t = String(l.Type || "").toLowerCase();
    if (t.includes("finish") || t.includes("goodreads")) { cnt++; return; }
    if (t.includes("past")) {
      if (isBook) { const p = Number(cleanLogField(l["Pages Read"])) || 0; if (!p || !totPg || p >= totPg) cnt++; }
      else { const ds = expandChSet([l]); if (!ds.size || !totCh || ds.size >= totCh) cnt++; }
    }
  });
  return cnt;
}
function expandChSet(logs) {
  const s = new Set();
  logs.forEach(l => cleanLogField(l["Chapters Read"]).split(",").forEach(seg => {
    const t = seg.trim(); if (!t) return;
    const sl = t.match(/^(\d+)\/\1$/);
    if (sl) { for (let k = 1; k <= Number(sl[1]); k++) s.add(k); return; }
    const rg = t.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rg) { for (let k = Number(rg[1]); k <= Number(rg[2]); k++) s.add(k); return; }
    const n = parseInt(t, 10); if (!isNaN(n)) s.add(n);
  }));
  return s;
}
function getAnthologyParts(fic, logs) {
  const chs = getFicChapters(fic), parts = [], map = {};
  chs.forEach(c => { const t = String(c[2] || "").trim() || "Main Story"; if (!map[t]) { map[t] = { title: t, chs: [], words: 0 }; parts.push(map[t]); } map[t].chs.push(c); map[t].words += Number(c[6]) || 0; });
  if (parts.length <= 1) return [];
  const doneSet = expandChSet(logs);
  return parts.map(p => {
    const nums = p.chs.map(c => Number(c[1]) || 0), readN = nums.filter(n => doneSet.has(n)).length;
    const mLogs = logs.filter(l => { const ls = expandChSet([l]); return nums.some(n => ls.has(n)); });
    const dt = mLogs.length ? fmtDate(mLogs[mLogs.length - 1]["Date Finished"] || mLogs[mLogs.length - 1]["Local Date"]) : "";
    return { ...p, startCh: nums[0], endCh: nums[nums.length - 1], readN, totalN: nums.length, done: readN >= nums.length, dt };
  });
}
function calcKoboEstimate(fic, passLogs, targetCh, overrideTotPages) {
  const totP = Number(overrideTotPages != null ? overrideTotPages : fic["Kobo Pages"]) || 0;
  if (!totP) return 0;
  const chs = getFicChapters(fic), rawCh = cleanChaptersStr(fic.Chapters, fic);
  const totCh = chs.length || Number(rawCh.includes("/") ? rawCh.split("/")[1] : rawCh) || 1;
  if (!targetCh || targetCh <= 0) return 0;
  if (targetCh >= totCh) return totP;
  let anchorCh = 0, anchorPg = 0;
  passLogs.forEach(l => {
    const pg = Number(cleanLogField(l["Pages Read"])) || 0;
    const pr = cleanLogField(l["Pages Range"]);
    if (pg > 0 && (pr || String(l.Type || "").toLowerCase() === "chapter")) {
      const ds = expandChSet([l]);
      const mx = ds.size ? Math.max(...ds) : 0;
      if (mx >= anchorCh && mx <= targetCh) { anchorCh = mx; anchorPg = Math.min(totP, pg); }
    }
  });
  if (targetCh === anchorCh) return anchorPg;
  const remP = Math.max(0, totP - anchorPg);
  if (chs.length) {
    let remW = 0, subW = 0;
    chs.forEach(c => {
      const n = Number(c[1]) || 0, w = Number(c[6]) || 0;
      if (n > anchorCh) { remW += w; if (n <= targetCh) subW += w; }
    });
    if (remW > 0) return Math.min(totP, Math.max(anchorPg, anchorPg + Math.round(remP * (subW / remW))));
  }
  const remCh = Math.max(1, totCh - anchorCh);
  return Math.min(totP, Math.max(anchorPg, anchorPg + Math.round(remP * ((targetCh - anchorCh) / remCh))));
}
function getProgressInfo(item, isBook) {
  const logs = getCurrentPassLogs(item, isBook);
  if (isBook) {
    let cumP = 0, legSum = 0;
    logs.forEach(l => {
      const p = Number(cleanLogField(l["Pages Read"])) || 0;
      if (!p) return;
      if (cleanLogField(l["Pages Range"])) { if (p > cumP) cumP = p; }
      else legSum += p;
    });
    const tp = Number(item["Number of Pages"]) || 0;
    const lp = cumP > 0 ? cumP : (tp > 0 ? Math.min(tp, legSum) : legSum);
    return { maxCh: 0, loggedWords: 0, loggedPages: lp, pill: lp > 0 ? lp + "/" + (tp || "?") + "p" : "" };
  }
  const chs = getFicChapters(item), dSet = expandChSet(logs);
  let maxCh = dSet.size ? Math.max(...dSet) : 0, loggedWords = 0, cumP = 0, legSum = 0;
  if (chs.length && dSet.size) {
    chs.forEach(c => { if (dSet.has(Number(c[1]) || 0)) loggedWords += Number(c[6]) || 0; });
  } else {
    logs.forEach(l => { loggedWords += Number(cleanLogField(l["Words Logged"])) || 0; });
  }
  logs.forEach(l => {
    const p = Number(cleanLogField(l["Pages Read"])) || 0;
    if (!p) return;
    if (cleanLogField(l["Pages Range"])) { if (p > cumP) cumP = p; }
    else legSum += p;
  });
  const totP = Number(item["Kobo Pages"]) || 0;
  const lp = cumP > 0 ? cumP : (totP > 0 ? Math.min(totP, legSum) : legSum);
  const rawCh = cleanChaptersStr(item.Chapters, item), totCh = rawCh.includes("/") ? rawCh.split("/")[1] : rawCh;
  const isAnth = getAnthologyParts(item, logs).length > 0, progN = isAnth ? dSet.size : maxCh;
  const chPart = progN > 0 ? progN + "/" + (totCh || "?") + "ch" : "";
  const pgPart = lp > 0 ? lp + "/" + (totP || "?") + "p" : "";
  return { maxCh, loggedWords, loggedPages: lp, pill: [chPart, pgPart].filter(Boolean).join(" \u2022 ") };
}
function formatStatsPill(fic, hasProgCh, isWipTab, hasProgPg) {
  const st = String(fic["Short Status"] || ""), ok = st.includes("\u2705"), zzz = st.includes("\uD83D\uDE34");
  const emoji = isWipTab ? "\uD83D\uDE34" : (ok ? "\u2705" : zzz ? "\uD83D\uDE34" : "");
  const rawCh = cleanChaptersStr(fic.Chapters, fic);
  let chDisp = rawCh;
  if (rawCh.includes("/")) { const [a, b] = rawCh.split("/"); chDisp = a === b ? a : rawCh; }
  const parts = [!hasProgCh && chDisp ? chDisp + "ch" : "", fic.Words ? fmtWords(fic.Words) : "", !hasProgPg && fic["Kobo Pages"] ? fic["Kobo Pages"] + "p" : ""].filter(Boolean).join(" \u2022 ");
  return parts ? `<span class="pill purple">${emoji ? emoji + " " : ""}${esc(parts)}</span>` : "";
}
function renderDatePill(item, key, isBook) { const mode = STATE.dateModes[key] || (isBook ? "read" : "pub"), raw = isBook ? (mode === "start" ? (item["Date Started"] || item["Date Read"]) : (item["Date Read"] || item["Date Started"])) : (mode === "upd" ? (item["Date Updated"] || item["Date Published"]) : (item["Date Published"] || item["Date Updated"])), val = fmtDate(raw), cls = (!isBook && mode === "upd") || (isBook && mode === "start") ? "pill purple tap" : "pill tap"; return val ? `<span class="${cls}" onclick="toggleDate(event,'${esc(key)}',${isBook})">${esc(val)}</span>` : ""; }
function toggleDate(e, key, isBook) { e.stopPropagation(); const cur = STATE.dateModes[key] || (isBook ? "read" : "pub"); STATE.dateModes[key] = isBook ? (cur === "read" ? "start" : "read") : (cur === "pub" ? "upd" : "pub"); render(); if (STATE.detail) renderDetail(); }
function saveLocal() {
  const keep = ["rt_data_v32_" + STATE.user, "rt_queue_v32"];
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && (k.startsWith("rt_data_") || k.startsWith("rt_queue")) && !keep.includes(k)) localStorage.removeItem(k);
  }
  try {
    localStorage.setItem("rt_data_v32_" + STATE.user, JSON.stringify(STATE.data));
    localStorage.setItem("rt_queue_v32", JSON.stringify(STATE.queue));
  } catch (e) {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("rt_data_")) localStorage.removeItem(k);
    }
    try { localStorage.setItem("rt_data_v32_" + STATE.user, JSON.stringify(STATE.data)); } catch {}
  }
}
function queueAction(act) { STATE.queue.push({ ...act, profile: STATE.user }); saveLocal(); flushQueue(); }
async function flushQueue() { if (!STATE.queue.length || !STATE.url) return; const bar = document.querySelector(".tabbar"); if (bar) { bar.classList.add("sync-busy"); bar.classList.remove("sync-err"); } while (STATE.queue.length) { const act = STATE.queue[0], payload = { key: API_KEY, user: act.profile || STATE.user, ...act }; delete payload.profile; try { const res = await fetch(STATE.url, { method: "POST", body: JSON.stringify(payload) }), j = await res.json(); if (!j || !j.ok) { STATE.lastErr = j?.error || "POST rejected"; break; } STATE.queue.shift(); saveLocal(); } catch (e) { STATE.lastErr = String(e?.message || e); break; } } if (bar) { bar.classList.remove("sync-busy"); bar.classList.toggle("sync-err", STATE.queue.length > 0); } }
async function syncNow(manual) { const bar = document.querySelector(".tabbar"); if (bar) { bar.classList.add("sync-busy"); bar.classList.remove("sync-err"); } try { const r2 = await fetch("./chapters.json?v=33"); if (r2 && r2.ok) { const j2 = await r2.json(), map = {}; (j2.chapters || []).forEach(c => { const k = normId(c[0]); if (k) (map[k] = map[k] || []).push(c); }); STATE.chapters = map; } } catch {} await flushQueue(); try { const r1 = await fetch(`${STATE.url}?key=${API_KEY}&user=${STATE.user}`), raw = await r1.json(), js = (raw && raw.data) ? raw.data : raw; if (js && (js.fics || js.Fics)) { STATE.data = { fics: js.fics || js.Fics || [], books: js.books || js.Books || [], logs: js.logs || js.Reading_Log || [], quotes: js.quotes || js.Quotes || [], notes: js.notes || js.Notes || [], down: js.down || js.Down || [] }; STATE.lastErr = ""; saveLocal(); } if (bar) { bar.classList.remove("sync-busy"); bar.classList.toggle("sync-err", STATE.queue.length > 0); } render(); if (STATE.detail) renderDetail(); } catch (e) { STATE.lastErr = String(e?.message || e); if (bar) { bar.classList.remove("sync-busy"); bar.classList.add("sync-err"); } render(); } }
function toggleUser() { STATE.user = STATE.user === "taylor" ? "char" : "taylor"; localStorage.setItem("rt_user", STATE.user); STATE.data = safeParse(localStorage.getItem("rt_data_v32_" + STATE.user) || localStorage.getItem("rt_data_v31_" + STATE.user) || localStorage.getItem("rt_data_" + STATE.user), EMPTY_DB); render(); syncNow(true); }
function toggleFav(idx, isBook) { const item = (isBook ? STATE.data.books : STATE.data.fics)[idx]; if (!item) return; item.Favorite = String(item.Favorite || "").toLowerCase() === "yes" ? "" : "Yes"; saveLocal(); queueAction({ action: "upsert", tab: isBook ? "Books" : "Fics", keyCol: isBook ? "Book Id" : "Identifiers", row: { [isBook ? "Book Id" : "Identifiers"]: isBook ? item["Book Id"] : item.Identifiers, Favorite: item.Favorite } }); render(); if (STATE.detail) renderDetail(); }
function toggleNeedsUpdate(idx) { const f = STATE.data.fics[idx]; if (!f) return; f["Needs Update"] = String(f["Needs Update"] || "").toLowerCase() === "yes" ? "" : "Yes"; saveLocal(); queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, "Needs Update": f["Needs Update"] } }); render(); if (STATE.detail) renderDetail(); }
function cycleGrade(idx, field) { const f = STATE.data.fics[idx], order = ["", "Green", "Yellow", "Red"]; if (!f) return; f[field] = order[(order.indexOf(String(f[field] || "")) + 1) % order.length]; saveLocal(); queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, [field]: f[field] } }); renderDetail(); }
function gPill(lbl, val, idx, field) { const v = String(val || "").trim(), c = v === "Green" ? "g-green" : v === "Yellow" ? "g-yellow" : v === "Red" ? "g-red" : ""; return `<span class="pill ${c} tap" onclick="cycleGrade(${idx},'${field}')">${v ? esc(lbl) : esc(lbl) + ": Set"}</span>`; }
function clearHold() { if (STATE.holdTimer) { clearTimeout(STATE.holdTimer); STATE.holdTimer = null; } }
function bindGestures(root) {
  root.querySelectorAll("[data-g]").forEach(el => {
    let sx = 0, sy = 0, moved = false, held = false;
    const act = el.dataset.g, idx = Number(el.dataset.idx), isB = el.dataset.book === "1", mode = el.dataset.mode || "";
    const runTap = () => {
      if (Date.now() - STATE.lastAct < 250) return;
      STATE.lastAct = Date.now();
      if (act === "rbanner") { STATE.quickPop = null; openUnifiedLog(idx, isB); }
      else if (act === "cbanner") { openUnifiedLog(idx, isB, { passMode: mode }); }
      else if (act === "dtitle") { toggleFav(idx, isB); }
      else if (act === "dbanner" && !isB) { const ao3 = String(STATE.data.fics[idx]?.Identifiers || "").replace(/^url:/i, ""); if (ao3) window.open(ao3, "_blank"); }
    };
    const runHold = () => {
      held = true; STATE.lastAct = Date.now();
      if (act === "rbanner") { STATE.quickPop = (isB ? "bk_" : "fc_") + idx; render(); }
      else if (act === "dbanner" && !isB) { const ao3 = String(STATE.data.fics[idx]?.Identifiers || "").replace(/^url:/i, ""); if (ao3) window.open(ao3, "_blank"); }
    };
    el.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; held = false;
      clearHold(); STATE.holdTimer = setTimeout(runHold, 450);
    }, { passive: true });
    el.addEventListener("touchmove", e => {
      if (!e.touches.length) return;
      if (Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) { moved = true; clearHold(); }
    }, { passive: true });
    el.addEventListener("touchcancel", () => { moved = true; clearHold(); }, { passive: true });
    el.addEventListener("touchend", e => {
      clearHold(); STATE.lastTouch = Date.now();
      if (!moved && !held) { e.preventDefault(); runTap(); }
    });
    el.addEventListener("click", e => {
      if (Date.now() - STATE.lastTouch < 500) return;
      e.stopPropagation(); runTap();
    });
  });
}
function renderActiveCard(item, idx, isBook, onHoldView) {
  const b = getBanner(item.Fandom, isBook), fav = String(item.Favorite || "").toLowerCase() === "yes", needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes", prog = getProgressInfo(item, isBook);
  const key = (isBook ? "bk_" : "fc_") + idx, isOpen = !!STATE.expanded[key], yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const isHold = onHoldView || (isBook ? String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "on-hold" : String(item["Reading Status"] || "").trim().toLowerCase() === "on hold");
  const isRr = isRereadPass(item, isBook);
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, prog.maxCh > 0, false, prog.loggedPages > 0);
  const statsWrap = !isBook && stats ? `<span class="tap" onclick="event.stopPropagation();toggleNeedsUpdate(${idx})">${stats}</span>` : stats;
  const tags = isBook ? { all: [] } : splitTags(item.Tags), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = isBook ? [] : String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const qPop = STATE.quickPop === key ? `<div class="quick-pop" onclick="event.stopPropagation()"><button onclick="STATE.quickPop=null;openUnifiedLog(${idx},${isBook})">+ Log</button><button onclick="STATE.quickPop=null;openQuoteModal(${idx},${isBook})">+ Quote</button><button onclick="STATE.quickPop=null;openNoteModal(${idx},${isBook})">+ Note</button></div>` : "";
  const row2 = !isBook ? `<div class="pill-row">${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${item.Ship ? `<span class="pill ship">${esc(item.Ship)}</span>` : ""}<button class="exp-btn" onclick="event.stopPropagation();STATE.expanded['${key}']=!STATE.expanded['${key}'];render()">${isOpen ? "\u25B2" : "\u25BC"}</button></div>` : "";
  const expBox = isOpen && !isBook ? `<div class="exp-box"><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>` : "";
  return `<div class="card${isBook ? ' book-card' : ''}">${needsUpd ? `<div class="update-ribbon"></div>` : ""}${qPop}<button type="button" class="plus-pill ${isBook?"book-seam":"banner-seam"}" onclick="event.stopPropagation();STATE.quickPop=(STATE.quickPop==='${key}'?null:'${key}');render();requestAnimationFrame(()=>{const qp=document.querySelector(".quick-pop");if(qp&&qp.getBoundingClientRect().top<75)qp.classList.add("flip-down");})">+</button><div class="banner-wrap" onclick="event.stopPropagation();if(!STATE.detail)openDetail(${idx},${isBook})"><img src="${b.src}" style="object-position:${b.pos}" /><div class="title-box"><div class="card-title">${fav ? "\u2665 " : ""}${esc(item.Title)}</div><div class="card-sub">${esc(item.Author)}</div></div></div><div class="card-body"><div class="pill-row">${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, key, isBook)}${isHold ? `<span class="pill hold">On Hold</span>` : ""}${isRr ? `<span class="pill">Reread</span>` : ""}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${statsWrap}${isBook && item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}</div>${row2}${expBox}</div></div>`;
}
function renderCompactCard(item, idx, isBook, sub) {
  const fav = String(item.Favorite || "").toLowerCase() === "yes", needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes";
  const key = (isBook ? "bk_" : "fc_") + idx, isOpen = !!STATE.expanded[key], isWip = !isBook && String(item["Reading Status"]||"").trim().toLowerCase() === "wip", isRtd = !isBook && STATE.tab === "rtd";
  const pMode = isBook ? (sub === "rtd" ? "reread" : (sub === "reading" ? "continue" : "start")) : (isRtd ? "reread" : (isWip ? "continue" : "start"));
  const shL = isBook ? String(item["Exclusive Shelf"] || "").trim().toLowerCase() : "";
  const isHold = isBook && shL === "on-hold";
  const prog = isBook ? getProgressInfo(item, true) : { pill: "", loggedPages: 0 }, yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const finCnt = getCompletedPassCount(item, isBook);
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, false, isWip, false);
  const tags = isBook ? { all: [] } : splitTags(item.Tags), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = isBook ? [] : String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const row2 = isBook ? `${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, key, true)}${isHold ? `<span class="pill hold">On Hold</span>` : ""}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}${finCnt > 1 ? `<span class="pill">${finCnt}x</span>` : ""}` : `${STATE.toggles.includes("alltabs")?`<span class="pill status-tag">${isWip?"WIP":(isRtd?"Finished":"Unread")}</span>`:(isWip?`<span class="pill hold">WIP</span>`:"")}${renderDatePill(item, key, false)}${stats}${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${finCnt > 1 ? `<span class="pill">${finCnt}x</span>` : ""}`;
  const row3 = !isBook ? `<div class="pill-row">${item.Ship ? `<span class="pill ship">${esc(item.Ship)}</span>` : ""}<button class="exp-btn" onclick="event.stopPropagation();STATE.expanded['${key}']=!STATE.expanded['${key}'];render()">${isOpen ? "\u25B2" : "\u25BC"}</button></div>` : "";
  const expBox = isOpen && !isBook ? `<div class="exp-box"><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="event.stopPropagation();openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>` : "";
  return `<div class="card compact-card" onclick="if(!STATE.detail)openDetail(${idx},${isBook})">${STATE.quickPop===key?`<div class="quick-pop" onclick="event.stopPropagation()"><button onclick="STATE.quickPop=null;openUnifiedLog(${idx},${isBook},{passMode:'${pMode}'})">+ Log</button><button onclick="STATE.quickPop=null;openQuoteModal(${idx},${isBook})">+ Quote</button><button onclick="STATE.quickPop=null;openNoteModal(${idx},${isBook})">+ Note</button></div>`:""}<button type="button" class="plus-pill compact-seam" onclick="event.stopPropagation();STATE.quickPop=(STATE.quickPop==='${key}'?null:'${key}');render();requestAnimationFrame(()=>{const qp=document.querySelector(".quick-pop");if(qp&&qp.getBoundingClientRect().top<75)qp.classList.add("flip-down");})">+</button>${needsUpd ? `<div class="update-ribbon"></div>` : ""}<div class="cmp-tbox" onclick="event.stopPropagation();if(!STATE.detail)openDetail(${idx},${isBook})"><div class="card-title">${fav ? "\u2665 " : ""}${esc(item.Title)}</div><div class="card-sub">${esc(item.Author)}</div></div><div class="pill-row">${row2}</div>${row3}${expBox}</div>`;
}function toggleTagSec(sec) { STATE.tagOpen[sec] = !STATE.tagOpen[sec]; if (STATE.listIdx != null) openListPopup(STATE.listIdx, "tags"); }
function openListPopup(idx, kind) {
  STATE.listIdx = idx;
  const fromDet = STATE.detail && STATE.detail.idx === idx && !STATE.detail.isBook, f = STATE.data.fics[idx], mc = document.getElementById("modalCard");
  mc.classList.add("auto-h"); let body = "", title = "";
  if (kind === "tags") {
    const t = splitTags(f.Tags); title = "Tags (" + t.all.length + ")";
    const g1H = STATE.tagOpen.g1 ? `<div class="tag-grid">${t.g1.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>` : "";
    const g2H = STATE.tagOpen.g2 ? `<div class="tag-grid">${t.g2.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>` : "";
    body = (t.g1.length ? `<button class="tag-acc" onclick="toggleTagSec('g1')"><span>Standard/Trope (${t.g1.length})</span><span>${STATE.tagOpen.g1 ? "\u25B2" : "\u25BC"}</span></button>${g1H}` : "") + (t.g2.length ? `<div style="margin-top:6px"><button class="tag-acc" onclick="toggleTagSec('g2')"><span>Author Commentary (${t.g2.length})</span><span>${STATE.tagOpen.g2 ? "\u25B2" : "\u25BC"}</span></button>${g2H}</div>` : "");
  } else if (kind === "chars") { const arr = String(f.Characters || "").split(",").map(s => s.trim()).filter(Boolean); title = "Characters (" + arr.length + ")"; body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`; }
  else { const arr = String(f.Relationships || "").split(",").map(s => s.trim()).filter(Boolean); title = "Relationships (" + arr.length + ")"; body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`; }
  const backBtn = fromDet ? `<button class="btn-pill" onclick="renderDetail()">Back to Detail</button>` : `<button class="btn-pill" onclick="closeModal()">Close</button>`;
  mc.innerHTML = `<div class="form-box"><h3>${title}</h3><div>${body}</div><div class="row-btns">${backBtn}</div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function openDetail(idx, isBook, tabIdx) { STATE.detail = { idx, isBook, tab: tabIdx || 0 }; document.getElementById("modalBackdrop").classList.remove("hidden"); renderDetail(); }
function closeModal() { if (STATE.detail && document.querySelector("#modalCard .form-box")) { renderDetail(); return; } STATE.detail = null; document.getElementById("modalBackdrop").classList.add("hidden"); }
function renderDetail() {
  if (!STATE.detail) return;
  const { idx, isBook, tab } = STATE.detail, item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  if (!item) return closeModal();
  const mc = document.getElementById("modalCard"); mc.classList.remove("auto-h"); mc.classList.toggle("book-m", !!isBook);
  const b = getBanner(item.Fandom, isBook), fav = String(item.Favorite || "").toLowerCase() === "yes", idVal = isBook ? String(item["Book Id"]) : normId(item.Identifiers);
  const st = isBook ? String(item["Exclusive Shelf"] || "").trim().toLowerCase() : String(item["Reading Status"] || "").trim().toLowerCase();
  const needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes";
  const prog = getProgressInfo(item, isBook), chs = isBook ? [] : getFicChapters(item), yrPub = isBook ? String(item["Year Published"] || "").trim() : "";
  const qts = STATE.data.quotes.filter(q => (isBook ? String(q["Book ID"]) === idVal : normId(q["Fic ID"]) === idVal));
  const nts = STATE.data.notes.filter(n => (isBook ? String(n["Book ID"]) === idVal : normId(n["Fic ID"]) === idVal));
  const allLgs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"]) === idVal : normId(l["Fic ID"]) === idVal) && (l["Date Started"] || l["Date Finished"] || l["Local Date"]));
  const visLgs = allLgs.filter(l => { const tp = String(l.Type || "").toLowerCase(), w = Number(cleanLogField(l["Words Logged"])) || 0; return !((tp === "start" || tp === "reread") && w === 0); });
  const tList = isBook ? [`Summary`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${visLgs.length}`] : [`Summary`, `Chapters ${chs.length}`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${visLgs.length}`];
  const stats = isBook ? (!prog.pill && item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "") : formatStatsPill(item, prog.maxCh > 0, st === "wip", prog.loggedPages > 0);
  const statsWrap = !isBook && stats ? `<span class="tap" onclick="toggleNeedsUpdate(${idx})">${stats}</span>` : stats;
  const metaRow = isBook ? `${yrPub ? `<span class="pill">${esc(yrPub)}</span>` : ""}${renderDatePill(item, "d_b_" + idx, true)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${stats}${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}` : `${renderDatePill(item, "d_f_" + idx, false)}${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}${statsWrap}${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}${item.Ship ? `<span class="pill">${esc(item.Ship)}</span>` : ""}`;
  const logicalTab = isBook && tab > 0 ? tab + 1 : tab; let paneHtml = "";
  if (logicalTab === 0) {
    if (isBook) paneHtml = fmtMd([item.Genre ? "Genre: " + item.Genre : "", item["Date Started"] ? "Started: " + fmtDate(item["Date Started"]) : "", item["Date Read"] ? "Read: " + fmtDate(item["Date Read"]) : "", item.Notes || ""].filter(Boolean).join("\n\n") || "No additional book details.");
    else { const tags = splitTags(item.Tags), chars = String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean), rels = String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean); paneHtml = `${fmtMd(item.Comments || "No summary.")}<div class="pill-row" style="margin-top:8px"><button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button><button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button></div>`; }
  } else if (logicalTab === 1) {
    const passLogs = getCurrentPassLogs(item, false), doneSet = expandChSet(passLogs), parts = getAnthologyParts(item, passLogs);
    paneHtml = parts.length ? parts.map(p => { const stTxt = p.done ? `\u2713 Finished${p.dt ? " (" + p.dt + ")" : ""}` : (p.readN > 0 ? `Reading (${p.readN}/${p.totalN} ch)` : `Unread \u2022 ${p.totalN}ch \u2022 ${fmtWords(p.words)}`); const actB = !p.done ? `<button class="btn-pill pink sm" onclick="event.stopPropagation();openUnifiedLog(${idx},false,{partStart:${p.startCh},partEnd:${p.endCh}})">Finish</button>` : ""; const rows = p.chs.map(c => { const num = Number(c[1]) || 0, done = doneSet.has(num) ? "\u2713 " : "", an = c[7] === "Yes" ? ` <span class="pill" style="padding:1px 5px;font-size:9px">AN</span>` : ""; return `<div class="ch-row" onclick="openUnifiedLog(${idx},false,{preCh:${num}})"><div>${done}${num}. ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}${an}</div><span class="pill purple">${fmtWords(c[6])}</span></div>`; }).join(""); return `<div class="ch-part-head${p.done ? " done" : ""}"><div><div>${esc(p.title)}</div><div class="ch-part-meta">${esc(stTxt)}</div></div>${actB}</div>${rows}`; }).join("") : (chs.length ? chs.map(c => { const num = Number(c[1]) || 0, done = doneSet.has(num) ? "\u2713 " : "", an = c[7] === "Yes" ? ` <span class="pill" style="padding:1px 5px;font-size:9px">AN</span>` : ""; return `<div class="ch-row" onclick="openUnifiedLog(${idx},false,{preCh:${num}})"><div>${done}${num}. ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}${an} <span style="font-size:10px;color:var(--muted)">\u2022 ${esc(fmtDate(c[5]))}</span></div><span class="pill purple">${fmtWords(c[6])}</span></div>`; }).join("") : `<i>No chapters cataloged.</i>`);
  } else if (logicalTab === 2) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openQuoteModal(${idx},${isBook})">+ Add Quote</button></div>` + (qts.length ? qts.map(q => { const cleanQ = String(q.Quote || "").replace(/^["\u201C]+|["\u201D]+$/g, ""), meta = [String(q["Page or Chapter"] || "").replace(/\s*\u2014\s*/g, " \u2022 "), fmtDate(q["Date Added"])].filter(Boolean).join(" \u2022 "); return `<div class="log-card" onclick="openQuoteModal(${idx},${isBook},'${esc(q["Quote ID"])}')"><div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(meta)}</div><div style="margin-top:2px">"${esc(cleanQ)}"</div></div>`; }).join("") : `<i>No quotes yet.</i>`);
  } else if (logicalTab === 3) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openNoteModal(${idx},${isBook})">+ Add Note</button></div>` + (nts.length ? nts.map(n => `<div class="log-card" onclick="openNoteModal(${idx},${isBook},'${esc(n["Note ID"])}')"><div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(fmtDate(n.Date))}</div><div style="margin-top:2px">${esc(n.Note)}</div></div>`).join("") : `<i>No notes yet.</i>`);
  } else {
    const wcRow = !isBook ? `<div class="pill-row">${gPill("W", item.W, idx, "W")}${gPill("C", item.C, idx, "C")}</div>` : "";
    paneHtml = `<div class="pill-row" style="justify-content:space-between;margin-bottom:5px"><button class="btn-pill pink sm" onclick="openUnifiedLog(${idx},${isBook})">+ Add Log</button>${wcRow}</div>` + (visLgs.length ? visLgs.map(l => { const ds = fmtDate(l["Date Started"]), df = fmtDate(l["Date Finished"] || l["Local Date"]), dtTxt = ds && df && ds !== df ? ds + " \u2192 " + df : (df || ds), chC = cleanChaptersStr(cleanLogField(l["Chapters Read"]), item), wC = cleanLogField(l["Words Logged"]), pRaw = cleanLogField(l["Pages Read"]) || (isBook ? (cleanLogField(l["Pages Range"]) || (/^\d+-\d+$/.test(wC) ? wC : "")) : ""), pNum = pRaw.includes("-") ? pRaw.split("-").pop() : pRaw, det = [!isBook && chC ? "Ch: " + esc(chC) : "", pNum ? esc(pNum) + "p" : "", !isBook && Number(wC) > 0 ? fmtWords(wC) : "", l.Type && l.Type !== "Chapter" && l.Type !== "Pages" ? esc(l.Type) : ""].filter(Boolean).join(" \u2022 "); return `<div class="log-card" onclick="openUnifiedLog(${idx},${isBook},{editId:'${esc(l["Log ID"])}'})"><div><strong>${esc(dtTxt || "Undated")}</strong></div>${det ? `<div style="font-size:11px;color:var(--muted);margin-top:2px">${det}</div>` : ""}</div>`; }).join("") : `<i>No reading logs yet.</i>`);
  }
  mc.innerHTML = `${needsUpd ? `<div class="update-ribbon"></div>` : ""}<button type="button" class="plus-pill ${isBook?"book-seam":"banner-seam"}" onclick="event.stopPropagation();STATE.quickPop=(STATE.quickPop==='det_${idx}'?null:'det_${idx}');renderDetail()">+</button>${STATE.quickPop==='det_${idx}'?`<div class="quick-pop" onclick="event.stopPropagation()"><button onclick="STATE.quickPop=null;openUnifiedLog(${idx},${isBook})">+ Log</button><button onclick="STATE.quickPop=null;openQuoteModal(${idx},${isBook})">+ Quote</button><button onclick="STATE.quickPop=null;openNoteModal(${idx},${isBook})">+ Note</button></div>`:""}<div class="d-banner${isBook ? ' book-d' : ''}" onclick="event.stopPropagation();if(!${isBook}){const u=String(STATE.data.fics[${idx}]?.Identifiers||'').replace(/^url:/i,'');if(u)window.open(u,'_blank');}"><img src="${b.src}" style="object-position:${b.pos}" /></div><div class="d-acts"><div class="d-ibtn" onclick="event.stopPropagation();closeModal()">\u2715</div></div><div class="d-title-box" data-g="dtitle" data-idx="${idx}" data-book="${isBook?1:0}" oncontextmenu="return false"><div class="card-title">${fav ? "\u2665 " : ""}${esc(item.Title)}</div><div class="card-sub">${isBook ? esc(item.Author) : `${esc(item.Author)} \u2022 ${esc(item.Fandom)}`}</div></div><div class="d-body"><div class="pill-row">${metaRow}</div><div class="d-tabs">${tList.map((t, i) => `<button class="d-tab ${i === tab ? "active" : ""}" onclick="STATE.detail.tab=${i};renderDetail()">${t}</button>`).join("")}</div><div class="d-pane-wrap"><div class="d-pane">${paneHtml}</div><div class="d-pane-fade"></div></div></div>`;
  bindGestures(mc);
}
function sendToChar(idx, ask) { const f = STATE.data.fics[idx]; if (!f) return; if (ask && !confirm(`Send "${f.Title}" to Char TBR?`)) return; queueAction({ action: "sendToChar", fic: f }); if (ask) alert("Sent to Char TBR."); }function openUnifiedLog(idx, isBook, opts) {
  opts = opts || {};
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  if (!item) return;
  const st = isBook ? String(item["Exclusive Shelf"] || "").trim().toLowerCase() : String(item["Reading Status"] || "").trim().toLowerCase();
  const isHold = st === "on-hold" || st === "on hold";
  const editLog = opts.editId ? STATE.data.logs.find(l => String(l["Log ID"]) === String(opts.editId)) : null;
  const passLogs = getCurrentPassLogs(item, isBook), prog = getProgressInfo(item, isBook), chs = isBook ? [] : getFicChapters(item);
  const rawCh = !isBook ? cleanChaptersStr(item.Chapters, item) : "";
  const totCh = !isBook ? (chs.length || Number(rawCh.includes("/") ? rawCh.split("/")[1] : rawCh) || 0) : 0;
  const nextCh = !isBook ? (opts.preCh || opts.partStart || Math.min(totCh || 1, prog.maxCh + 1)) : 0;
  const endCh = !isBook ? (opts.partEnd || (opts.preCh ? opts.preCh : nextCh)) : 0;
  let initMode = isHold ? "resume" : "reading";
  if (editLog) {
    const et = String(editLog.Type || "").toLowerCase();
    initMode = et.includes("finish") ? "finished" : et.includes("past") ? "past" : et.includes("hold") ? "hold" : et.includes("resume") ? "resume" : "reading";
  }
  const priorYes = !isBook && STATE.data.logs.some(l => normId(l["Fic ID"]) === normId(item.Identifiers) && String(l["Send to Char?"]||"").toLowerCase() === "yes"); const recVal = !isBook ? String(item["Rec for Char"] || "").trim() : ""; const priorChar = (recVal === "Sent" || priorYes) ? "Sent" : (recVal === "To Send" ? "To Send" : (recVal === "No" ? "No" : ""));
  const charChoice = editLog ? (editLog["Send to Char?"] || "") : priorChar;
  const totPages = Number(isBook ? item["Number of Pages"] : item["Kobo Pages"]) || "";
  const hasLogs = passLogs.some(l => (Number(cleanLogField(l["Pages Read"]))||0)>0 || cleanLogField(l["Chapters Read"])); const rawEst = !isBook && endCh ? calcKoboEstimate(item, passLogs, endCh, totPages) : (isBook ? prog.loggedPages : 0); const estPage = editLog ? (cleanLogField(editLog["Pages Read"]) || "") : (hasLogs && rawEst ? rawEst : "");
  let sCh = nextCh, eCh = endCh;
  if (editLog && !isBook) {
    const ec = cleanChaptersStr(cleanLogField(editLog["Chapters Read"]), item);
    if (ec.includes("-")) { const p = ec.split("-"); sCh = Number(p[0]) || 1; eCh = Number(p[1]) || sCh; }
    else if (ec) { sCh = Number(ec) || 1; eCh = sCh; }
  }
  STATE.logSt = { idx, isBook, mode: initMode, passMode: opts.passMode || "", editId: opts.editId || "", charVal: charChoice, hadCharYes: priorChar === "Sent", charLocked: priorChar === "Sent", pageHint: (!editLog && !hasLogs) ? (rawEst ? ("est. " + rawEst) : "Optional") : "e.g. 68", progCtx: prog.pill ? ("Current: " + prog.pill) : "Not started yet", sCh, eCh, totPages, curPage: estPage, startDt: editLog ? (String(editLog["Date Started"] || "").slice(0, 10) || todayStr()) : ((opts.passMode==="start"||opts.passMode==="reread") ? todayStr() : (String(item["Date Started"] || "").slice(0, 10) || todayStr())), endDt: editLog ? (String(editLog["Date Finished"] || editLog["Local Date"] || "").slice(0, 10) || todayStr()) : todayStr() };
  renderUnifiedLog();
}
function setLogMode(m) {
  if (!STATE.logSt) return;
  const st = STATE.logSt, item = (st.isBook ? STATE.data.books : STATE.data.fics)[st.idx];
  st.mode = m;
  if (m === "finished" || m === "caughtup") {
    const prog = getProgressInfo(item, st.isBook), chs = st.isBook ? [] : getFicChapters(item);
    const rawCh = !st.isBook ? cleanChaptersStr(item.Chapters, item) : "";
    const totCh = !st.isBook ? (chs.length || Number(rawCh.includes("/") ? rawCh.split("/")[1] : rawCh) || 1) : 0;
    if (!st.isBook) { st.sCh = Math.min(totCh, prog.maxCh + 1); st.eCh = totCh; }
    if (st.totPages) st.curPage = st.totPages;
  } else if (m === "hold" || m === "resume") {
    st.sCh = 0; st.eCh = 0;
  }
  renderUnifiedLog();
}
function onLogChChange() {
  if (!STATE.logSt) return;
  const st = STATE.logSt, item = STATE.data.fics[st.idx], sEl = document.getElementById("ulStartCh"), eEl = document.getElementById("ulEndCh"), tpEl = document.getElementById("ulTotPages");
  if (tpEl) st.totPages = Number(tpEl.value) || "";
  if (sEl) {
    st.sCh = Number(sEl.value) || 0;
    st.eCh = eEl && eEl.value ? Math.max(st.sCh, Number(eEl.value)) : st.sCh;
    if (st.sCh > 0 && st.totPages) {
      const est = calcKoboEstimate(item, getCurrentPassLogs(item, false), st.eCh, st.totPages);
      if (est) { st.curPage = est; const pgEl = document.getElementById("ulCurPage"); if (pgEl) pgEl.value = est; }
    }
  }
}
function onLogPartChange(val) {
  if (!val || !STATE.logSt) return;
  const [a, b] = val.split("-").map(Number);
  STATE.logSt.sCh = a; STATE.logSt.eCh = b;
  const item = STATE.data.fics[STATE.logSt.idx];
  if (STATE.logSt.totPages) STATE.logSt.curPage = calcKoboEstimate(item, getCurrentPassLogs(item, false), b, STATE.logSt.totPages) || STATE.logSt.curPage;
  renderUnifiedLog();
}
function renderUnifiedLog() {
  const st = STATE.logSt; if (!st) return;
  const item = (st.isBook ? STATE.data.books : STATE.data.fics)[st.idx], mc = document.getElementById("modalCard");
  mc.classList.add("auto-h");
  const fSt = !st.isBook ? String(item["Reading Status"] || "").trim().toLowerCase() : "";
  const isWip = !st.isBook && (fSt === "wip" || String(item["Short Status"] || "").includes("\uD83D\uDE34"));
  const isHold = st.isBook ? String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "on-hold" : fSt === "on hold";
  const modes = [["reading", "Reading"], ["finished", "Finished"]];
  if (isWip) modes.push(["caughtup", "Caught Up"]);
  modes.push([isHold ? "resume" : "hold", isHold ? "Resume" : "On Hold"]);
  modes.push(["past", "Past Read"]);
  const modeHtml = !st.editId ? `<div class="seg-row">${modes.map(([k, l]) => `<button type="button" class="seg-pill ${st.mode===k?"active":""}" onclick="setLogMode('${k}')">${l}</button>`).join("")}</div>` : "";
  const chs = st.isBook ? [] : getFicChapters(item), parts = !st.isBook ? getAnthologyParts(item, getCurrentPassLogs(item, false)) : [];
  let progHtml = "";
  if (!st.isBook && st.mode !== "hold" && st.mode !== "resume") {
    const partSel = parts.length ? `<label>Anthology Story (optional)<select onchange="onLogPartChange(this.value)"><option value="">Select story...</option>${parts.map(p => `<option value="${p.startCh}-${p.endCh}" ${st.sCh===p.startCh&&st.eCh===p.endCh?"selected":""}>${esc(p.title)} (Ch ${p.startCh}-${p.endCh})</option>`).join("")}</select></label>` : "";
    const chOpts = chs.map(c => `<option value="${c[1]}" ${Number(c[1])===st.sCh?"selected":""}>Ch. ${c[1]} (${fmtWords(c[6])}) — ${esc(String(c[4]||"").replace(/^\d+\.\s*/,""))}</option>`).join("");
    const endOpts = chs.map(c => `<option value="${c[1]}" ${Number(c[1])===st.eCh&&st.eCh>st.sCh?"selected":""}>Ch ${c[1]}: ${esc(String(c[4]||"").replace(/^\d+\.\s*/,""))}</option>`).join("");
    const chBox = chs.length ? `${partSel}<div class="sf-grid"><label>From Chapter<select id="ulStartCh" onchange="onLogChChange()"><option value="0">None (pages only)</option>${chOpts}</select></label><label>To Chapter<select id="ulEndCh" onchange="onLogChChange()"><option value="">Single chapter</option>${endOpts}</select></label></div>` : `<label>Chapters Read (e.g. 1-5)<input id="ulChTxt" value="${st.sCh? (st.eCh>st.sCh?st.sCh+'-'+st.eCh:st.sCh):""}" placeholder="e.g. 1-3"></label>`;
    progHtml = `${chBox}<div class="sf-grid"><label>Total Kobo Pages<input id="ulTotPages" type="number" value="${esc(st.totPages)}" oninput="onLogChChange()" placeholder="e.g. 240"></label><label>Current Kobo Page<input id="ulCurPage" type="number" value="${esc(st.curPage)}" placeholder="${esc(st.pageHint||"Optional")}"></label></div>`;
  } else if (st.isBook && st.mode !== "hold" && st.mode !== "resume") {
    progHtml = `<div class="sf-grid"><label>Total Pages<input id="ulTotPages" type="number" value="${esc(st.totPages)}" placeholder="e.g. 367"></label><label>Current Page Reached<input id="ulCurPage" type="number" value="${esc(st.curPage)}" placeholder="${esc(st.pageHint||"Optional")}"></label></div>`;
  }
  const showDates = st.mode === "finished" || st.mode === "caughtup" || st.mode === "past" || st.passMode === "start" || st.passMode === "reread";
  const dateHtml = showDates ? `<div class="sf-grid"><label>Start Date${st.mode==="past"?" / Year":""}<input id="ulStartDt" type="${st.mode==="past"?"text":"date"}" value="${esc(st.startDt)}"></label><label>${st.mode==="finished"?"Finish":"Session"} Date${st.mode==="past"?" / Year":""}<input id="ulEndDt" type="${st.mode==="past"?"text":"date"}" value="${esc(st.endDt)}"></label></div>` : `<label>Date<input id="ulEndDt" type="date" value="${esc(st.endDt)}"></label>`;
  const gOpts = ["", "Green", "Yellow", "Red"], wSel = gOpts.map(v => `<option value="${v}" ${item.W===v?"selected":""}>${v||"Not set"}</option>`).join(""), cSel = gOpts.map(v => `<option value="${v}" ${item.C===v?"selected":""}>${v||"Not set"}</option>`).join("");
  const fav = String(item.Favorite || "").toLowerCase() === "yes";
  const finExtra = (st.mode === "finished" || st.mode === "caughtup" || st.mode === "past") ? `${!st.isBook ? `<div class="sf-grid"><label>Writing [W]<select id="ulW">${wSel}</select></label><label>Content [C]<select id="ulC">${cSel}</select></label></div>` : ""}<label class="char-opt"><input type="checkbox" id="ulFav" ${fav?"checked":""}><span>Mark Favorite (\u2665)</span></label>${st.mode==="past"?`<label class="char-opt"><input type="checkbox" id="ulMarkRtd"><span>Mark Finished (${st.isBook?"RTD":"RTD"})</span></label>`:""}` : "";
  const charHtml = !st.isBook ? (st.charLocked ? `<div class="seg-row"><span class="char-locked-badge">\u2713 Sent to Char</span><button type="button" class="text-btn" onclick="STATE.logSt.charLocked=false;renderUnifiedLog()">Edit</button></div>` : `<label>Send to Char?<div class="seg-row">${[["","Undecided"],["No","No"],["To Send","To Send"],["Sent","Sent"]].map(([v,l]) => `<button type="button" class="seg-pill ${v==="Sent"?"char-yes":(v==="To Send"?"char-tosend":"")} ${st.charVal===v?"active":""}" onclick="STATE.logSt.charVal='${v}';renderUnifiedLog()">${l}</button>`).join("")}</div></label>`) : "";
  const delBtn = st.editId ? `<button type="button" class="btn-pill danger" onclick="delLog('${esc(st.editId)}')">Delete</button>` : `<span></span>`;
  mc.innerHTML = `<div class="form-box"><h3>${st.editId ? "Edit Log" : "Log"} \u2014 ${esc(item.Title)}</h3><div class="log-ctx-bar">${esc(st.progCtx||"")}</div>${modeHtml}${progHtml}${dateHtml}${finExtra}${charHtml}<div class="row-btns split">${delBtn}<div style="display:flex;gap:6px"><button type="button" class="btn-pill" onclick="closeModal()">Cancel</button><button type="button" class="btn-pill pink" onclick="submitUnifiedLog()">Save</button></div></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}function submitUnifiedLog() {
  const st = STATE.logSt; if (!st) return;
  const item = (st.isBook ? STATE.data.books : STATE.data.fics)[st.idx];
  const chs = st.isBook ? [] : getFicChapters(item), prevProg = getProgressInfo(item, st.isBook);
  const tp = Number(document.getElementById("ulTotPages")?.value) || 0;
  const cp = Number(document.getElementById("ulCurPage")?.value) || 0;
  const sDt = (document.getElementById("ulStartDt")?.value || st.startDt || todayStr()).trim();
  const eDt = (document.getElementById("ulEndDt")?.value || todayStr()).trim();
  const nowIso = new Date().toISOString();
  if (!st.editId && (st.passMode === "start" || st.passMode === "reread") && st.mode !== "past") {
    const pType = st.passMode === "reread" ? "Reread" : "Start";
    const pRow = { "Log ID": "log_" + Date.now(), "Fic ID": st.isBook ? "" : item.Identifiers, "Book ID": st.isBook ? item["Book Id"] : "", Type: pType, "Date Started": sDt, "Date Finished": "", "Words Logged": 0, "Pages Range": "", "Pages Read": 0, "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": nowIso, "Local Date": sDt };
    STATE.data.logs.push(pRow); queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: pRow });
  }
  let chRead = "", words = 0;
  if (!st.isBook && st.mode !== "hold" && st.mode !== "resume") {
    const sEl = document.getElementById("ulStartCh"), eEl = document.getElementById("ulEndCh"), txtEl = document.getElementById("ulChTxt");
    if (sEl && chs.length) {
      const s = Number(sEl.value) || 0, e = eEl && eEl.value ? Math.max(s, Number(eEl.value)) : s;
      if (s > 0) { chRead = e > s ? s + "-" + e : String(s); chs.forEach(c => { if (Number(c[1]) >= s && Number(c[1]) <= e) words += Number(c[6]) || 0; }); }
    } else if (txtEl && txtEl.value.trim()) {
      chRead = txtEl.value.trim();
      const dSet = expandChSet([{ "Chapters Read": chRead }]);
      if (chs.length && dSet.size) chs.forEach(c => { if (dSet.has(Number(c[1]) || 0)) words += Number(c[6]) || 0; });
      else words = Math.max(0, (Number(item.Words) || 0) - prevProg.loggedWords);
    }
  }
  const prevOther = st.editId ? Math.max(0, ...getCurrentPassLogs(item, st.isBook).filter(l => String(l["Log ID"]) !== String(st.editId)).map(l => Number(cleanLogField(l["Pages Read"])) || 0)) : (prevProg.loggedPages || 0); const pgRange = cp > 0 ? (Math.min(cp, prevOther + 1) + "-" + cp) : "";
  const wEl = document.getElementById("ulW"), cEl = document.getElementById("ulC"), favEl = document.getElementById("ulFav"), rtdEl = document.getElementById("ulMarkRtd");
  if (st.isBook) {
    const bUpd = { "Book Id": item["Book Id"] };
    if (tp > 0) { item["Number of Pages"] = tp; bUpd["Number of Pages"] = tp; }
    if (!st.editId && (st.mode === "reading" || st.mode === "resume")) { item["Exclusive Shelf"] = "currently-reading"; bUpd["Exclusive Shelf"] = "currently-reading"; if (st.passMode === "start" || st.passMode === "reread" || !item["Date Started"]) { item["Date Started"] = sDt; bUpd["Date Started"] = sDt; } }
    else if (!st.editId && st.mode === "hold") { item["Exclusive Shelf"] = "on-hold"; bUpd["Exclusive Shelf"] = "on-hold"; }
    else if (!st.editId && (st.mode === "finished" || (st.mode === "past" && rtdEl?.checked))) { item["Exclusive Shelf"] = "read"; item["Date Read"] = eDt; bUpd["Exclusive Shelf"] = "read"; bUpd["Date Read"] = eDt; }
    if (favEl) { item.Favorite = favEl.checked ? "Yes" : ""; bUpd.Favorite = item.Favorite; }
    if (Object.keys(bUpd).length > 1) queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: bUpd });
  } else {
    const fUpd = { Identifiers: item.Identifiers };
    if (tp > 0) { item["Kobo Pages"] = tp; fUpd["Kobo Pages"] = tp; }
    if (!st.editId && (st.mode === "reading" || st.mode === "resume")) { item["Reading Status"] = "Reading"; fUpd["Reading Status"] = "Reading"; if (st.passMode === "start" || st.passMode === "reread" || !item["Date Started"]) { item["Date Started"] = sDt; fUpd["Date Started"] = sDt; } }
    else if (!st.editId && st.mode === "hold") { item["Reading Status"] = "On Hold"; fUpd["Reading Status"] = "On Hold"; }
    else if (!st.editId && st.mode === "caughtup") { item["Reading Status"] = "WIP"; fUpd["Reading Status"] = "WIP"; }
    else if (!st.editId && (st.mode === "finished" || (st.mode === "past" && rtdEl?.checked))) { item["Reading Status"] = "RTD"; fUpd["Reading Status"] = "RTD"; }
    if (wEl) { item.W = wEl.value; fUpd.W = wEl.value; }
    if (cEl) { item.C = cEl.value; fUpd.C = cEl.value; }
    if (favEl) { item.Favorite = favEl.checked ? "Yes" : ""; fUpd.Favorite = item.Favorite; }
    if (Object.keys(fUpd).length > 1) queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: fUpd });
    if (st.charVal !== String(item["Rec for Char"]||"")) { item["Rec for Char"] = st.charVal; fUpd["Rec for Char"] = st.charVal; } if (st.charVal === "Sent" && !st.hadCharYes) sendToChar(st.idx, false); const logCharVal = st.charVal === "Sent" ? "Yes" : (st.charVal === "No" ? "No" : "");
  }
  const hasPayload = st.editId || chRead || cp > 0 || st.mode === "finished" || st.mode === "caughtup" || st.mode === "past" || st.charVal;
  if (hasPayload) {
    const tMap = { reading: st.isBook ? "Pages" : "Chapter", finished: "Finish", caughtup: "Chapter", hold: "On Hold", resume: "Resume", past: "Past Read" };
    const existing = st.editId ? STATE.data.logs.find(l => String(l["Log ID"]) === String(st.editId)) : null;
    const row = existing ? Object.assign({}, existing, { "Date Started": sDt, "Date Finished": eDt, "Words Logged": st.isBook ? "" : words, "Pages Range": pgRange || existing["Pages Range"] || "", "Pages Read": cp || "", "Chapters Read": chRead, "Send to Char?": st.isBook ? "" : logCharVal, "Local Date": eDt }) : { "Log ID": "log_" + (Date.now() + 1), "Fic ID": st.isBook ? "" : item.Identifiers, "Book ID": st.isBook ? item["Book Id"] : "", Type: tMap[st.mode] || "Chapter", "Date Started": sDt, "Date Finished": eDt, "Words Logged": st.isBook ? "" : words, "Pages Range": pgRange, "Pages Read": cp || "", "Chapters Read": chRead, "Kobo Settings": "", "Send to Char?": st.isBook ? "" : logCharVal, "Timestamp UTC": new Date(Date.now() + 1).toISOString(), "Local Date": eDt };
    if (existing) Object.assign(existing, row); else STATE.data.logs.push(row);
    queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row });
  }
  STATE.logSt = null; saveLocal(); render();
  if (STATE.detail) renderDetail(); else closeModal();
}
function delLog(logId) {
  const row = STATE.data.logs.find(l => String(l["Log ID"]) === String(logId));
  if (!row || !confirm("Delete this reading log entry?")) return;
  const wasFin = String(row.Type || "").toLowerCase().includes("finish");
  STATE.data.logs = STATE.data.logs.filter(l => String(l["Log ID"]) !== String(logId));
  saveLocal(); queueAction({ action: "delete", tab: "Reading_Log", keyCol: "Log ID", keyVal: logId });
  if (wasFin && STATE.detail && confirm("Move this item back to Reading?")) {
    const { idx, isBook } = STATE.detail, it = (isBook ? STATE.data.books : STATE.data.fics)[idx];
    if (isBook) { it["Exclusive Shelf"] = "currently-reading"; queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": it["Book Id"], "Exclusive Shelf": "currently-reading" } }); }
    else { it["Reading Status"] = "Reading"; queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: it.Identifiers, "Reading Status": "Reading" } }); }
    saveLocal();
  }
  STATE.logSt = null; render();
  if (STATE.detail) renderDetail(); else closeModal();
}
function openQuoteModal(idx, isBook, editId) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], ex = editId ? STATE.data.quotes.find(q => String(q["Quote ID"]) === String(editId)) : null;
  const chs = isBook ? [] : getFicChapters(item), chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
  const exParts = ex ? String(ex["Page or Chapter"] || "").split("\u2014").map(s => s.trim()) : [];
  const chSel = chs.length ? `<select id="qChap"><option value="">No specific chapter</option>${chs.map(c => { const v = `Ch. ${c[1]} (${c[4]})`; return `<option value="${esc(v)}" ${exParts[0]===v?"selected":""}>Ch. ${c[1]}: ${esc(String(c[4]||"").replace(/^\d+\.\s*/,""))}</option>`; }).join("")}</select>` : `<input id="qChap" value="${esc(exParts[0]||"")}" placeholder="Page or Chapter (optional)">`;
  const spkList = (exParts[1] || "").split(",").map(s => s.trim());
  const charPick = !isBook && chars.length ? `<div style="font-size:11.5px;font-weight:700">Speaker / Character</div><div class="char-grid"><label class="char-opt"><input type="checkbox" id="qNone" ${spkList.includes("None / Narration")?"checked":""} onchange="if(this.checked)document.querySelectorAll('.qChar').forEach(c=>c.checked=false)"><span>None / Narration</span></label>${chars.map(c => `<label class="char-opt"><input type="checkbox" class="qChar" value="${esc(c)}" ${spkList.includes(c)?"checked":""} onchange="const n=document.getElementById('qNone');if(n)n.checked=false"><span>${esc(c)}</span></label>`).join("")}</div>` : (isBook ? `<input id="qSpeaker" value="${esc(exParts[1]||"")}" placeholder="Speaker / Character (optional)">` : "");
  const delB = ex ? `<button type="button" class="btn-pill danger" onclick="delQuote('${esc(ex["Quote ID"])}',${idx},${isBook})">Delete</button>` : `<span></span>`;
  const mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>${ex ? "Edit Quote" : "Add Quote"}</h3>${chSel}${charPick}<textarea id="qText" rows="3" placeholder="Paste or type quote...">${esc(ex?.Quote||"")}</textarea><label>Date<input id="qDate" type="date" value="${esc(String(ex?.["Date Added"]||todayStr()).slice(0,10))}"></label><div class="row-btns split">${delB}<div style="display:flex;gap:6px"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitQuote(${idx},${isBook},'${esc(editId||"")}')">Save Quote</button></div></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitQuote(idx, isBook, editId) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], txt = document.getElementById("qText").value.trim(); if (!txt) return;
  const chVal = document.getElementById("qChap").value.trim(), spk = isBook ? (document.getElementById("qSpeaker")?.value || "").trim() : (document.getElementById("qNone")?.checked ? "None / Narration" : Array.from(document.querySelectorAll(".qChar:checked")).map(c => c.value).join(", "));
  const row = { "Quote ID": editId || ("qt_" + Date.now()), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Quote: txt, "Page or Chapter": [chVal, spk].filter(Boolean).join(" \u2014 "), "Date Added": document.getElementById("qDate").value || todayStr() };
  const ex = editId ? STATE.data.quotes.find(q => String(q["Quote ID"]) === String(editId)) : null;
  if (ex) Object.assign(ex, row); else STATE.data.quotes.push(row);
  saveLocal(); queueAction({ action: "upsert", tab: "Quotes", keyCol: "Quote ID", row });
  if (STATE.detail) openDetail(idx, isBook, isBook ? 1 : 2); else closeModal();
}
function delQuote(id, idx, isBook) { if (!confirm("Delete this quote?")) return; STATE.data.quotes = STATE.data.quotes.filter(q => String(q["Quote ID"]) !== String(id)); saveLocal(); queueAction({ action: "delete", tab: "Quotes", keyCol: "Quote ID", keyVal: id }); if (STATE.detail) openDetail(idx, isBook, isBook ? 1 : 2); else closeModal(); }
function openNoteModal(idx, isBook, editId) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], ex = editId ? STATE.data.notes.find(n => String(n["Note ID"]) === String(editId)) : null;
  const chs = isBook ? [] : getFicChapters(item), m = ex ? String(ex.Note || "").match(/^\[(Ch\.\s*\d+)\]\s*(.*)$/s) : null;
  const selCh = m ? m[1] : "", bodyTxt = m ? m[2] : (ex?.Note || "");
  const chSel = chs.length ? `<select id="nChap"><option value="">General note</option>${chs.map(c => `<option value="Ch. ${c[1]}" ${selCh===`Ch. ${c[1]}`?"selected":""}>Ch. ${c[1]}: ${esc(String(c[4]||"").replace(/^\d+\.\s*/,""))}</option>`).join("")}</select>` : "";
  const delB = ex ? `<button type="button" class="btn-pill danger" onclick="delNote('${esc(ex["Note ID"])}',${idx},${isBook})">Delete</button>` : `<span></span>`;
  const mc = document.getElementById("modalCard"); mc.classList.add("auto-h");
  mc.innerHTML = `<div class="form-box"><h3>${ex ? "Edit Note" : "Add Note"}</h3>${chSel}<textarea id="nText" rows="3" placeholder="Write your note...">${esc(bodyTxt)}</textarea><label>Date<input id="nDate" type="date" value="${esc(String(ex?.Date||todayStr()).slice(0,10))}"></label><div class="row-btns split">${delB}<div style="display:flex;gap:6px"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="submitNote(${idx},${isBook},'${esc(editId||"")}')">Save Note</button></div></div></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function submitNote(idx, isBook, editId) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx], raw = document.getElementById("nText").value.trim(); if (!raw) return;
  const chVal = (document.getElementById("nChap")?.value || "").trim(), row = { "Note ID": editId || ("nt_" + Date.now()), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Date: document.getElementById("nDate").value || todayStr(), Note: chVal ? `[${chVal}] ${raw}` : raw };
  const ex = editId ? STATE.data.notes.find(n => String(n["Note ID"]) === String(editId)) : null;
  if (ex) Object.assign(ex, row); else STATE.data.notes.push(row);
  saveLocal(); queueAction({ action: "upsert", tab: "Notes", keyCol: "Note ID", row });
  if (STATE.detail) openDetail(idx, isBook, isBook ? 2 : 3); else closeModal();
}
function delNote(id, idx, isBook) { if (!confirm("Delete this note?")) return; STATE.data.notes = STATE.data.notes.filter(n => String(n["Note ID"]) !== String(id)); saveLocal(); queueAction({ action: "delete", tab: "Notes", keyCol: "Note ID", keyVal: id }); if (STATE.detail) openDetail(idx, isBook, isBook ? 2 : 3); else closeModal(); }
function openSetupModal() { const mc = document.getElementById("modalCard"); mc.classList.add("auto-h"); mc.innerHTML = `<div class="form-box"><h3>Backend Setup</h3><label>Apps Script Web App URL<input id="setUrl" type="url" value="${esc(STATE.url)}"></label>${STATE.lastErr ? `<div style="font-size:11px;color:#b91c1c">Last error: ${esc(STATE.lastErr)}</div>` : ""}<div class="row-btns"><button class="btn-pill" onclick="closeModal()">Cancel</button><button class="btn-pill pink" onclick="STATE.url=document.getElementById('setUrl').value.trim()||API_URL;localStorage.setItem('rt_webapp_url',STATE.url);closeModal();syncNow(true)">Save &amp; Sync</button></div></div>`; document.getElementById("modalBackdrop").classList.remove("hidden"); }
function addDownLink() { const inp = document.getElementById("downUrl"), u = (inp?.value || "").trim(); if (!u) return; const row = { "Down ID": "dn_" + Date.now(), URL: u, "Added At": todayStr() }; STATE.data.down.push(row); saveLocal(); queueAction({ action: "upsert", tab: "Down", keyCol: "Down ID", row }); render(); }
function openDownEdit(id) { const d = STATE.data.down.find(x => String(x["Down ID"]) === String(id)); if (!d) return; const mc = document.getElementById("modalCard"); mc.classList.add("auto-h"); mc.innerHTML = `<div class="form-box"><h3>Edit Queued Link</h3><label>URL<input id="edDownUrl" type="url" value="${esc(d.URL)}"></label><div class="row-btns split"><button class="btn-pill danger" onclick="delDownLink('${esc(id)}');closeModal()">Delete</button><div style="display:flex;gap:6px"><button class="btn-pill" onclick="window.open(document.getElementById('edDownUrl').value.trim(),'_blank')">Open</button><button class="btn-pill pink" onclick="saveDownEdit('${esc(id)}')">Save</button></div></div></div>`; document.getElementById("modalBackdrop").classList.remove("hidden"); }
function saveDownEdit(id) { const d = STATE.data.down.find(x => String(x["Down ID"]) === String(id)), u = (document.getElementById("edDownUrl")?.value || "").trim(); if (!d || !u) return; d.URL = u; saveLocal(); queueAction({ action: "upsert", tab: "Down", keyCol: "Down ID", row: d }); closeModal(); render(); }
function delDownLink(id) { STATE.data.down = STATE.data.down.filter(d => String(d["Down ID"]) !== String(id)); saveLocal(); queueAction({ action: "delete", tab: "Down", keyCol: "Down ID", keyVal: id }); render(); }
const FIC_SORTS = [["author","Author"],["title","Title"],["words","Words"],["upd","Date Updated"],["pub","Date Published"]];
const BOOK_SORTS = [["author","Author"],["title","Title"],["pages","Pages"],["read","Date Read"],["pub","Year Published"]];
function toggleArr(arr, v) { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
function setSort(k) { if (STATE.sort === k) STATE.sortDir *= -1; else { STATE.sort = k; STATE.sortDir = 1; } STATE.sfPop = null; renderSortFilter(); render(); }
function toggleSfPop(k, e) { if (e) e.stopPropagation(); STATE.sfPop = STATE.sfPop === k ? null : k; renderSortFilter(); }
function clearSfGroup(k) { if (k === "fandom") STATE.fandoms = []; if (k === "ship") STATE.ships = []; if (k === "char") STATE.chars = []; if (k === "rating") STATE.ratings = []; if (k === "genre") STATE.genres = []; renderSortFilter(); render(); }
function renderSortFilter() {
  const fb = document.getElementById("sfDrawer"), isB = STATE.tab === "books", sList = isB ? BOOK_SORTS : FIC_SORTS;
  const curLbl = (sList.find(x => x[0] === STATE.sort) || sList[0])[1].replace("Date ", "").replace("Year ", "");
  const sortHtml = `<div class="sort-split"><button onclick="toggleSfPop('sort',event)">${esc(curLbl)}</button><button class="dir-btn" onclick="STATE.sortDir*=-1;renderSortFilter();render()">${STATE.sortDir === 1 ? "\u2191" : "\u2193"}</button></div>`;
  const tDefs = isB ? [["alltabs","All Tabs"],["fav","Favorite"]] : [["alltabs","All Tabs"],["wip","WIP"],["upd","Update"],["fav","Favorite"],["kobo","Kobo"]];
  const togHtml = tDefs.map(([k, l]) => `<button class="chip ${STATE.toggles.includes(k)?"active":""}" onclick="toggleArr(STATE.toggles,'${k}');renderSortFilter();render()">${l}</button>`).join("");
  const row1 = `<div class="sf-top-row"><div class="sf-search-box"><input id="searchInput" type="search" value="${esc(STATE.search)}" placeholder="Search..." oninput="STATE.search=this.value;render()" autocomplete="off" />${STATE.search ? `<button class="text-btn" onclick="STATE.search='';renderSortFilter();render()">&#10005;</button>` : ""}</div>${sortHtml}</div><div class="sf-toggles-row">${togHtml}</div>`;
  const r2Btn = (k, lbl, arr) => `<button class="chip ${arr.length?"active":""}" onclick="toggleSfPop('${k}',event)">${lbl}${arr.length ? " (" + arr.length + ")" : ""} \u25BE</button>`;
  const row2 = isB ? `<div class="sf-row2-1">${r2Btn("genre","Genre",STATE.genres)}</div>` : `<div class="sf-row2-4">${r2Btn("fandom","Fandom",STATE.fandoms)}${r2Btn("ship","Ship",STATE.ships)}${r2Btn("char","Character",STATE.chars)}${r2Btn("rating","Rating",STATE.ratings)}</div>`;
  let popHtml = "";
  if (STATE.sfPop === "sort") {
    popHtml = `<div class="sf-pop" onclick="event.stopPropagation()"><div class="sf-pop-head"><span>Sort By</span><button class="btn-pill sm" onclick="STATE.sfPop=null;renderSortFilter()">Done</button></div><div class="sf-pop-grid">${sList.map(([k, l]) => `<button class="chip ${STATE.sort===k?"active":""}" onclick="setSort('${k}')">${esc(l)}${STATE.sort===k ? (STATE.sortDir===1?" \u2191":" \u2193") : ""}</button>`).join("")}</div></div>`;
  } else if (STATE.sfPop) {
    const map = {
      fandom: ["Fandom", STATE.fandoms, [...new Set(STATE.data.fics.map(f => String(f.Fandom || "").trim()).filter(Boolean))].sort()],
      ship: ["Ship", STATE.ships, [...new Set(STATE.data.fics.map(f => String(f.Ship || "").trim()).filter(Boolean))].sort()],
      char: ["Character", STATE.chars, [...new Set(STATE.data.fics.flatMap(f => String(f.Characters || "").split(",").map(s => s.trim())).filter(Boolean))].sort()],
      rating: ["Rating", STATE.ratings, [...new Set(STATE.data.fics.map(f => String(f.Rated || "").trim()).filter(Boolean))].sort()],
      genre: ["Genre", STATE.genres, [...new Set(STATE.data.books.map(b => String(b.Genre || "").trim()).filter(Boolean))].sort()]
    }[STATE.sfPop];
    if (map) { const [title, sel, opts] = map; popHtml = `<div class="sf-pop" onclick="event.stopPropagation()"><div class="sf-pop-head"><span>${title}${sel.length?" ("+sel.length+")":""}</span><div style="display:flex;gap:5px">${sel.length?`<button class="btn-pill sm" onclick="clearSfGroup('${STATE.sfPop}')">Clear</button>`:""}<button class="btn-pill pink sm" onclick="STATE.sfPop=null;renderSortFilter()">Done</button></div></div><div class="sf-pop-grid">${opts.map(o => `<button class="chip ${sel.includes(o)?"active":""}" onclick="toggleArr(STATE.${STATE.sfPop==='char'?'chars':STATE.sfPop+'s'},'${esc(o).replace(/'/g,"\\'")}');renderSortFilter();render()">${esc(o)}</button>`).join("")}</div></div>`; }
  }
  fb.innerHTML = row1 + row2 + popHtml;
}
function cmpStr(a, b) { return String(a || "").localeCompare(String(b || ""), undefined, { sensitivity: "base" }); }
function filterAndSortFics(list) {
  const q = STATE.search.trim().toLowerCase(), cleanT = s => String(s || "").replace(/^[^a-z0-9]+/i, ""), d = STATE.sortDir;
  const out = list.filter(({ item }) => {
    if (q && ![item.Title, item.Author, item.Fandom, item.Ship, item.Tags, item.Characters].join(" ").toLowerCase().includes(q)) return false;
    if (STATE.toggles.includes("upd") && String(item["Needs Update"] || "").toLowerCase() !== "yes") return false;
    if (STATE.toggles.includes("fav") && String(item.Favorite || "").toLowerCase() !== "yes") return false;
    if (STATE.toggles.includes("kobo") && String(item["On Kobo"] || "").toLowerCase() !== "yes") return false;
    if (STATE.fandoms.length && !STATE.fandoms.includes(String(item.Fandom || "").trim())) return false;
    if (STATE.ships.length && !STATE.ships.includes(String(item.Ship || "").trim())) return false;
    if (STATE.ratings.length && !STATE.ratings.includes(String(item.Rated || "").trim())) return false;
    if (STATE.chars.length) { const fc = String(item.Characters || "").split(",").map(s => s.trim()); if (!fc.some(c => STATE.chars.includes(c))) return false; }
    return true;
  });
  out.sort((a, b) => {
    if (STATE.sort === "title") return d * cmpStr(cleanT(a.item.Title), cleanT(b.item.Title));
    if (STATE.sort === "words") return d * ((Number(a.item.Words) || 0) - (Number(b.item.Words) || 0));
    if (STATE.sort === "upd") return d * cmpStr(a.item["Date Updated"], b.item["Date Updated"]);
    if (STATE.sort === "pub") return d * cmpStr(a.item["Date Published"], b.item["Date Published"]);
    return d * cmpStr(a.item.Author, b.item.Author);
  });
  return out;
}
function filterAndSortBooks(list) {
  const q = STATE.search.trim().toLowerCase(), cleanT = s => String(s || "").replace(/^[^a-z0-9]+/i, ""), d = STATE.sortDir;
  const out = list.filter(({ item }) => (!q || [item.Title, item.Author, item.Genre, item["Year Published"]].join(" ").toLowerCase().includes(q)) && (!STATE.genres.length || STATE.genres.includes(String(item.Genre || "").trim())) && (!STATE.toggles.includes("fav") || String(item.Favorite || "").toLowerCase() === "yes"));
  out.sort((a, b) => {
    if (STATE.sort === "title") return d * cmpStr(cleanT(a.item.Title), cleanT(b.item.Title));
    if (STATE.sort === "pages") return d * ((Number(a.item["Number of Pages"]) || 0) - (Number(b.item["Number of Pages"]) || 0));
    if (STATE.sort === "read") return d * cmpStr(a.item["Date Read"] || a.item["Date Started"], b.item["Date Read"] || b.item["Date Started"]);
    if (STATE.sort === "pub") return d * cmpStr(a.item["Year Published"], b.item["Year Published"]);
    return d * cmpStr(a.item.Author, b.item.Author);
  });
  return out;
}
function render() {
  clearHold();
  document.querySelectorAll(".tabbar .tab-item[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===STATE.tab)); const mv = document.getElementById("mainView"), vb = document.getElementById("viewBtn"), vMap = { reading: "Reading", tbr: "Unread", wip: "Work in Progress", rtd: "Finished", books: "Books", onhold: "Holds", stats: "Stats", down: "Links" }; if (vb) vb.innerHTML = (vMap[STATE.tab] || "Reading") + " &#9662;";
  const allF = STATE.data.fics.map((item, idx) => ({ item, idx })), allB = STATE.data.books.map((item, idx) => ({ item, idx })), q = STATE.search.trim().toLowerCase();
  if (STATE.toggles.includes("alltabs")) { const mf = filterAndSortFics(allF.filter(({item})=>!STATE.toggles.includes("wip")||String(item["Reading Status"]||"").trim().toLowerCase()==="wip")), mb = (STATE.toggles.includes("wip")||STATE.toggles.includes("upd")||STATE.toggles.includes("kobo")||STATE.fandoms.length||STATE.ships.length||STATE.chars.length||STATE.ratings.length) ? [] : filterAndSortBooks(allB); mv.innerHTML = (mf.length ? `<div class="sec-head">ALL FICS (${mf.length})</div>` + mf.map(({item,idx})=>String(item["Reading Status"]||"").trim().toLowerCase()==="reading"?renderActiveCard(item,idx,false,false):renderCompactCard(item,idx,false,STATE.tab)).join("") : "") + (mb.length ? `<div class="sec-head">ALL BOOKS (${mb.length})</div>` + mb.map(({item,idx})=>renderCompactCard(item,idx,true,STATE.bookSub)).join("") : "") || `<div class="sec-head">No matching items.</div>`; return; } if (STATE.tab === "reading") {
    const rf = filterAndSortFics(allF.filter(({ item }) => { const s = String(item["Reading Status"] || "").trim().toLowerCase(); return q ? (s !== "rtd" && s !== "read") : s === "reading"; }));
    const rb = filterAndSortBooks(allB.filter(({ item }) => { const sh = String(item["Exclusive Shelf"] || "").trim().toLowerCase(); return q ? (sh === "currently-reading" || sh === "on-hold") : sh === "currently-reading"; }));
    mv.innerHTML = (rf.length ? `<div class="sec-head">FICS (${rf.length})</div>` + rf.map(({ item, idx }) => renderActiveCard(item, idx, false, String(item["Reading Status"] || "").trim().toLowerCase() === "on hold")).join("") : "") + (rb.length ? `<div class="sec-head">BOOKS (${rb.length})</div>` + rb.map(({ item, idx }) => renderActiveCard(item, idx, true, String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "on-hold")).join("") : "") || `<div class="sec-head">Nothing currently reading</div>`;
  } else if (STATE.tab === "tbr" || STATE.tab === "rtd") { document.querySelectorAll(".tabbar .tab-item[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===STATE.tab));
    const mapSt = { tbr: "Unread", rtd: "Finished" }, baseL = filterAndSortFics(allF.filter(({ item }) => { const s = String(item["Reading Status"] || "").trim().toLowerCase(); if (STATE.toggles.includes("wip")) return s === "wip"; return STATE.tab === "rtd" ? (s === "wip" || s === "rtd" || s === "read") : s === STATE.tab; })), list = STATE.tab === "rtd" ? [...baseL.filter(x=>String(x.item["Reading Status"]||"").trim().toLowerCase()==="wip"), ...baseL.filter(x=>String(x.item["Reading Status"]||"").trim().toLowerCase()!=="wip")] : baseL;
    mv.innerHTML = `<div class="sec-head">${mapSt[STATE.tab]} (${list.length})</div>` + (list.length ? list.map(({ item, idx }) => renderCompactCard(item, idx, false, STATE.tab)).join("") : `<div class="sec-head">No fics here.</div>`);
  } else if (STATE.tab === "books") {
    const bySub = { reading: allB.filter(({ item }) => ["currently-reading", "on-hold"].includes(String(item["Exclusive Shelf"] || "").trim().toLowerCase())), tbr: allB.filter(({ item }) => String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "to-read"), rtd: allB.filter(({ item }) => String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "read") };
    const subTabs = `<div class="sub-tabs"><button class="chip ${STATE.bookSub==="reading"?"active":""}" onclick="STATE.bookSub='reading';render()">Reading/Holds (${bySub.reading.length})</button><button class="chip ${STATE.bookSub==="tbr"?"active":""}" onclick="STATE.bookSub='tbr';render()">TBR (${bySub.tbr.length})</button><button class="chip ${STATE.bookSub==="rtd"?"active":""}" onclick="STATE.bookSub='rtd';render()">RTD (${bySub.rtd.length})</button></div>`;
    const list = filterAndSortBooks(bySub[STATE.bookSub] || []);
    mv.innerHTML = subTabs + (list.length ? list.map(({ item, idx }) => renderCompactCard(item, idx, true, STATE.bookSub)).join("") : `<div class="sec-head">No books here.</div>`);
  } else if (STATE.tab === "onhold") {
    const hf = allF.filter(({ item }) => String(item["Reading Status"] || "").trim().toLowerCase() === "on hold"), hb = allB.filter(({ item }) => String(item["Exclusive Shelf"] || "").trim().toLowerCase() === "on-hold");
    mv.innerHTML = `<div class="sec-head">ON HOLD FICS (${hf.length})</div>` + hf.map(({ item, idx }) => renderActiveCard(item, idx, false, true)).join("") + `<div class="sec-head">ON HOLD BOOKS (${hb.length})</div>` + hb.map(({ item, idx }) => renderActiveCard(item, idx, true, true)).join("");
  } else if (STATE.tab === "stats") {
    const fics = STATE.data.fics, books = STATE.data.books, rtdF = fics.filter(f => ["rtd", "read"].includes(String(f["Reading Status"] || "").trim().toLowerCase())), rtdB = books.filter(b => String(b["Exclusive Shelf"] || "").trim().toLowerCase() === "read");
    const totW = rtdF.reduce((s, f) => s + (Number(f.Words) || 0), 0), totP = rtdB.reduce((s, b) => s + (Number(b["Number of Pages"]) || 0), 0);
    mv.innerHTML = `<div class="sec-head">STATS OVERVIEW</div><div class="card"><div class="card-body"><div><strong>Fics Read:</strong> ${rtdF.length} / ${fics.length} (${totW.toLocaleString()} words)</div><div><strong>Books Read:</strong> ${rtdB.length} / ${books.length} (${totP.toLocaleString()} pages)</div><div><strong>Logs / Quotes / Notes:</strong> ${STATE.data.logs.length} / ${STATE.data.quotes.length} / ${STATE.data.notes.length}</div></div></div>`;
  } else if (STATE.tab === "down") {
    mv.innerHTML = `<div class="sec-head">LINKS (${STATE.data.down.length})</div><div class="subbar" style="position:static;border-radius:12px"><input id="downUrl" type="url" placeholder="Paste AO3 or book URL..."><button class="btn-pill pink sm" onclick="addDownLink()">+ Add</button></div>` + (STATE.data.down.length ? STATE.data.down.map(d => `<div class="card" style="padding:7px 9px;cursor:pointer" onclick="openDownEdit('${esc(d["Down ID"])}')"><div class="card-title">${esc(d.URL)}</div><div class="card-sub">Added: ${esc(fmtDate(d["Added At"]))}</div></div>`).join("") : `<div class="sec-head">No links queued.</div>`);
  }
  bindGestures(mv);
}
function initUI() {
  window.resetUI = () => {
    STATE.search = ""; STATE.toggles = []; STATE.fandoms = []; STATE.ships = [];
    STATE.chars = []; STATE.ratings = []; STATE.genres = []; STATE.sfPop = null;
    STATE.expanded = {}; STATE.quickPop = null;
    document.getElementById("sfDrawer")?.classList.add("hidden");
    document.getElementById("navDrawer")?.classList.add("hidden");
    document.getElementById("sfToggle")?.classList.remove("tool-open");
    document.getElementById("menuBtn")?.classList.remove("tool-open");
  };
  window.onNavTab = t => {
    if (STATE.tab === t && !STATE.toggles.includes("alltabs")) { syncNow(true); return; }
    resetUI(); STATE.tab = t; render();
  };
  document.getElementById("sfToggle").onclick = e => {
    e.stopPropagation();
    document.getElementById("navDrawer")?.classList.add("hidden");
    document.getElementById("menuBtn")?.classList.remove("tool-open");
    const fb = document.getElementById("sfDrawer"), closed = fb.classList.toggle("hidden");
    document.getElementById("sfToggle").classList.toggle("tool-open", !closed);
    if (!closed) { renderSortFilter(); document.getElementById("searchInput")?.focus(); }
  };
  document.getElementById("menuBtn").onclick = e => {
    e.stopPropagation();
    document.getElementById("sfDrawer")?.classList.add("hidden");
    document.getElementById("sfToggle")?.classList.remove("tool-open");
    const dr = document.getElementById("navDrawer"), closed = dr.classList.toggle("hidden");
    document.getElementById("menuBtn").classList.toggle("tool-open", !closed);
    dr.innerHTML = `<button onclick="document.getElementById('navDrawer').classList.add('hidden');syncNow(true)">Sync Now</button><button onclick="onNavTab('books')">Books</button><button onclick="onNavTab('down')">Links</button><button onclick="onNavTab('onhold')">Holds</button><button onclick="onNavTab('stats')">Stats</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');toggleUser()">User (${esc(STATE.user)})</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');openSetupModal()">Setup</button>`;
  };
  document.getElementById("modalBackdrop").onclick = e => { if (e.target.id === "modalBackdrop") closeModal(); };
  document.body.onclick = e => {
    if (!e.target.closest("#navDrawer") && !e.target.closest("#menuBtn")) {
      document.getElementById("navDrawer")?.classList.add("hidden");
      document.getElementById("menuBtn")?.classList.remove("tool-open");
    }
    if (!e.target.closest("#sfDrawer") && !e.target.closest("#sfToggle")) {
      STATE.sfPop = null;
      document.getElementById("sfDrawer")?.classList.add("hidden");
      document.getElementById("sfToggle")?.classList.remove("tool-open");
    }
    if (STATE.quickPop && !e.target.closest(".quick-pop") && !e.target.closest(".plus-pill")) {
      STATE.quickPop = null; render(); if (STATE.detail) renderDetail();
    }
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js?v=33").catch(() => {});
  render(); syncNow(false);
}
initUI();

