const API_URL = "https://script.google.com/macros/s/AKfycbw7n1e9DtQuqQrmGoWGF8zr3WgNAtmgL6TwJpHLUhOoA1iEsmhWIRNf43tkrL74rPnK/exec";
const API_KEY = "28100cb35c5d457691ca4f549b240d27";
const BANNERS = [
  { k: "doctor who", src: "./banners/doctor_who.jpg", pos: "center 48%", cls: "fan-dw" },
  { k: "wynonna earp", src: "./banners/wynonna_earp.jpg", pos: "center 4%", cls: "fan-we" },
  { k: "stranger things", src: "./banners/stranger_things.jpg", pos: "center 100%", cls: "fan-st" },
  { k: "sense8", src: "./banners/sense8.jpg", pos: "center 36%", cls: "fan-s8" },
  { k: "skins", src: "./banners/skins.jpg", pos: "center 22%", cls: "fan-sk" },
  { k: "black mirror", src: "./banners/black_mirror.jpg", pos: "62% 52%", cls: "fan-bm" },
  { k: "dimension 20", src: "./banners/dimension_20.jpg", pos: "center 45%", cls: "" }
];
const BOOK_BANNER = { src: "./banners/books.jpg", pos: "center 82%", cls: "fan-bk" };
let STATE = {
  user: localStorage.getItem("rt_user") || "taylor",
  tab: "reading",
  search: "",
  sort: "upd_desc",
  filterFandom: "",
  filterRating: "",
  dateModes: {},
  expanded: {},
  detail: null,
  dMenu: false,
  accOpen: {},
  data: JSON.parse(localStorage.getItem("rt_data_v15") || '{"fics":[],"books":[],"logs":[],"quotes":[],"notes":[],"down":[]}'),
  chapters: {},
  queue: JSON.parse(localStorage.getItem("rt_queue_v15") || "[]")
};

function normId(v) { return String(v || "").trim().replace(/^0+/, ""); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function fmtNum(n) { const v = Number(n) || 0; return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(v); }
function fmtWords(n) { const v = Number(n) || 0; return v >= 1000 ? fmtNum(v) : v + "w"; }
function fmtDate(d) {
  if (!d) return "";
  const s = String(d).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[2]}-${m[3]}-${m[1].slice(2)}` : s;
}
function getBanner(fandom, isBook) {
  if (isBook) return BOOK_BANNER;
  const f = String(fandom || "").toLowerCase();
  return BANNERS.find(b => f.includes(b.k)) || BANNERS[0];
}
function formatStatsPill(fic, isWipTab) {
  const st = String(fic["Short Status"] || "");
  const ok = st.includes("✅") || String(fic["Complete?"] || "").toLowerCase() === "yes";
  const zzz = st.includes("😴");
  const emoji = isWipTab ? "😴" : (ok ? "✅" : zzz ? "😴" : "");
  const ch = fic.Chapters ? fic.Chapters + "ch" : "";
  const wd = fic.Words ? fmtWords(fic.Words) : "";
  const pg = fic.Pages ? fic.Pages + "p" : "";
  const body = [ch, wd, pg].filter(Boolean).join(" • ");
  return body ? `<span class="pill purple">${emoji ? emoji + " " : ""}${esc(body)}</span>` : "";
}
function renderDatePill(item, key, isBook) {
  const mode = STATE.dateModes[key] || (isBook ? "read" : "pub");
  const raw = isBook
    ? (mode === "add" ? item["Date Added"] : (item["Date Read"] || item["Date Started"] || item["Year Published"]))
    : (mode === "upd" ? (item["Date Updated"] || item["Date Published"]) : (item["Date Published"] || item["Date Updated"]));
  const val = fmtDate(raw);
  const cls = (!isBook && mode === "upd") ? "pill purple tap" : "pill tap";
  return val ? `<span class="${cls}" onclick="toggleDate(event,'${esc(key)}',${isBook})">${esc(val)}</span>` : "";
}
function toggleDate(e, key, isBook) {
  e.stopPropagation();
  const cur = STATE.dateModes[key] || (isBook ? "read" : "pub");
  STATE.dateModes[key] = isBook ? (cur === "read" ? "add" : "read") : (cur === "pub" ? "upd" : "pub");
  render();
}
function fmtMd(t) {
  return esc(t || "")
    .replace(/\s*Anthology containing:\s*/gi, "<br><br><strong>Anthology containing:</strong><br>")
    .replace(/(^|:\s*|\r?\n)\s*\*\*(.+?)\*\*/g, "$1<br><br><strong>$2</strong><br>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\r?\n/g, "<br>");
}
function saveLocal() {
  localStorage.setItem("rt_data_v15", JSON.stringify(STATE.data));
  localStorage.setItem("rt_queue_v15", JSON.stringify(STATE.queue));
}
function queueAction(act) {
  STATE.queue.push(act);
  saveLocal();
  flushQueue();
}
async function flushQueue() {
  if (!STATE.queue.length) return;
  const pill = document.getElementById("syncPill");
  if (pill) pill.textContent = "Syncing...";
  while (STATE.queue.length) {
    const item = STATE.queue[0];
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ key: API_KEY, user: STATE.user, ...item })
      });
      const j = await res.json();
      if (!j.ok) break;
      STATE.queue.shift();
      saveLocal();
    } catch { break; }
  }
  if (pill) pill.textContent = STATE.queue.length ? `Queued (${STATE.queue.length})` : "Synced";
}
async function syncNow(manual) {
  const pill = document.getElementById("syncPill");
  if (pill) pill.textContent = "Syncing...";
  await flushQueue();
  try {
    const [r1, r2] = await Promise.all([
      fetch(`${API_URL}?key=${API_KEY}&user=${STATE.user}`),
      fetch("./chapters.json?v=15").catch(() => null)
    ]);
    const j1 = await r1.json();
    if (j1.ok && j1.data) STATE.data = j1.data;
    if (r2 && r2.ok) {
      const j2 = await r2.json();
      const map = {};
      (j2.chapters || []).forEach(c => { const k = normId(c[0]); (map[k] = map[k] || []).push(c); });
      STATE.chapters = map;
    }
    saveLocal();
    if (pill) pill.textContent = "Synced";
    render();
  } catch {
    if (pill) pill.textContent = manual ? "Offline" : "Cached";
  }
}
function toggleFav(idx, isBook) {
  const list = isBook ? STATE.data.books : STATE.data.fics;
  const item = list[idx];
  if (!item) return;
  const cur = String(item.Favorite || "").toLowerCase() === "yes";
  item.Favorite = cur ? "No" : "Yes";
  saveLocal();
  queueAction({
    action: "upsert",
    tab: isBook ? "Books" : "Fics",
    keyCol: isBook ? "Book Id" : "Identifiers",
    row: { [isBook ? "Book Id" : "Identifiers"]: isBook ? item["Book Id"] : item.Identifiers, Favorite: item.Favorite }
  });
  render();
  if (STATE.detail) renderDetail();
}
function setStatus(idx, isBook, newSt) {
  const list = isBook ? STATE.data.books : STATE.data.fics;
  const item = list[idx];
  if (!item) return;
  if (isBook) item["Exclusive Shelf"] = newSt;
  else item["Reading Status"] = newSt;
  saveLocal();
  queueAction({
    action: "upsert",
    tab: isBook ? "Books" : "Fics",
    keyCol: isBook ? "Book Id" : "Identifiers",
    row: { [isBook ? "Book Id" : "Identifiers"]: isBook ? item["Book Id"] : item.Identifiers, [isBook ? "Exclusive Shelf" : "Reading Status"]: newSt }
  });
  render();
}
function gPill(lbl, val) {
  const v = String(val || "").trim().toLowerCase();
  const c = v === "yes" || v === "y" || v === "green" ? "g-green" : v === "no" || v === "n" || v === "red" ? "g-red" : "g-yellow";
  return `<span class="pill ${c}">${esc(lbl)}</span>`;
}
function renderReadingCard(item, idx, isBook) {
  const b = getBanner(item.Fandom, isBook);
  const fav = String(item.Favorite || "").toLowerCase() === "yes";
  const key = (isBook ? "b_" : "f_") + idx;
  const stats = isBook
    ? (item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "")
    : formatStatsPill(item, false);
  const sub = isBook ? esc(item.Author) : `${esc(item.Author)} • ${esc(item.Fandom)}`;
  const meta2 = isBook
    ? `${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}`
    : `${item.Rating ? `<span class="pill">${esc(item.Rating)}</span>` : ""}${item.Relationship ? `<span class="pill">${esc(item.Relationship)}</span>` : ""}${gPill("W", item.W)}${gPill("C", item.C)}`;
  return `<div class="card"><div class="banner-wrap"><img src="${b.src}" style="object-position:${b.pos}" /><div class="banner-actions"><button class="round-btn" onclick="openQuickLog(${idx},${isBook})">+</button><button class="round-btn ${fav ? "fav-on" : ""}" onclick="toggleFav(${idx},${isBook})">♥</button></div></div><div class="title-box" onclick="openDetail(${idx},${isBook})"><div class="card-title">${esc(item.Title)}</div><div class="card-sub">${sub}</div></div><div class="card-body"><div class="pill-row">${renderDatePill(item, key, isBook)}${stats}<button class="btn-pill pink sm" style="margin-left:auto" onclick="openFinish(${idx},${isBook})">Finish</button></div><div class="pill-row">${meta2}</div></div></div>`;
}
function renderCompactCard(item, idx, isBook) {
  const b = getBanner(item.Fandom, isBook);
  const fav = String(item.Favorite || "").toLowerCase() === "yes";
  const key = (isBook ? "b_" : "f_") + idx;
  const isWip = !isBook && STATE.tab === "wip";
  const isRtd = !isBook && STATE.tab === "rtd";
  const actLbl = isBook ? (String(item["Exclusive Shelf"] || "").toLowerCase() === "read" ? "+ Reread" : "+ Start") : (isRtd ? "+ Reread" : "+ Start");
  const nextSt = isBook ? "currently-reading" : "Reading";
  const stats = isBook
    ? (item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "")
    : formatStatsPill(item, isWip);
  const row3 = isBook
    ? `${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}${item["Year Published"] ? `<span class="pill">${esc(item["Year Published"])}</span>` : ""}`
    : `${item.Rating ? `<span class="pill">${esc(item.Rating)}</span>` : ""}${item.Relationship ? `<span class="pill">${esc(item.Relationship)}</span>` : ""}${gPill("W", item.W)}${gPill("C", item.C)}`;
  const exp = !!STATE.expanded[key];
  const sumTxt = isBook ? (item.Notes || "No notes.") : fmtMd(item.Summary || "No summary.");
  return `<div class="card compact-card ${b.cls}"><div class="cmp-band"><div class="c-title" onclick="openDetail(${idx},${isBook})">${fav ? "♥ " : ""}${esc(item.Title)}</div><button class="btn-pill pink sm" onclick="setStatus(${idx},${isBook},'${nextSt}')">${actLbl}</button></div><div class="cmp-inner"><div class="pill-row"><span class="pill author-pill">${esc(item.Author)}</span>${renderDatePill(item, key, isBook)}${stats}</div><div class="pill-row">${row3}<button class="exp-btn" onclick="STATE.expanded['${key}']=!STATE.expanded['${key}'];render()">${exp ? "▲" : "▼"}</button></div>${exp ? `<div class="exp-box">${sumTxt}</div>` : ""}</div></div>`;
}
function filterAndSort(list, isBook) {
  const q = STATE.search.toLowerCase().trim();
  let out = list.map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if (!isBook) {
      const st = String(item["Reading Status"] || "").trim().toLowerCase();
      if (STATE.tab === "reading" && st !== "reading") return false;
      if (STATE.tab === "tbr" && st !== "tbr") return false;
      if (STATE.tab === "wip" && st !== "wip") return false;
      if (STATE.tab === "rtd" && st !== "rtd" && st !== "read") return false;
      if (STATE.filterFandom && !String(item.Fandom || "").toLowerCase().includes(STATE.filterFandom.toLowerCase())) return false;
      if (STATE.filterRating && String(item.Rating || "") !== STATE.filterRating) return false;
    }
    if (!q) return true;
    return [item.Title, item.Author, item.Fandom, item.Relationship, item.Tags, item.Genre].some(v => String(v || "").toLowerCase().includes(q));
  });
  const cleanT = s => String(s || "").replace(/^[^a-z0-9]+/i, "");
  if (STATE.sort === "upd_desc") out.sort((a, b) => String(b.item["Date Updated"] || b.item["Date Read"] || "").localeCompare(String(a.item["Date Updated"] || a.item["Date Read"] || "")));
  if (STATE.sort === "pub_desc") out.sort((a, b) => String(b.item["Date Published"] || b.item["Date Added"] || "").localeCompare(String(a.item["Date Published"] || a.item["Date Added"] || "")));
  if (STATE.sort === "w_desc") out.sort((a, b) => (Number(b.item.Words || b.item["Number of Pages"]) || 0) - (Number(a.item.Words || a.item["Number of Pages"]) || 0));
  if (STATE.sort === "w_asc") out.sort((a, b) => (Number(a.item.Words || a.item["Number of Pages"]) || 0) - (Number(b.item.Words || b.item["Number of Pages"]) || 0));
  if (STATE.sort === "title") out.sort((a, b) => cleanT(a.item.Title).localeCompare(cleanT(b.item.Title)));
  if (STATE.sort === "author") out.sort((a, b) => String(a.item.Author || "").localeCompare(String(b.item.Author || "")));
  return out;
}
function render() {
  const mv = document.getElementById("mainView");
  if (STATE.tab === "reading") {
    const fics = filterAndSort(STATE.data.fics, false);
    const books = STATE.data.books.map((item, idx) => ({ item, idx })).filter(({ item }) => String(item["Exclusive Shelf"] || "").toLowerCase() === "currently-reading");
    mv.innerHTML = (fics.length ? `<div class="sec-head">Fanfiction (${fics.length})</div>` + fics.map(x => renderReadingCard(x.item, x.idx, false)).join("") : "")
      + (books.length ? `<div class="sec-head">Books (${books.length})</div>` + books.map(x => renderReadingCard(x.item, x.idx, true)).join("") : "")
      || `<div class="sec-head">Nothing currently reading</div>`;
  } else if (STATE.tab === "books") {
    const books = filterAndSort(STATE.data.books, true);
    mv.innerHTML = books.map(x => renderCompactCard(x.item, x.idx, true)).join("");
  } else {
    const fics = filterAndSort(STATE.data.fics, false);
    mv.innerHTML = fics.map(x => renderCompactCard(x.item, x.idx, false)).join("");
  }
}
function openDetail(idx, isBook) {
  STATE.detail = { idx, isBook, tab: 0 };
  STATE.dMenu = false;
  STATE.accOpen = {};
  document.getElementById("modalBackdrop").classList.remove("hidden");
  renderDetail();
}
function closeModal() {
  STATE.detail = null;
  STATE.dMenu = false;
  document.getElementById("modalBackdrop").classList.add("hidden");
}
function renderDetail() {
  if (!STATE.detail) return;
  const { idx, isBook, tab } = STATE.detail;
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  if (!item) return closeModal();
  const b = getBanner(item.Fandom, isBook);
  const fav = String(item.Favorite || "").toLowerCase() === "yes";
  const idVal = isBook ? String(item["Book Id"]) : normId(item.Identifiers);
  const chs = isBook ? [] : (STATE.chapters[idVal] || []);
  const qts = STATE.data.quotes.filter(q => (isBook ? String(q["Book ID"]) === idVal : normId(q["Fic ID"]) === idVal));
  const nts = STATE.data.notes.filter(n => (isBook ? String(n["Book ID"]) === idVal : normId(n["Fic ID"]) === idVal));
  const lgs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"]) === idVal : normId(l["Fic ID"]) === idVal) && (!isBook || l["Date Started"] || l["Date Finished"] || l["Local Date"]));
  const tList = isBook
    ? [`Summary`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${lgs.length}`]
    : [`Summary`, `Chapters ${chs.length || item.Chapters || 0}`, `Quotes ${qts.length}`, `Notes ${nts.length}`, `Logs ${lgs.length}`];
  const stats = isBook
    ? (item["Number of Pages"] ? `<span class="pill purple">${esc(item["Number of Pages"])}p</span>` : "")
    : formatStatsPill(item, false);
  const metaRow = isBook
    ? `${renderDatePill(item, "d_b_" + idx, true)}${stats}${item.Genre ? `<span class="pill">${esc(item.Genre)}</span>` : ""}${item["Year Published"] ? `<span class="pill">${esc(item["Year Published"])}</span>` : ""}`
    : `${renderDatePill(item, "d_f_" + idx, false)}${stats}${item.Rating ? `<span class="pill">${esc(item.Rating)}</span>` : ""}${item.Relationship ? `<span class="pill">${esc(item.Relationship)}</span>` : ""}`;
  const menuHtml = STATE.dMenu ? `<div class="d-menu"><button onclick="toggleFav(${idx},${isBook});STATE.dMenu=false;renderDetail()">${fav ? "♥ Favorited" : "♡ Favorite"}</button>${!isBook && item.URL ? `<button onclick="window.open('${esc(item.URL)}','_blank')">🌐 Open on AO3</button>` : ""}${!isBook ? `<button onclick="sendToChar(${idx})">↗ Send to Char</button>` : ""}</div>` : "";
  const logicalTab = isBook && tab > 0 ? tab + 1 : tab;
  let paneHtml = "";
  if (logicalTab === 0) {
    const accBtn = (k, lbl, raw) => {
      const arr = String(raw || "").split(",").map(s => s.trim()).filter(Boolean);
      return arr.length ? `<button class="acc-btn" onclick="STATE.accOpen['${k}']=!STATE.accOpen['${k}'];renderDetail()">${lbl} (${arr.length})</button>` : "";
    };
    const accBody = ["tags", "chars", "rels"].filter(k => STATE.accOpen[k]).map(k => {
      const src = k === "tags" ? item.Tags : k === "chars" ? item.Characters : item.Relationships;
      return `<div class="acc-list">${String(src || "").split(",").map(s => s.trim()).filter(Boolean).map(v => `<span class="pill">${esc(v)}</span>`).join("")}</div>`;
    }).join("");
    paneHtml = `${isBook ? esc(item.Notes || "No notes.") : fmtMd(item.Summary || "No summary.")}${!isBook ? `<div class="pill-row" style="margin-top:6px">${accBtn("tags", "Tags", item.Tags)}${accBtn("chars", "Characters", item.Characters)}${accBtn("rels", "Relationships", item.Relationships)}</div>${accBody}` : ""}`;
  } else if (logicalTab === 1) {
    paneHtml = chs.length
      ? chs.map(c => `<div class="log-item"><span><b>Ch ${esc(c[1])}:</b> ${esc(c[2])}</span><span style="color:var(--muted);font-size:10.5px">${fmtWords(c[6])} • ${fmtDate(c[5])}</span></div>`).join("")
      : `<i>No individual chapter list cached.</i>`;
  } else if (logicalTab === 2) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openAddEntry('quote',${idx},${isBook})">+ Add Quote</button></div>`
      + (qts.length ? qts.map(q => `<div class="log-item"><span>“${esc(q.Quote)}”</span></div>`).join("") : `<i>No quotes saved yet.</i>`);
  } else if (logicalTab === 3) {
    paneHtml = `<div style="margin-bottom:5px"><button class="btn-pill pink sm" onclick="openAddEntry('note',${idx},${isBook})">+ Add Note</button></div>`
      + (nts.length ? nts.map(n => `<div class="log-item"><span>${esc(n.Note)}</span></div>`).join("") : `<i>No notes saved yet.</i>`);
  } else {
    const wcRow = !isBook ? `<div class="pill-row">${gPill("W", item.W)}${gPill("C", item.C)}</div>` : "";
    paneHtml = `<div class="pill-row" style="justify-content:space-between;margin-bottom:5px"><button class="btn-pill pink sm" onclick="openAddEntry('log',${idx},${isBook})">+ Add Log</button>${wcRow}</div>`
      + (lgs.length ? lgs.map(l => {
        const ds = fmtDate(l["Date Started"]), df = fmtDate(l["Date Finished"]);
        const dt = ds && df && ds !== df ? `${ds} → ${df}` : (df ? (ds ? df : `Finished ${df}`) : (ds ? `Started ${ds}` : "Undated"));
        const det = [l["Chapters Read"] ? l["Chapters Read"] + "ch" : "", l["Words Logged"] ? fmtWords(l["Words Logged"]) : "", l["Pages Logged"] ? l["Pages Logged"] + "p" : ""].filter(Boolean).join(" • ");
        return `<div class="log-item"><span><b>${esc(dt)}</b>${det ? " • " + esc(det) : ""}</span>${l["Log ID"] ? `<button class="del-x" onclick="delLog('${esc(l["Log ID"])}')">×</button>` : ""}</div>`;
      }).join("") : `<i>No reading logs yet.</i>`);
  }
  document.getElementById("modalCard").innerHTML = `<div class="d-banner"><img src="${b.src}" style="object-position:${b.pos}" /><div class="d-acts"><div class="d-ibtn" onclick="STATE.dMenu=!STATE.dMenu;renderDetail()">⋯</div><div class="d-ibtn" onclick="closeModal()">✕</div></div>${menuHtml}</div><div class="d-title-box"><div class="card-title">${esc(item.Title)}</div><div class="card-sub">${isBook ? esc(item.Author) : `${esc(item.Author)} • ${esc(item.Fandom)}`}</div></div><div class="d-body"><div class="pill-row">${metaRow}</div><div class="d-tabs">${tList.map((t, i) => `<button class="d-tab ${i === tab ? "active" : ""}" onclick="STATE.detail.tab=${i};renderDetail()">${t}</button>`).join("")}</div><div class="d-pane">${paneHtml}</div></div>`;
}
function delLog(logId) {
  if (!confirm("Delete this log entry?")) return;
  STATE.data.logs = STATE.data.logs.filter(l => String(l["Log ID"]) !== String(logId));
  saveLocal();
  queueAction({ action: "delete", tab: "Reading_Log", keyCol: "Log ID", keyVal: logId });
  renderDetail();
}
function sendToChar(idx) {
  const f = STATE.data.fics[idx];
  if (!f) return;
  queueAction({ action: "sendToChar", fic: f });
  STATE.dMenu = false;
  renderDetail();
}
function openQuickLog(idx, isBook) { openDetail(idx, isBook); STATE.detail.tab = isBook ? 3 : 4; renderDetail(); }
function openFinish(idx, isBook) { setStatus(idx, isBook, isBook ? "read" : "RTD"); }
function openAddEntry(kind, idx, isBook) {
  const item = (isBook ? STATE.data.books : STATE.data.fics)[idx];
  const idCol = isBook ? "Book ID" : "Fic ID";
  const idVal = isBook ? item["Book Id"] : item.Identifiers;
  const today = new Date().toISOString().slice(0, 10);
  const mc = document.getElementById("modalCard");
  if (kind === "quote") {
    mc.innerHTML = `<div class="form-box"><h3>Add Quote</h3><label>Quote<textarea id="fQ" rows="3"></textarea></label><div class="row-btns"><button class="btn-pill" onclick="renderDetail()">Cancel</button><button class="btn-pill pink" onclick="saveEntry('quote','${idCol}','${esc(idVal)}')">Save</button></div></div>`;
  } else if (kind === "note") {
    mc.innerHTML = `<div class="form-box"><h3>Add Note</h3><label>Note<textarea id="fN" rows="3"></textarea></label><div class="row-btns"><button class="btn-pill" onclick="renderDetail()">Cancel</button><button class="btn-pill pink" onclick="saveEntry('note','${idCol}','${esc(idVal)}')">Save</button></div></div>`;
  } else {
    mc.innerHTML = `<div class="form-box"><h3>Add Reading Log</h3><label>Date Started<input id="fDs" type="date" value="${today}" /></label><label>Date Finished<input id="fDf" type="date" value="${today}" /></label><label>${isBook ? "Pages Logged" : "Chapters Read"}<input id="fAmt" type="text" /></label><div class="row-btns"><button class="btn-pill" onclick="renderDetail()">Cancel</button><button class="btn-pill pink" onclick="saveEntry('log','${idCol}','${esc(idVal)}',${isBook})">Save</button></div></div>`;
  }
}
function saveEntry(kind, idCol, idVal, isBook) {
  const lid = kind + "_" + Date.now();
  if (kind === "quote") {
    const row = { "Quote ID": lid, [idCol]: idVal, Quote: document.getElementById("fQ").value.trim() };
    if (!row.Quote) return;
    STATE.data.quotes.push(row);
    queueAction({ action: "upsert", tab: "Quotes", keyCol: "Quote ID", row });
  } else if (kind === "note") {
    const row = { "Note ID": lid, [idCol]: idVal, Note: document.getElementById("fN").value.trim() };
    if (!row.Note) return;
    STATE.data.notes.push(row);
    queueAction({ action: "upsert", tab: "Notes", keyCol: "Note ID", row });
  } else {
    const amt = document.getElementById("fAmt").value.trim();
    const row = { "Log ID": lid, [idCol]: idVal, "Media Type": isBook ? "Book" : "Fic", "Date Started": document.getElementById("fDs").value, "Date Finished": document.getElementById("fDf").value, [isBook ? "Pages Logged" : "Chapters Read"]: amt };
    STATE.data.logs.push(row);
    queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row });
  }
  saveLocal();
  renderDetail();
}
function initUI() {
  document.querySelectorAll("#tabbar .tab").forEach(b => b.onclick = () => {
    document.querySelectorAll("#tabbar .tab").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    STATE.tab = b.dataset.tab;
    render();
  });
  document.getElementById("searchToggle").onclick = () => document.getElementById("searchBar").classList.toggle("hidden");
  document.getElementById("searchInput").oninput = e => { STATE.search = e.target.value; render(); };
  document.getElementById("searchClear").onclick = () => { STATE.search = ""; document.getElementById("searchInput").value = ""; render(); };
  document.getElementById("filterToggle").onclick = () => {
    const fb = document.getElementById("filterBar");
    fb.classList.toggle("hidden");
    const fans = [...new Set(STATE.data.fics.map(f => f.Fandom).filter(Boolean))].sort();
    fb.innerHTML = `<select onchange="STATE.sort=this.value;render()"><option value="upd_desc" ${STATE.sort==="upd_desc"?"selected":""}>Date Updated</option><option value="pub_desc" ${STATE.sort==="pub_desc"?"selected":""}>Date Published</option><option value="w_desc" ${STATE.sort==="w_desc"?"selected":""}>Words (Longest)</option><option value="w_asc" ${STATE.sort==="w_asc"?"selected":""}>Words (Shortest)</option><option value="title" ${STATE.sort==="title"?"selected":""}>Title (A–Z)</option><option value="author" ${STATE.sort==="author"?"selected":""}>Author (A–Z)</option></select><select onchange="STATE.filterFandom=this.value;render()"><option value="">All Fandoms</option>${fans.map(f => `<option value="${esc(f)}" ${STATE.filterFandom===f?"selected":""}>${esc(f)}</option>`).join("")}</select>`;
  };
  document.getElementById("menuBtn").onclick = () => {
    const dr = document.getElementById("navDrawer");
    dr.classList.toggle("hidden");
    dr.innerHTML = `<button onclick="STATE.user=STATE.user==='taylor'?'char':'taylor';localStorage.setItem('rt_user',STATE.user);document.getElementById('navDrawer').classList.add('hidden');syncNow(true)">Switch User (${STATE.user === "taylor" ? "Taylor → Char" : "Char → Taylor"})</button><button onclick="document.getElementById('navDrawer').classList.add('hidden');syncNow(true)">Force Sync Now</button>`;
  };
  document.getElementById("modalBackdrop").onclick = e => { if (e.target.id === "modalBackdrop") closeModal(); };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  render();
  syncNow(false);
}
initUI();
