const STATE = {
  tab: "reading",
  profile: localStorage.getItem("rt_profile") || "taylor",
  url: localStorage.getItem("rt_webapp_url") || "",
  data: { fics: [], books: [], logs: [], quotes: [], notes: [], down: [] },
  chapters: {},
  series: {},
  searchOpen: false,
  filterOpen: false,
  q: "",
  sort: "default",
  chip: "ALL",
  fandom: "",
  ship: "",
  dateMode: {},
  expanded: {},
  plusOpen: null,
  detailRef: null,
  detailTab: "summary",
  queue: JSON.parse(localStorage.getItem("rt_queue") || "[]")
};

const BANNERS = [
  { k: "doctor who", src: "./banners/doctor_who.jpg", pos: "center 40%" },
  { k: "wynonna earp", src: "./banners/wynonna_earp.jpg", pos: "center 45%" },
  { k: "stranger things", src: "./banners/stranger_things.jpg", pos: "center 40%" },
  { k: "sense8", src: "./banners/sense8.jpg", pos: "center 30%" },
  { k: "skins", src: "./banners/skins.jpg", pos: "center 35%" },
  { k: "black mirror", src: "./banners/black_mirror.jpg", pos: "center 45%" },
  { k: "dimension 20", src: "./banners/dimension_20.jpg", pos: "center 50%" }
];

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function fmtDate(d) {
  const s = String(d || "").trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : s;
}

function fmtMd(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
	.replace(/\*/g, "")
    .replace(/\n/g, "<br>");
}

function fmtNum(n) {
  const v = Number(n) || 0;
  return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(v);
}

function normId(id) {
  const s = String(id || "").trim();
  if (!s) return "";
  return s.startsWith("http") ? "url:" + s : s;
}

function getBanner(item, isBook) {
  if (isBook) return { src: "./banners/books.jpg", pos: "center 65%" };
  const fd = String(item.Fandom || "").toLowerCase();
  const hit = BANNERS.find(b => fd.includes(b.k));
  return hit || { src: "./banners/stranger_things.jpg", pos: "center 40%" };
}

function splitTags(raw) {
  const arr = String(raw || "").split(",").map(t => t.trim()).filter(Boolean);
  const g1 = [], g2 = [];
  arr.forEach(t => {
    const isConv = /^[a-z]/.test(t) || /[.!?]/.test(t);
    (isConv ? g2 : g1).push(t);
  });
  return { g1, g2, all: arr };
}
function getFicChapters(fic) {
  return STATE.chapters[normId(fic.Identifiers)] || [];
}

function getCurrentPassLogs(fic, isBook) {
  const id = isBook ? String(fic["Book Id"] || "") : normId(fic.Identifiers);
  const logs = STATE.data.logs.filter(l => {
    const lid = isBook ? String(l["Book ID"] || "") : normId(l["Fic ID"]);
    return lid === id;
  });
  let startIdx = 0;
  logs.forEach((l, i) => {
    if (String(l.Type || "").toLowerCase().includes("reread")) startIdx = i;
  });
  return logs.slice(startIdx);
}

function getProgressInfo(fic, isBook) {
  const logs = getCurrentPassLogs(fic, isBook);
  let maxCh = 0, loggedWords = 0;
  logs.forEach(l => {
    loggedWords += Number(l["Words Logged"]) || 0;
    const cr = String(l["Chapters Read"] || "");
    cr.split(/[-,\s]+/).forEach(tok => {
      const n = parseInt(tok, 10);
      if (!isNaN(n) && n > maxCh) maxCh = n;
    });
  });
  const rawCh = String(fic.Chapters || "").replace(/^'/, "");
  const totCh = rawCh.includes("/") ? rawCh.split("/")[1] : rawCh;
  const pill = maxCh > 0 ? `${maxCh}/${totCh || "?"}` : "";
  return { maxCh, loggedWords, pill };
}

function formatStatsPill(fic, hasProg) {
  const ss = String(fic["Short Status"] || "");
  const emoji = ss.startsWith("\u2705") ? "\u2705" : "";
  const rawCh = String(fic.Chapters || "").replace(/^'/, "");
  let chDisp = rawCh;
  if (rawCh.includes("/")) {
    const [a, b] = rawCh.split("/");
    chDisp = a === b ? a : rawCh;
  }
  const chPart = !hasProg && chDisp ? `${chDisp}ch` : "";
  const wPart = fic.Words ? `${fmtNum(fic.Words)}w` : "";
  const pPart = fic["Kobo Pages"] ? `${fic["Kobo Pages"]}p` : "";
  const parts = [chPart, wPart, pPart].filter(Boolean).join(" \u00B7 ");
  return emoji && parts ? `${emoji} ${parts}` : parts;
}

function datePillHtml(item, idx, isBook) {
  if (isBook) return "";
  const key = "b_" + idx;
  const mode = STATE.dateMode[key] || "upd";
  const raw = mode === "pub"
    ? (item["Date Published"] || item["Date Updated"] || "")
    : (item["Date Updated"] || item["Date Published"] || "");
  const val = fmtDate(raw);
  if (!val) return "";
  const lbl = mode === "pub" ? "Pub" : "Upd";
  return `<span class="pill tap" onclick="toggleDate('${key}')">${lbl}: ${esc(val)}</span>`;
}

function toggleDate(key) {
  STATE.dateMode[key] = STATE.dateMode[key] === "pub" ? "upd" : "pub";
  render();
}
function gradePillHtml(label, val, idx, field, isBook) {
  const v = String(val || "").trim();
  const cls = v === "Green" ? "g-green" : v === "Yellow" ? "g-yellow" : v === "Red" ? "g-red" : "";
  const tap = idx != null ? `tap" onclick="cycleGrade(${idx},'${field}',${isBook})` : "";
  return `<span class="pill ${cls} ${tap}">${label}: ${esc(v || "Set")}</span>`;
}

function cycleGrade(idx, field, isBook) {
  const list = isBook ? STATE.data.books : STATE.data.fics;
  const item = list[idx];
  const order = ["", "Green", "Yellow", "Red"];
  const next = order[(order.indexOf(String(item[field] || "")) + 1) % order.length];
  item[field] = next;
  saveLocal();
  if (isBook) {
    queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], [field]: next } });
  } else {
    queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, [field]: next } });
  }
  render();
  if (STATE.detailRef && STATE.detailRef.idx === idx && STATE.detailRef.isBook === isBook) {
    openDetail(idx, isBook, STATE.detailTab);
  }
}

function renderActiveCard(item, idx, isBook, onHoldView) {
  const ban = getBanner(item, isBook);
  const needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes";
  const prog = isBook ? { pill: "" } : getProgressInfo(item, false);
  const key = (isBook ? "bk_" : "fc_") + idx;
  const isOpen = !!STATE.expanded[key];
  const tags = isBook ? { all: [] } : splitTags(item.Tags);
  const chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
  const rels = isBook ? [] : String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const stats = isBook ? `${item["Number of Pages"] || 0}p` : formatStatsPill(item, !!prog.pill);
  const actBtn = onHoldView ? `<button class="btn-pill sm" onclick="resumeItem(${idx},${isBook})">Resume</button>` : "";
  return `<article class="card">
    ${needsUpd ? `<div class="update-ribbon"></div>` : ""}
    <div class="banner-actions">
      ${actBtn}
      <button class="btn-pill sm" onclick="togglePlus(event,'${key}')">+</button>
      <button class="btn-pill pink sm" onclick="openFinishModal(${idx},${isBook})">Finish</button>
      ${STATE.plusOpen === key ? renderPlusMenu(idx, isBook) : ""}
    </div>
    <div class="banner-wrap"><img src="${ban.src}" style="object-position:${ban.pos}" alt=""></div>
    <div class="title-box" onclick="openDetail(${idx},${isBook})">
      <div class="card-title">${String(item.Favorite || "").toLowerCase() === "yes" ? "\u2665 " : ""}${esc(item.Title)}</div>
      <div class="card-sub">${esc(item.Author)}${item.Fandom ? " \u2022 " + esc(item.Fandom) : ""}</div>
    </div>
    <div class="card-body">
      <div class="pill-row">
        ${datePillHtml(item, idx, isBook)}
        ${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}
        ${stats ? `<span class="pill purple">${esc(stats)}</span>` : ""}
      </div>
      <div class="pill-row nowrap">
        ${!isBook && item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}
        ${!isBook && item.Ship ? `<span class="pill ship-pill">${esc(item.Ship)}</span>` : ""}
        ${isBook && item.Genre ? `<span class="pill ship-pill">${esc(item.Genre)}</span>` : ""}
        ${!isBook ? `<button class="expand-btn" onclick="toggleExpand('${key}')">${isOpen ? "\u25B2" : "\u25BC"}</button>` : ""}
      </div>
      ${isOpen && !isBook ? `<div class="expand-panel">
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button>
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button>
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button>
      </div>` : ""}
    </div>
  </article>`;
}
function renderPlusMenu(idx, isBook) {
  const chBtn = !isBook
    ? `<button onclick="closePlus();openLogChapterModal(${idx})">+ Log Chapter</button>`
    : `<button onclick="closePlus();openLogPagesModal(${idx})">+ Log Pages</button>`;
  return `<div class="plus-menu" onclick="event.stopPropagation()">
    ${chBtn}
    <button onclick="closePlus();openQuoteModal(${idx},${isBook})">+ Quote</button>
    <button onclick="closePlus();openNoteModal(${idx},${isBook})">+ Note</button>
  </div>`;
}

function togglePlus(ev, id) {
  ev.stopPropagation();
  STATE.plusOpen = STATE.plusOpen === id ? null : id;
  render();
}

function closePlus() {
  STATE.plusOpen = null;
}

function toggleExpand(key) {
  STATE.expanded[key] = !STATE.expanded[key];
  render();
}

function renderCompactCard(item, idx, mode) {
  const needsUpd = String(item["Needs Update"] || "").toLowerCase() === "yes";
  const key = "cmp_" + idx;
  const isOpen = !!STATE.expanded[key];
  const tags = splitTags(item.Tags);
  const chars = String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
  const rels = String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
  const stats = formatStatsPill(item, false);
  const actLabel = mode === "rtd" ? "+ Reread" : "+ Start";
  const actFn = mode === "rtd" ? `startReread(${idx})` : `startReading(${idx})`;
  return `<article class="card compact-card">
    ${needsUpd ? `<div class="update-ribbon"></div>` : ""}
    <div class="c-row1">
      <div class="c-title" onclick="openDetail(${idx},false)">${String(item.Favorite || "").toLowerCase() === "yes" ? "\u2665 " : ""}${esc(item.Title)}</div>
      <button class="btn-pill pink sm" onclick="${actFn}">${actLabel}</button>
    </div>
    <div class="c-row2">
      <div class="c-author">${esc(item.Author)}</div>
      ${datePillHtml(item, idx, false)}
      ${stats ? `<span class="pill purple">${esc(stats)}</span>` : ""}
    </div>
    <div class="pill-row nowrap">
      ${item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}
      ${item.Ship ? `<span class="pill ship-pill">${esc(item.Ship)}</span>` : ""}
      ${mode === "rtd" && item.W ? gradePillHtml("W", item.W, null, "W", false) : ""}
      ${mode === "rtd" && item.C ? gradePillHtml("C", item.C, null, "C", false) : ""}
      <button class="expand-btn" onclick="toggleExpand('${key}')">${isOpen ? "\u25B2" : "\u25BC"}</button>
    </div>
    ${isOpen ? `<div class="expand-panel">
      <button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button>
      <button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button>
      <button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button>
    </div>` : ""}
  </article>`;
}

function openListPopup(idx, kind) {
  const fromDet = STATE.detailRef && STATE.detailRef.idx === idx && !STATE.detailRef.isBook;
  const f = STATE.data.fics[idx];
  const modal = document.getElementById("modalContent");
  let body = "", title = "";
  if (kind === "tags") {
    const t = splitTags(f.Tags);
    title = `Tags (${t.all.length})`;
    const g1H = t.g1.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("");
    const g2H = t.g2.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("");
    body = `<div class="tag-grid">${g1H}${t.g1.length && t.g2.length ? `<div class="tag-div"></div>` : ""}${g2H}</div>`;
  } else if (kind === "chars") {
    const arr = String(f.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
    title = `Characters (${arr.length})`;
    body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`;
  } else {
    const arr = String(f.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
    title = `Relationships (${arr.length})`;
    body = `<div class="tag-grid">${arr.map(x => `<span class="tag-chip">${esc(x)}</span>`).join("")}</div>`;
  }
  const closeBtn = fromDet
    ? `<button class="btn-pill" onclick="openDetail(${idx},false,'${STATE.detailTab || "summary"}')">Back to Detail</button>`
    : `<button class="btn-pill" onclick="closeModal()">Close</button>`;
  modal.innerHTML = `<div class="d-body"><strong>${title}</strong><div style="margin-top:8px">${body}</div></div>
    <div class="d-foot">${closeBtn}</div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function openDetail(idx, isBook, tabName) {
  STATE.detailRef = { idx, isBook };
  STATE.detailTab = tabName || "summary";
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const ban = getBanner(item, isBook);
  const st = isBook ? String(item["Exclusive Shelf"] || "") : String(item["Reading Status"] || "");
  const isAct = isBook ? st === "currently-reading" : st === "Reading";
  const isHold = isBook ? st === "on-hold" : st === "On Hold";
  const needsUpd = !isBook && String(item["Needs Update"] || "").toLowerCase() === "yes";
  const fav = String(item.Favorite || "").toLowerCase() === "yes";
  const prog = isBook ? { pill: "" } : getProgressInfo(item, false);
  const stats = isBook ? `${item["Number of Pages"] || 0}p` : formatStatsPill(item, !!prog.pill);
  const ao3 = !isBook ? String(item.Identifiers || "").replace(/^url:/, "") : "";
  const chs = isBook ? [] : getFicChapters(item);
  const qts = STATE.data.quotes.filter(q => (isBook ? String(q["Book ID"]) === String(item["Book Id"]) : normId(q["Fic ID"]) === normId(item.Identifiers)));
  const nts = STATE.data.notes.filter(n => (isBook ? String(n["Book ID"]) === String(item["Book Id"]) : normId(n["Fic ID"]) === normId(item.Identifiers)));
  const lgs = STATE.data.logs.filter(l => (isBook ? String(l["Book ID"]) === String(item["Book Id"]) : normId(l["Fic ID"]) === normId(item.Identifiers)));
  let actBtns = "";
  if (isAct) {
    actBtns = `<button class="btn-pill sm" onclick="holdItem(${idx},${isBook})">On Hold</button>
      <button class="btn-pill pink sm" onclick="openFinishModal(${idx},${isBook})">Finished</button>`;
  } else if (isHold) {
    actBtns = `<button class="btn-pill sm" onclick="resumeItem(${idx},${isBook})">Resume</button>
      <button class="btn-pill pink sm" onclick="openFinishModal(${idx},${isBook})">Finished</button>`;
  } else if (!isBook && st === "RTD") {
    actBtns = `<button class="btn-pill pink sm" onclick="startReread(${idx})">Reread</button>`;
  } else if (!isBook) {
    actBtns = `<button class="btn-pill pink sm" onclick="startReading(${idx})">Start Reading</button>`;
  }
  const tabs = isBook
    ? [["summary", "Summary"], ["quotes", `Quotes (${qts.length})`], ["notes", `Notes (${nts.length})`], ["logs", `Logs (${lgs.length})`]]
    : [["summary", "Summary"], ["chapters", `Chapters (${chs.length})`], ["quotes", `Quotes (${qts.length})`], ["notes", `Notes (${nts.length})`], ["logs", `Logs (${lgs.length})`]];
  const modal = document.getElementById("modalContent");
  modal.innerHTML = `${needsUpd ? `<div class="update-ribbon"></div>` : ""}
    <div class="d-banner">
      <img src="${ban.src}" style="object-position:${ban.pos}" alt="">
      <div class="banner-actions">
        <button class="btn-pill sm" onclick="togglePlus(event,'det_plus')">+</button>
        <button class="btn-pill sm ${fav ? "pink" : ""}" onclick="toggleFav(${idx},${isBook})">\u2665</button>
        ${STATE.plusOpen === "det_plus" ? renderPlusMenu(idx, isBook) : ""}
      </div>
    </div>
    <div class="d-title-box">
      <div class="card-title">${esc(item.Title)}</div>
      <div class="card-sub">${esc(item.Author)}${item.Fandom ? " \u2022 " + esc(item.Fandom) : ""}</div>
    </div>
    <div class="d-meta">
      <div class="pill-row nowrap">
        ${datePillHtml(item, idx, isBook)}
        ${prog.pill ? `<span class="pill prog">${esc(prog.pill)}</span>` : ""}
        ${stats ? `<span class="pill purple">${esc(stats)}</span>` : ""}
        ${!isBook && item.Rated ? `<span class="pill">${esc(item.Rated)}</span>` : ""}
        ${!isBook && item.Ship ? `<span class="pill ship-pill">${esc(item.Ship)}</span>` : ""}
        ${!isBook ? gradePillHtml("W", item.W, idx, "W", false) : ""}
        ${!isBook ? gradePillHtml("C", item.C, idx, "C", false) : ""}
      </div>
      <div class="pill-row" style="position:relative">
        ${actBtns}
        ${ao3 ? `<a class="btn-pill sm" href="${esc(ao3)}" target="_blank" style="text-decoration:none">Open AO3</a>` : ""}
        ${!isBook ? `<button class="btn-pill sm" onclick="togglePlus(event,'det_more')">\u22EF</button>` : ""}
        ${STATE.plusOpen === "det_more" ? `<div class="plus-menu" style="left:0;right:auto" onclick="event.stopPropagation()">
          <button onclick="closePlus();toggleNeedsUpdate(${idx})">Toggle Needs Update</button>
          <button onclick="closePlus();sendToChar(${idx})">Send to Char</button>
        </div>` : ""}
      </div>
    </div>
    <div class="d-tabs">${tabs.map(([k, lbl]) => `<button class="d-tab ${STATE.detailTab === k ? "active" : ""}" onclick="openDetail(${idx},${isBook},'${k}')">${lbl}</button>`).join("")}</div>
    <div class="d-body">${renderDetailBody(item, idx, isBook, STATE.detailTab, chs, qts, nts, lgs, prog.maxCh)}</div>
    <div class="d-foot"><button class="btn-pill" onclick="closeModal()">Close</button></div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function renderDetailBody(item, idx, isBook, tab, chs, qts, nts, lgs, maxCh) {
  if (tab === "summary") {
    if (isBook) {
      const info = [item.Genre ? `Genre: ${item.Genre}` : "", item["Date Read"] ? `Read: ${fmtDate(item["Date Read"])}` : "", item.Notes || ""].filter(Boolean).join("\n");
      return `<div>${fmtMd(info || "No additional book details.")}</div>`;
    }
    const rawSum = item.Comments || "No summary.";
    const tags = splitTags(item.Tags);
    const chars = String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
    const rels = String(item.Relationships || "").split(",").map(s => s.trim()).filter(Boolean);
    return `<div>${fmtMd(rawSum)}</div>
      <div class="pill-row" style="margin-top:8px">
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'tags')">Tags (${tags.all.length})</button>
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'chars')">Characters (${chars.length})</button>
        <button class="btn-pill soft sm" onclick="openListPopup(${idx},'rels')">Relationships (${rels.length})</button>
      </div>`;
  }
  if (tab === "chapters") {
    if (!chs.length) return `<div class="empty" style="color:#6b6285">No chapters cataloged.</div>`;
    const isAnth = chs.some((x, i) => i > 0 && x[2] !== chs[0][2]); let lastPart = "";
    return chs.map(c => {
      const num = Number(c[1]) || 0;
      const partHead = isAnth && c[2] && c[2] !== lastPart ? `<div class="ch-part-head">${esc(c[2])}</div>` : "";
      if (c[2]) lastPart = c[2];
      const done = num <= maxCh ? "\u2713 " : "";
      const an = c[7] === "Yes" ? ` <span class="pill" style="padding:1px 5px;font-size:9.5px">AN</span>` : "";
      return `${partHead}<div class="ch-row" onclick="openLogChapterModal(${idx},${num})">
        <div>${done}${num}. ${esc(String(c[4] || "").replace(/^\d+\.\s*/, ""))}${an}<div style="font-size:10.5px;color:#6b6285">${esc(fmtDate(c[5]))}</div></div>
        <span class="pill purple">${fmtNum(c[6])}w</span>
      </div>`;
    }).join("");
  }
  if (tab === "quotes") {
    const add = `<button class="btn-pill pink sm" style="margin-bottom:6px" onclick="openQuoteModal(${idx},${isBook})">+ Add Quote</button>`;
    if (!qts.length) return `${add}<div style="color:#6b6285">No quotes yet.</div>`;
    return add + qts.map(q => {
      const cleanQ = String(q.Quote || "").replace(/^["\u201C]+|["\u201D]+$/g, "");
      return `<div style="padding:6px;background:#f4f1fc;border-radius:10px;margin-bottom:6px">
        <div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(q["Page or Chapter"] || "")} \u2022 ${esc(fmtDate(q["Date Added"]))}</div>
        <div style="margin-top:3px">"${esc(cleanQ)}"</div>
      </div>`;
    }).join("");
  }
  if (tab === "notes") {
    const add = `<button class="btn-pill pink sm" style="margin-bottom:6px" onclick="openNoteModal(${idx},${isBook})">+ Add Note</button>`;
    if (!nts.length) return `${add}<div style="color:#6b6285">No notes yet.</div>`;
    return add + nts.map(n => `<div style="padding:6px;background:#f4f1fc;border-radius:10px;margin-bottom:6px">
      <div style="font-size:10.5px;font-weight:700;color:#6b4ce6">${esc(fmtDate(n.Date))}</div>
      <div style="margin-top:3px">${esc(n.Note)}</div>
    </div>`).join("");
  }
  if (!lgs.length) return `<div style="color:#6b6285">No reading logs yet.</div>`;
  return lgs.map(l => `<div style="padding:6px;background:#f4f1fc;border-radius:10px;margin-bottom:6px">
    <strong>${esc(l.Type || "Log")}</strong> \u2022 ${esc(fmtDate(l["Local Date"] || l["Date Finished"]))}
    <div style="font-size:11px;color:#5a5275">${l["Chapters Read"] ? "Ch: " + esc(l["Chapters Read"]) + " \u2022 " : ""}${l["Words Logged"] ? fmtNum(l["Words Logged"]) + "w" : ""}${l["Pages Read"] ? l["Pages Read"] + "p" : ""}</div>
  </div>`).join("");
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function openLogChapterModal(idx, preCh) {
  const f = STATE.data.fics[idx];
  const chs = getFicChapters(f);
  const opts = chs.map(c => `<option value="${c[1]}" ${Number(c[1]) === Number(preCh) ? "selected" : ""}>Ch ${c[1]}: ${esc(c[2] ? c[2] + " - " + c[4] : c[4])} (${fmtNum(c[6])}w)</option>`).join("");
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Log Chapter \u2014 ${esc(f.Title)}</strong>
    ${chs.length ? `<label style="font-size:12px">From Chapter<select id="lcStart">${opts}</select></label>
      <label style="font-size:12px">To Chapter (optional range)<select id="lcEnd"><option value="">Single chapter only</option>${opts}</select></label>` : ""}
    <label style="font-size:12px">Or Pages Read (optional)<input id="lcPages" type="number" placeholder="e.g. 45"></label>
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitLogChapter(${idx})">Save Log</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function submitLogChapter(idx) {
  const f = STATE.data.fics[idx];
  const chs = getFicChapters(f);
  const sEl = document.getElementById("lcStart");
  const eEl = document.getElementById("lcEnd");
  const pages = Number(document.getElementById("lcPages").value) || 0;
  let chRead = "", words = 0;
  if (sEl && chs.length) {
    const s = Number(sEl.value);
    const e = eEl && eEl.value ? Math.max(s, Number(eEl.value)) : s;
    chRead = e > s ? `${s}-${e}` : String(s);
    chs.forEach(c => { if (Number(c[1]) >= s && Number(c[1]) <= e) words += Number(c[6]) || 0; });
  }
  const dt = todayStr();
  const row = {
    "Log ID": "log_" + Date.now(), "Fic ID": f.Identifiers, "Book ID": "",
    Type: "Chapter", "Date Started": fmtDate(f["Date Started"]) || dt, "Date Finished": dt,
    "Words Logged": words, "Pages Range": "", "Pages Read": pages || "",
    "Chapters Read": chRead, "Kobo Settings": "", "Send to Char?": "",
    "Timestamp UTC": new Date().toISOString(), "Local Date": dt
  };
  STATE.data.logs.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Reading_Log", row });
  closeModal();
  render();
}

function openLogPagesModal(idx) {
  const b = STATE.data.books[idx];
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Log Pages \u2014 ${esc(b.Title)}</strong>
    <input id="lpPages" type="number" placeholder="Pages read">
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitLogPages(${idx})">Save</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function submitLogPages(idx) {
  const b = STATE.data.books[idx];
  const pages = Number(document.getElementById("lpPages").value) || 0;
  const dt = todayStr();
  const row = {
    "Log ID": "log_" + Date.now(), "Fic ID": "", "Book ID": b["Book Id"],
    Type: "Pages", "Date Started": fmtDate(b["Date Started"]) || dt, "Date Finished": dt,
    "Words Logged": "", "Pages Range": "", "Pages Read": pages,
    "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "",
    "Timestamp UTC": new Date().toISOString(), "Local Date": dt
  };
  STATE.data.logs.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Reading_Log", row });
  closeModal();
  render();
}
function openQuoteModal(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const chs = isBook ? [] : getFicChapters(item);
  const chars = isBook ? [] : String(item.Characters || "").split(",").map(s => s.trim()).filter(Boolean);
  const chSel = chs.length
    ? `<select id="qChap"><option value="">No specific chapter</option>${chs.map(c => `<option value="Ch. ${c[1]} (${esc(c[4])})">Ch. ${c[1]}: ${esc(c[4])}</option>`).join("")}</select>`
    : `<input id="qChap" placeholder="Page or Chapter (optional)">`;
  const charPick = !isBook && chars.length
    ? `<div style="font-size:11.5px;font-weight:700">Speaker / Character</div><div class="char-grid">
        <label class="pill tap"><input type="checkbox" id="qNone" onchange="toggleQNone(this)"> None / Narration</label>
        ${chars.map(c => `<label class="pill tap"><input type="checkbox" class="qChar" value="${esc(c)}" onchange="uncheckQNone()"> ${esc(c)}</label>`).join("")}
      </div>`
    : (isBook ? `<input id="qSpeaker" placeholder="Speaker / Character (optional)">` : "");
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Add Quote</strong>${chSel}${charPick}
    <textarea id="qText" rows="4" placeholder="Paste or type quote..."></textarea>
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitQuote(${idx},${isBook})">Save Quote</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function toggleQNone(el) {
  if (el.checked) document.querySelectorAll(".qChar").forEach(c => { c.checked = false; });
}

function uncheckQNone() {
  const n = document.getElementById("qNone");
  if (n) n.checked = false;
}

function submitQuote(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const txt = document.getElementById("qText").value.trim();
  if (!txt) return;
  const chVal = document.getElementById("qChap").value.trim();
  let spk = "";
  if (isBook) spk = (document.getElementById("qSpeaker")?.value || "").trim();
  else if (document.getElementById("qNone")?.checked) spk = "None / Narration";
  else spk = Array.from(document.querySelectorAll(".qChar:checked")).map(c => c.value).join(", ");
  const loc = [chVal, spk].filter(Boolean).join(" \u2014 ");
  const row = { "Quote ID": "qt_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Quote: txt, "Page or Chapter": loc, "Date Added": todayStr() };
  STATE.data.quotes.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Quotes", row });
  closeModal();
  if (STATE.detailRef) openDetail(idx, isBook, "quotes");
}

function openNoteModal(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const chs = isBook ? [] : getFicChapters(item);
  const chSel = chs.length ? `<select id="nChap"><option value="">General note</option>${chs.map(c => `<option value="Ch. ${c[1]}">Ch. ${c[1]}: ${esc(c[4])}</option>`).join("")}</select>` : "";
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Add Note</strong>${chSel}<textarea id="nText" rows="4" placeholder="Write your note..."></textarea>
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitNote(${idx},${isBook})">Save Note</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function submitNote(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const raw = document.getElementById("nText").value.trim();
  if (!raw) return;
  const chVal = (document.getElementById("nChap")?.value || "").trim();
  const row = { "Note ID": "nt_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "", Date: todayStr(), Note: chVal ? `[${chVal}] ${raw}` : raw };
  STATE.data.notes.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Notes", row });
  closeModal();
  if (STATE.detailRef) openDetail(idx, isBook, "notes");
}
function openFinishModal(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const prog = isBook ? { loggedWords: 0 } : getProgressInfo(item, false);
  const remW = Math.max(0, (Number(item.Words) || 0) - prog.loggedWords);
  const gOpts = ["", "Green", "Yellow", "Red"];
  const wSel = gOpts.map(v => `<option value="${v}" ${item.W === v ? "selected" : ""}>${v || "Not set"}</option>`).join("");
  const cSel = gOpts.map(v => `<option value="${v}" ${item.C === v ? "selected" : ""}>${v || "Not set"}</option>`).join("");
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Finish \u2014 ${esc(item.Title)}</strong>
    ${!isBook ? `<div style="font-size:11.5px;color:#5a5275">Remaining words to log: <strong>${remW.toLocaleString()}w</strong></div>
      <div class="sf-grid"><label style="font-size:12px">Writing [W]<select id="finW">${wSel}</select></label>
      <label style="font-size:12px">Content [C]<select id="finC">${cSel}</select></label></div>` : ""}
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitFinish(${idx},${isBook},${remW})">Confirm Finish</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function submitFinish(idx, isBook, remW) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const dt = todayStr();
  if (isBook) {
    item["Exclusive Shelf"] = "read";
    item["Date Read"] = dt;
    queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "read", "Date Read": dt } });
  } else {
    const w = document.getElementById("finW").value;
    const c = document.getElementById("finC").value;
    item["Reading Status"] = "RTD";
    item.W = w;
    item.C = c;
    queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "RTD", W: w, C: c } });
  }
  const logRow = {
    "Log ID": "log_" + Date.now(), "Fic ID": isBook ? "" : item.Identifiers, "Book ID": isBook ? item["Book Id"] : "",
    Type: "Finish", "Date Started": fmtDate(item["Date Started"]) || dt, "Date Finished": dt,
    "Words Logged": isBook ? "" : remW, "Pages Range": "",
    "Pages Read": isBook ? (item["Number of Pages"] || "") : (item["Kobo Pages"] || ""),
    "Chapters Read": isBook ? "" : String(item.Chapters || "").replace(/^'/, ""),
    "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt
  };
  STATE.data.logs.push(logRow);
  saveLocal();
  queueAction({ action: "append", tab: "Reading_Log", row: logRow });
  closeModal();
  render();
}

function holdItem(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  if (isBook) {
    item["Exclusive Shelf"] = "on-hold";
    queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "on-hold" } });
  } else {
    item["Reading Status"] = "On Hold";
    queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "On Hold" } });
  }
  saveLocal();
  closeModal();
  render();
}

function resumeItem(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  if (isBook) {
    item["Exclusive Shelf"] = "currently-reading";
    queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], "Exclusive Shelf": "currently-reading" } });
  } else {
    item["Reading Status"] = "Reading";
    queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, "Reading Status": "Reading" } });
  }
  saveLocal();
  closeModal();
  render();
}
function startReading(idx) {
  const f = STATE.data.fics[idx];
  const dt = todayStr();
  f["Reading Status"] = "Reading";
  f["Date Started"] = dt;
  const logRow = { "Log ID": "log_" + Date.now(), "Fic ID": f.Identifiers, "Book ID": "", Type: "Start", "Date Started": dt, "Date Finished": "", "Words Logged": 0, "Pages Range": "", "Pages Read": "", "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt };
  STATE.data.logs.push(logRow);
  saveLocal();
  queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, "Reading Status": "Reading", "Date Started": dt } });
  queueAction({ action: "append", tab: "Reading_Log", row: logRow });
  closeModal();
  render();
}

function startReread(idx) {
  const f = STATE.data.fics[idx];
  const dt = todayStr();
  f["Reading Status"] = "Reading";
  f["Date Started"] = dt;
  const logRow = { "Log ID": "log_" + Date.now(), "Fic ID": f.Identifiers, "Book ID": "", Type: "Reread", "Date Started": dt, "Date Finished": "", "Words Logged": 0, "Pages Range": "", "Pages Read": "", "Chapters Read": "", "Kobo Settings": "", "Send to Char?": "", "Timestamp UTC": new Date().toISOString(), "Local Date": dt };
  STATE.data.logs.push(logRow);
  saveLocal();
  queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, "Reading Status": "Reading", "Date Started": dt } });
  queueAction({ action: "append", tab: "Reading_Log", row: logRow });
  closeModal();
  render();
}

function toggleFav(idx, isBook) {
  const item = isBook ? STATE.data.books[idx] : STATE.data.fics[idx];
  const next = String(item.Favorite || "").toLowerCase() === "yes" ? "" : "Yes";
  item.Favorite = next;
  saveLocal();
  if (isBook) queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: { "Book Id": item["Book Id"], Favorite: next } });
  else queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: item.Identifiers, Favorite: next } });
  render();
  if (STATE.detailRef) openDetail(idx, isBook, STATE.detailTab);
}

function toggleNeedsUpdate(idx) {
  const f = STATE.data.fics[idx];
  const next = String(f["Needs Update"] || "").toLowerCase() === "yes" ? "" : "Yes";
  f["Needs Update"] = next;
  saveLocal();
  queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f.Identifiers, "Needs Update": next } });
  render();
  if (STATE.detailRef) openDetail(idx, false, STATE.detailTab);
}

function sendToChar(idx) {
  const f = STATE.data.fics[idx];
  const row = { URL: String(f.Identifiers || "").replace(/^url:/, ""), "Added At": todayStr(), "For Char": "Yes" };
  STATE.data.down.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Down", row });
  alert("Added to Char Down list.");
}

function renderSortFilter() {
  const box = document.getElementById("sortFilterBox");
  const fandoms = [...new Set(STATE.data.fics.map(f => f.Fandom).filter(Boolean))].sort();
  const ships = [...new Set(STATE.data.fics.map(f => f.Ship).filter(Boolean))].sort();
  const chips = ["ALL", "Needs Update", "Favorites", "On Kobo"];
  box.innerHTML = `<div class="sf-grid">
      <select onchange="STATE.sort=this.value;render()">
        <option value="default" ${STATE.sort === "default" ? "selected" : ""}>Sort: Default</option>
        <option value="upd" ${STATE.sort === "upd" ? "selected" : ""}>Date Updated</option>
        <option value="pub" ${STATE.sort === "pub" ? "selected" : ""}>Date Published</option>
        <option value="w_desc" ${STATE.sort === "w_desc" ? "selected" : ""}>Words (Longest)</option>
        <option value="w_asc" ${STATE.sort === "w_asc" ? "selected" : ""}>Words (Shortest)</option>
      </select>
      <select onchange="STATE.fandom=this.value;render()">
        <option value="">All Fandoms</option>
        ${fandoms.map(fd => `<option value="${esc(fd)}" ${STATE.fandom === fd ? "selected" : ""}>${esc(fd)}</option>`).join("")}
      </select>
    </div>
    <select onchange="STATE.ship=this.value;render()"><option value="">All Ships</option>${ships.map(sh => `<option value="${esc(sh)}" ${STATE.ship === sh ? "selected" : ""}>${esc(sh)}</option>`).join("")}</select>
    <div class="chip-row">${chips.map(c => `<button class="chip ${STATE.chip === c ? "active" : ""}" onclick="STATE.chip='${c}';renderSortFilter();render()">${c}</button>`).join("")}</div>`;
}
function filterAndSortFics(list) {
  const q = STATE.q.trim().toLowerCase();
  const out = list.filter(({ item }) => {
    if (q) {
      const hay = [item.Title, item.Author, item.Fandom, item.Ship, item.Tags, item.Characters].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (STATE.fandom && item.Fandom !== STATE.fandom) return false;
    if (STATE.ship && item.Ship !== STATE.ship) return false;
    if (STATE.chip === "Needs Update" && String(item["Needs Update"] || "").toLowerCase() !== "yes") return false;
    if (STATE.chip === "Favorites" && String(item.Favorite || "").toLowerCase() !== "yes") return false;
    if (STATE.chip === "On Kobo" && String(item["On Kobo"] || "").toLowerCase() !== "yes") return false;
    return true;
  });
  if (STATE.sort === "upd") out.sort((a, b) => fmtDate(b.item["Date Updated"]).localeCompare(fmtDate(a.item["Date Updated"])));
  if (STATE.sort === "pub") out.sort((a, b) => fmtDate(b.item["Date Published"]).localeCompare(fmtDate(a.item["Date Published"])));
  if (STATE.sort === "w_desc") out.sort((a, b) => (Number(b.item.Words) || 0) - (Number(a.item.Words) || 0));
  if (STATE.sort === "w_asc") out.sort((a, b) => (Number(a.item.Words) || 0) - (Number(b.item.Words) || 0));
  return out;
}

function render() {
  const main = document.getElementById("mainView");
  const allFics = STATE.data.fics.map((item, idx) => ({ item, idx }));
  const allBooks = STATE.data.books.map((item, idx) => ({ item, idx }));
  if (STATE.tab === "onhold") {
    const hf = allFics.filter(({ item }) => item["Reading Status"] === "On Hold");
    const hb = allBooks.filter(({ item }) => item["Exclusive Shelf"] === "on-hold");
    main.innerHTML = `<div class="sec-head"><span>ON HOLD FICS (${hf.length})</span></div>` +
      (hf.length ? hf.map(({ item, idx }) => renderActiveCard(item, idx, false, true)).join("") : `<div class="empty">No fics on hold.</div>`) +
      `<div class="sec-head"><span>ON HOLD BOOKS (${hb.length})</span></div>` +
      (hb.length ? hb.map(({ item, idx }) => renderActiveCard(item, idx, true, true)).join("") : `<div class="empty">No books on hold.</div>`);
    return;
  }
  if (STATE.tab === "reading") {
    const rf = filterAndSortFics(allFics.filter(({ item }) => STATE.q.trim() ? item["Reading Status"] !== "RTD" : item["Reading Status"] === "Reading"));
    const rb = allBooks.filter(({ item }) => {
      const sh = String(item["Exclusive Shelf"] || "");
      const ok = STATE.q.trim() ? (sh === "currently-reading" || sh === "on-hold") : sh === "currently-reading";
      if (!ok) return false;
      if (!STATE.q.trim()) return true;
      return `${item.Title} ${item.Author} ${item.Genre}`.toLowerCase().includes(STATE.q.trim().toLowerCase());
    });
    main.innerHTML = `<div class="sec-head"><span>FICS (${rf.length})</span></div>` +
      (rf.length ? rf.map(({ item, idx }) => renderActiveCard(item, idx, false, item["Reading Status"] === "On Hold")).join("") : `<div class="empty">No active fics.</div>`) +
      `<div class="sec-head"><span>BOOKS (${rb.length})</span></div>` +
      (rb.length ? rb.map(({ item, idx }) => renderActiveCard(item, idx, true, item["Exclusive Shelf"] === "on-hold")).join("") : `<div class="empty">No active books.</div>`);
    return;
  }
  if (STATE.tab === "tbr" || STATE.tab === "wip" || STATE.tab === "rtd") {
    const mapSt = { tbr: "TBR", wip: "WIP", rtd: "RTD" };
    const list = filterAndSortFics(allFics.filter(({ item }) => item["Reading Status"] === mapSt[STATE.tab]));
    main.innerHTML = `<div class="sec-head"><span>${mapSt[STATE.tab]} (${list.length})</span></div>` +
      (list.length ? list.map(({ item, idx }) => renderCompactCard(item, idx, STATE.tab)).join("") : `<div class="empty">No fics here.</div>`);
    return;
  }
  if (STATE.tab === "books") {
    const q = STATE.q.trim().toLowerCase();
    const list = allBooks.filter(({ item }) => !q || `${item.Title} ${item.Author} ${item.Genre}`.toLowerCase().includes(q));
    main.innerHTML = `<div class="sec-head"><span>BOOKS (${list.length})</span></div>` +
      list.map(({ item, idx }) => `<article class="card compact-card" onclick="openDetail(${idx},true)">
        <div class="c-row1"><div class="c-title">${esc(item.Title)}</div><span class="pill purple">${item["Number of Pages"] || 0}p</span></div>
        <div class="c-row2"><div class="c-author">${esc(item.Author)}</div><span class="pill">${esc(item["Exclusive Shelf"] || "")}</span></div>
      </article>`).join("");
    return;
  }
  renderMenuViews(main);
}
function renderMenuViews(main) {
  if (STATE.tab === "stats") {
    const fics = STATE.data.fics;
    const rtd = fics.filter(f => f["Reading Status"] === "RTD").length;
    const totW = fics.filter(f => f["Reading Status"] === "RTD").reduce((s, f) => s + (Number(f.Words) || 0), 0);
    main.innerHTML = `<div class="sec-head"><span>STATS OVERVIEW</span></div>
      <div class="card compact-card"><div><strong>Fics Read:</strong> ${rtd} / ${fics.length}</div>
      <div><strong>Words Read:</strong> ${totW.toLocaleString()}</div>
      <div><strong>Books Logged:</strong> ${STATE.data.books.length}</div></div>`;
    return;
  }
  if (STATE.tab === "down") {
    main.innerHTML = `<div class="sec-head"><span>DOWN TAB (${STATE.data.down.length})</span></div>` +
      (STATE.data.down.length
        ? STATE.data.down.map(d => `<div class="card compact-card"><div class="c-title">${esc(d.URL)}</div><div class="card-sub">Added: ${esc(fmtDate(d["Added At"]))}</div></div>`).join("")
        : `<div class="empty">No items in Down tab.</div>`);
  }
}

function clearSearchOnNav() {
  STATE.searchOpen = false;
  STATE.q = "";
  const si = document.getElementById("searchInput");
  if (si) si.value = "";
  document.getElementById("searchBar").classList.add("hidden");
  document.getElementById("btnSearchToggle").classList.remove("active");
}

function openMenuTab(tab) {
  closeDrawer();
  clearSearchOnNav();
  STATE.tab = tab;
  document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
  render();
}

function closeDrawer() {
  document.getElementById("navDrawer").classList.add("hidden");
}

function closeModal() {
  const ref = STATE.detailRef;
  const tab = STATE.detailTab;
  const isForm = !!document.querySelector("#modalContent .form-box");
  if (ref && isForm) {
    openDetail(ref.idx, ref.isBook, tab || "summary");
    return;
  }
  STATE.detailRef = null;
  document.getElementById("modalBackdrop").classList.add("hidden");
}

function closeAllMenus(ev) {
  const t = ev.target;
  if (!t.closest("#navDrawer") && !t.closest("#btnMenuToggle")) closeDrawer();
  if (t.id === "modalBackdrop") closeModal();
  if (STATE.plusOpen && !t.closest(".plus-menu") && !t.closest(".btn-pill")) {
    STATE.plusOpen = null;
    render();
  }
}

function openSetup() {
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Apps Script Web App URL</strong>
    <input id="setupUrl" value="${esc(STATE.url)}" placeholder="https://google.com">
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="saveSetup()">Save & Sync</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function saveSetup() {
  STATE.url = document.getElementById("setupUrl").value.trim();
  localStorage.setItem("rt_webapp_url", STATE.url);
  closeModal();
  syncAll();
}

function toggleProfile() {
  STATE.profile = STATE.profile === "taylor" ? "char" : "taylor";
  localStorage.setItem("rt_profile", STATE.profile);
  document.getElementById("btnProfileSwitch").textContent =
    "Profile: " + (STATE.profile === "taylor" ? "Taylor" : "Char");
  loadLocal();
  render();
  syncAll();
}

function openQuickAdd() {
  document.getElementById("modalContent").innerHTML = `<div class="form-box">
    <strong>Quick Add URL to Down Tab</strong>
    <input id="qaUrl" placeholder="https://archiveofourown.org...">
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn-pill" onclick="closeModal()">Cancel</button>
      <button class="btn-pill pink" onclick="submitQuickAdd()">Add</button>
    </div>
  </div>`;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function submitQuickAdd() {
  const u = document.getElementById("qaUrl").value.trim();
  if (!u) return;
  const row = { URL: u, "Added At": todayStr(), "For Char": STATE.profile === "char" ? "Yes" : "" };
  STATE.data.down.push(row);
  saveLocal();
  queueAction({ action: "append", tab: "Down", row });
  closeModal();
  render();
}

function saveLocal() { localStorage.setItem("rt_data_" + STATE.profile, JSON.stringify(STATE.data)); }
function loadLocal() { const raw = localStorage.getItem("rt_data_" + STATE.profile); if (raw) STATE.data = JSON.parse(raw); }
function queueAction(act) { STATE.queue.push({ ...act, profile: STATE.profile }); localStorage.setItem("rt_queue", JSON.stringify(STATE.queue)); flushQueue(); }

async function flushQueue() {
  if (!STATE.url || !STATE.queue.length) return;
  const badge = document.getElementById("syncBadge");
  badge.textContent = "Syncing..."; badge.className = "badge syncing";
  try {
    const batch = [...STATE.queue];
    await fetch(STATE.url, { method: "POST", body: JSON.stringify({ key: "28100cb35c5d457691ca4f549b240d27", user: STATE.profile, actions: batch }) });
    STATE.queue = []; localStorage.setItem("rt_queue", "[]");
    badge.textContent = "Synced"; badge.className = "badge ok";
  } catch (e) { badge.textContent = "Offline"; badge.className = "badge err"; }
}

async function syncAll() {
  const badge = document.getElementById("syncBadge");
  try {
    const cr = await fetch("./chapters.json?v=9");
    if (cr.ok) { const cj = await cr.json(); const map = {}; (cj.chapters || []).forEach(r => { (map[r[0]] = map[r[0]] || []).push(r); }); STATE.chapters = map; STATE.series = cj.series_index || {}; }
  } catch (e) {}
  if (!STATE.url) { badge.textContent = "No URL"; render(); return; }
  badge.textContent = "Syncing..."; badge.className = "badge syncing";
  try {
    await flushQueue();
    const res = await fetch(`${STATE.url}?key=28100cb35c5d457691ca4f549b240d27&user=${STATE.profile}`);
    const raw = await res.json();
    const js = (raw && raw.data) ? raw.data : raw;
    if (js && (js.fics || js.Fics)) {
      STATE.data = { fics: js.fics || js.Fics || [], books: js.books || js.Books || [], logs: js.logs || js.Reading_Log || [], quotes: js.quotes || js.Quotes || [], notes: js.notes || js.Notes || [], down: js.down || js.Down || [] };
      saveLocal();
    }
    badge.textContent = "Synced"; badge.className = "badge ok";
  } catch (e) { badge.textContent = "Offline"; badge.className = "badge err"; }
  render();
}

document.getElementById("btnSearchToggle").onclick = e => { e.stopPropagation(); STATE.searchOpen = !STATE.searchOpen; STATE.filterOpen = false; document.getElementById("searchBar").classList.toggle("hidden", !STATE.searchOpen); document.getElementById("filterBar").classList.add("hidden"); document.getElementById("btnSearchToggle").classList.toggle("active", STATE.searchOpen); document.getElementById("btnFilterToggle").classList.remove("active"); if (STATE.searchOpen) document.getElementById("searchInput").focus(); };
document.getElementById("btnFilterToggle").onclick = e => { e.stopPropagation(); STATE.filterOpen = !STATE.filterOpen; STATE.searchOpen = false; if (STATE.filterOpen) renderSortFilter(); document.getElementById("filterBar").classList.toggle("hidden", !STATE.filterOpen); document.getElementById("searchBar").classList.add("hidden"); document.getElementById("btnFilterToggle").classList.toggle("active", STATE.filterOpen); document.getElementById("btnSearchToggle").classList.remove("active"); };
document.getElementById("btnMenuToggle").onclick = e => { e.stopPropagation(); document.getElementById("navDrawer").classList.toggle("hidden"); };
document.getElementById("searchInput").oninput = e => { STATE.q = e.target.value; render(); };
document.querySelectorAll(".tab").forEach(b => { b.onclick = () => { clearSearchOnNav(); STATE.tab = b.dataset.tab; document.querySelectorAll(".tab").forEach(x => x.classList.remove("active")); b.classList.add("active"); render(); }; });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
loadLocal(); render(); syncAll();
