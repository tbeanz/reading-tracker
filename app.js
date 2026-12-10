// Part 1 of 3
const LS_CFG = "rt_cfg_v2";
const LS_DATA = "rt_data_v2";
const LS_OUTBOX = "rt_outbox_v2";

let cfg = JSON.parse(localStorage.getItem(LS_CFG) || '{"url":"","key":"","user":"taylor"}');
let db = JSON.parse(localStorage.getItem(LS_DATA) ||
  '{"Fics":[],"Books":[],"Reading_Log":[],"Quotes":[],"Notes":[],"Down":[]}');
let outbox = JSON.parse(localStorage.getItem(LS_OUTBOX) || "[]");
let activeTab = "reading";
let activeChip = "ALL";
let searchQuery = "";
let filterOpen = false;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const HEART_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3
  c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5
  c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
const CHEV_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="2.6"><path d="M6 9l6 6 6-6"/></svg>`;

function getBannerInfo(item) {
  const custom = String(item["Banner"] || "").trim();
  const fan = String(item["Fandom"] || item["Genre"] || "").toLowerCase();
  if (custom) return { src: custom, cropTop: custom.toLowerCase().includes("purgatory") };
  if (fan.includes("doctor who")) return { src: "banners/dw.jpg", cropTop: false };
  if (fan.includes("wynonna")) {
    return { src: "banners/Purgatory%20Sign%20Wynonna%20Earp.jpg", cropTop: true };
  }
  return { src: "banners/stranger_things.jpg", cropTop: false };
}

function fmtWords(w) {
  const n = Number(w) || 0;
  if (!n) return "";
  if (n < 1000) return n + "w";
  const r = Math.round(n / 100) / 10;
  return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + "k";
}

function isFav(v) {
  return v === true || String(v || "").toLowerCase() === "yes";
}

function saveLocal() {
  localStorage.setItem(LS_DATA, JSON.stringify(db));
  localStorage.setItem(LS_OUTBOX, JSON.stringify(outbox));
  updateBadge();
}

function updateBadge() {
  const b = $("syncBadge");
  if (!cfg.url || !cfg.key) { b.textContent = "Setup"; b.className = "badge warn"; }
  else if (outbox.length) { b.textContent = outbox.length + " Pending"; b.className = "badge warn"; }
  else { b.textContent = "Synced"; b.className = "badge ok"; }
  if ($("btnProfileSwitch")) {
    $("btnProfileSwitch").textContent = "Profile: " + (cfg.user === "char" ? "Char" : "Taylor");
  }
}

async function queueAction(payload) {
  outbox.push(Object.assign({ key: cfg.key, user: cfg.user }, payload));
  saveLocal();
  render();
  await flushOutbox();
}

async function flushOutbox() {
  if (!cfg.url || !cfg.key || !outbox.length || !navigator.onLine) return;
  while (outbox.length) {
    try {
      const res = await fetch(cfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(outbox[0])
      });
      const j = await res.json();
      if (!j.ok) break;
      outbox.shift();
      saveLocal();
    } catch (e) { break; }
  }
}

async function syncAll() {
  if (!cfg.url || !cfg.key) return openSetup();
  $("syncBadge").textContent = "Syncing...";
  await flushOutbox();
  try {
    const u = `${cfg.url}?key=${encodeURIComponent(cfg.key)}&user=${encodeURIComponent(cfg.user)}`;
    const res = await fetch(u);
    const j = await res.json();
    if (j.ok && j.data) { db = j.data; saveLocal(); render(); }
    else alert("Sync error: " + (j.error || "Unknown"));
  } catch (e) { updateBadge(); }
}

// Part 2 of 3
function renderChips() {
  const row = $("chipRow");
  const sets = {
    reading: ["ALL", "Needs Update", "Favorites"],
    tbr: ["ALL", "On Kobo", "Favorites"],
    wip: ["ALL", "Needs Update", "On Kobo", "Favorites"],
    rtd: ["ALL", "Favorites", "Green W", "Green C"],
    books: ["ALL", "to-read", "read", "On Kobo"],
    down: ["ALL"],
    stats: ["ALL"]
  };
  const chips = sets[activeTab] || ["ALL"];
  if (!chips.includes(activeChip)) activeChip = "ALL";
  row.innerHTML = chips.map(c =>
    `<button class="chip ${c === activeChip ? "active" : ""}" onclick="setChip('${c}')">${c}</button>`
  ).join("");
}

window.setChip = c => { activeChip = c; render(); };

function matchQuery(obj) {
  if (!searchQuery) return true;
  return Object.values(obj).join(" ").toLowerCase().includes(searchQuery.toLowerCase());
}

function render() {
  document.body.classList.toggle("no-scroll", activeTab === "reading" && !filterOpen);
  $("filterBar").classList.toggle("hidden", !filterOpen);
  renderChips();
  const main = $("mainView");
  if (activeTab === "reading") return renderReading(main);
  if (["tbr", "wip", "rtd"].includes(activeTab)) return renderStatusFics(main, activeTab.toUpperCase());
  if (activeTab === "books") return renderBooks(main);
  if (activeTab === "down") return renderDown(main);
  if (activeTab === "stats") return renderStats(main);
}

function readingCardHtml(f, idx, kind) {
  const b = getBannerInfo(f);
  const pub = String(f["Date Published"] || f["Date Added"] || "").slice(0, 10);
  const upd = String(f["Date Updated"] || pub).slice(0, 10);
  const st = kind === "book" ? (f["Exclusive Shelf"] || "Reading") : (f["Short Status"] || "");
  const w = kind === "book" ? "" : fmtWords(f["Words"]);
  const pgVal = kind === "book" ? f["Number of Pages"] : f["Kobo Pages"];
  const pg = pgVal ? pgVal + "p" : "";
  const combo = [st, w, pg].filter(Boolean).join(" &middot; ");
  const rated = kind === "book" ? "Book" : (f["Rated"] || "");
  const ship = kind === "book" ? (f["Genre"] || "") : (f["Ship"] || "");
  const tags = String(f["Tags"] || "").split(",").map(s => s.trim()).filter(Boolean);
  const chars = String(f["Characters"] || "").split(",").map(s => s.trim()).filter(Boolean);
  const rels = String(f["Relationships"] || "").split(",").map(s => s.trim()).filter(Boolean);
  const titleClick = kind === "book" ? `openBookDetail(${idx})` : `showSummaryModal(${idx})`;
  const finClick = kind === "book" ? `finishBook(${idx})` : `promptFinish(${idx})`;
  return `<div class="r-card">
    <div class="banner-box ${b.cropTop ? "crop-top" : ""}">
      <img src="${b.src}" alt="" onerror="this.style.display='none'">
    </div>
    <div class="overlap-row">
      <div class="float-box" onclick="${titleClick}">
        <div class="title-row">
          <div class="title-txt">${esc(f["Title"])}</div>
          ${isFav(f["Favorite"]) ? `<span class="heart">${HEART_SVG}</span>` : ""}
        </div>
        <div class="author-txt">${esc(f["Author"])}</div>
      </div>
      <div class="float-acts" onclick="event.stopPropagation()">
        <button class="plus-bubble" onclick="toggleQuickPop(event,'qp-${kind}-${idx}')">+</button>
        <button class="fin-pill" onclick="${finClick}">Finish</button>
        <div class="quick-pop" id="qp-${kind}-${idx}">
          <button class="pop-btn" onclick="closeAllMenus();addQuote(${idx},'${kind}')">+ Quote</button>
          <button class="pop-btn" onclick="closeAllMenus();addNote(${idx},'${kind}')">+ Note</button>
        </div>
      </div>
    </div>
    <div class="card-meta">
      <div class="meta-row">
        ${pub ? `<span class="pill tap" onclick="toggleCardDate(this,'${esc(pub)}','${esc(upd)}')">${esc(pub)}</span>` : ""}
        ${combo ? `<span class="pill combo">${combo}</span>` : ""}
      </div>
      <div class="meta-row">
        ${rated ? `<span class="pill rated">${esc(rated)}</span>` : ""}
        ${ship ? `<span class="pill ship">${esc(ship)}</span>` : ""}
      </div>
    </div>
    ${kind === "fic" ? `<div class="chev-bar" onclick="event.stopPropagation()">
      <button class="chev-btn" onclick="toggleChevDrawer('cd-${idx}')">${CHEV_SVG}</button>
      <div class="chev-drawer" id="cd-${idx}">
        <button class="cat-pill" onclick="showChipList(${idx},'tags')">Tags (${tags.length})</button>
        <button class="cat-pill" onclick="showChipList(${idx},'chars')">Characters (${chars.length})</button>
        <button class="cat-pill" onclick="showChipList(${idx},'rels')">Relationships (${rels.length})</button>
      </div>
    </div>` : ""}
  </div>`;
}

function renderReading(main) {
  let fics = db.Fics.map((f, i) => ({ f, i }))
    .filter(x => x.f["Reading Status"] === "Reading" && matchQuery(x.f));
  if (activeChip === "Needs Update") fics = fics.filter(x => x.f["Needs Update"]);
  if (activeChip === "Favorites") fics = fics.filter(x => isFav(x.f["Favorite"]));
  let books = db.Books.map((b, i) => ({ b, i }))
    .filter(x => x.b["Exclusive Shelf"] === "currently-reading" && matchQuery(x.b));
  const fHtml = fics.length
    ? fics.slice(0, 3).map(x => readingCardHtml(x.f, x.i, "fic")).join("")
    : `<div class="card">No fics currently in Reading.</div>`;
  const bHtml = books.length
    ? books.slice(0, 2).map(x => readingCardHtml(x.b, x.i, "book")).join("")
    : `<div class="card">No books currently in Reading.</div>`;
  main.innerHTML = `<div><div class="sec-hdr"><span>Fics</span><span>${fics.length} Active</span></div>${fHtml}</div>
    <div><div class="sec-hdr"><span>Books</span><span>${books.length} Active</span></div>${bHtml}</div>`;
}

function renderStatusFics(main, status) {
  let list = db.Fics.map((f, i) => ({ f, i }))
    .filter(x => x.f["Reading Status"] === status && matchQuery(x.f));
  if (activeChip === "Favorites") list = list.filter(x => isFav(x.f["Favorite"]));
  if (activeChip === "Needs Update") list = list.filter(x => x.f["Needs Update"]);
  if (activeChip === "On Kobo") {
    list = list.filter(x => x.f["On Kobo"] === true || String(x.f["On Kobo"]).toUpperCase() === "TRUE");
  }
  if (activeChip === "Green W") list = list.filter(x => x.f["W"] === "Green");
  if (activeChip === "Green C") list = list.filter(x => x.f["C"] === "Green");
  main.innerHTML = list.length ? list.map(({ f, i }) => `<div class="card" onclick="openFicDetail(${i})">
    <div class="card-title">${isFav(f["Favorite"]) ? "&#9829; " : ""}${esc(f["Title"])}</div>
    <div class="card-sub">${esc(f["Author"])} &bull; ${esc(f["Ship"] || f["Fandom"])}</div>
    <div class="pill-row">
      ${f["Short Status"] ? `<span class="pill combo">${esc(f["Short Status"])}</span>` : ""}
      ${f["Words"] ? `<span class="pill">${fmtWords(f["Words"])}</span>` : ""}
      ${f["Kobo Pages"] ? `<span class="pill">${esc(f["Kobo Pages"])}p</span>` : ""}
      ${f["W"] ? `<span class="pill ${esc(f["W"])}">W: ${esc(f["W"])}</span>` : ""}
      ${f["C"] ? `<span class="pill ${esc(f["C"])}">C: ${esc(f["C"])}</span>` : ""}
    </div>
  </div>`).join("") : `<div class="card">No fics in ${status}.</div>`;
}

// Part 3A of 3 (Append right after Part 2)
function renderBooks(main) {
  let list = db.Books.map((b, i) => ({ b, i })).filter(x => matchQuery(x.b));
  if (activeChip === "to-read" || activeChip === "read") {
    list = list.filter(x => x.b["Exclusive Shelf"] === activeChip);
  } else if (activeChip === "On Kobo") {
    list = list.filter(x => x.b["On Kobo"]);
  }
  main.innerHTML = list.slice(0, 120).map(({ b, i }) => `<div class="card" onclick="openBookDetail(${i})">
    <div class="card-title">${esc(b["Title"])}</div>
    <div class="card-sub">${esc(b["Author"])} &bull; ${esc(b["Genre"] || "")}</div>
    <div class="pill-row">
      <span class="pill">${esc(b["Exclusive Shelf"] || "read")}</span>
      ${b["Number of Pages"] ? `<span class="pill">${esc(b["Number of Pages"])}p</span>` : ""}
    </div>
  </div>`).join("") || `<div class="card">No books found.</div>`;
}

function renderDown(main) {
  const list = db.Down.filter(d => matchQuery(d));
  main.innerHTML = list.map(d => `<div class="card">
    <div class="card-title">${esc(d["URL"])}</div>
    <div class="card-sub">Added: ${esc(d["Added At"] || "")}</div>
    <button class="btn-sm" onclick="removeDown('${esc(d["URL"])}')">Remove</button>
  </div>`).join("") || `<div class="card">Download queue (Down) is empty.</div>`;
}

function renderStats(main) {
  const rtd = db.Fics.filter(f => f["Reading Status"] === "RTD").length;
  const wip = db.Fics.filter(f => f["Reading Status"] === "WIP").length;
  const tbr = db.Fics.filter(f => f["Reading Status"] === "TBR").length;
  const words = db.Reading_Log.reduce((a, l) => a + (Number(l["Words Logged"]) || 0), 0);
  const booksRead = db.Books.filter(b => b["Exclusive Shelf"] === "read").length;
  main.innerHTML = `<div class="card"><div class="card-title">Library Summary</div>
    <div class="card-sub">Total Words Logged: ${words.toLocaleString()}</div>
    <div class="pill-row">
      <span class="pill">RTD Fics: ${rtd}</span>
      <span class="pill">WIP Fics: ${wip}</span>
      <span class="pill">TBR Fics: ${tbr}</span>
      <span class="pill">Books Read: ${booksRead}</span>
      <span class="pill">Log Entries: ${db.Reading_Log.length}</span>
    </div></div>`;
}

window.toggleCardDate = (el, pub, upd) => {
  const isUpd = el.dataset.mode === "upd";
  el.textContent = isUpd ? pub : "Upd " + upd;
  el.dataset.mode = isUpd ? "pub" : "upd";
};

window.toggleQuickPop = (e, pid) => {
  e.stopPropagation();
  document.querySelectorAll(".quick-pop").forEach(p => { if (p.id !== pid) p.classList.remove("open"); });
  $(pid).classList.toggle("open");
};

window.toggleChevDrawer = did => {
  document.querySelectorAll(".chev-drawer").forEach(d => { if (d.id !== did) d.classList.remove("open"); });
  $(did).classList.toggle("open");
};

window.closeAllMenus = e => {
  if (!e || !e.target.closest(".float-acts")) {
    document.querySelectorAll(".quick-pop").forEach(p => p.classList.remove("open"));
  }
  if (!e || (!e.target.closest("#navDrawer") && !e.target.closest("#btnMenuToggle"))) {
    $("navDrawer").classList.add("hidden");
  }
};

window.closeDrawer = () => $("navDrawer").classList.add("hidden");
window.openMenuTab = tab => {
  closeDrawer();
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  activeTab = tab;
  render();
};

window.toggleProfile = async () => {
  cfg.user = cfg.user === "taylor" ? "char" : "taylor";
  localStorage.setItem(LS_CFG, JSON.stringify(cfg));
  updateBadge();
  await syncAll();
};

window.showSummaryModal = idx => {
  const f = db.Fics[idx];
  openModal(`<h3>${esc(f["Title"])}</h3>
    <div class="card-sub">${esc(f["Author"])} &bull; ${esc(f["Fandom"] || "")}</div>
    <p style="font-size:12.5px;line-height:1.45;margin:8px 0 12px">${esc(f["Comments"] || "No summary saved.")}</p>
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn" onclick="closeModal()">Close</button>
      <button class="btn primary" onclick="openFicDetail(${idx})">Full Detail -&gt;</button>
    </div>`);
};

window.showChipList = (idx, kind) => {
  const f = db.Fics[idx];
  const map = { tags: ["Tags", f["Tags"]], chars: ["Characters", f["Characters"]], rels: ["Relationships", f["Relationships"]] };
  const items = String(map[kind][1] || "").split(",").map(s => s.trim()).filter(Boolean);
  openModal(`<h3>${map[kind][0]} (${items.length})</h3>
    <div class="card-sub">${esc(f["Title"])}</div>
    <div class="pill-row" style="margin:8px 0 12px">
      ${items.length ? items.map(x => `<span class="pill combo">${esc(x)}</span>`).join("") : "<span class='card-sub'>None listed</span>"}
    </div>
    <div class="pill-row" style="justify-content:flex-end">
      <button class="btn primary" onclick="closeModal()">Done</button>
    </div>`);
};

function openModal(html) { $("modalContent").innerHTML = html; $("modalBackdrop").classList.remove("hidden"); }
function closeModal() { $("modalBackdrop").classList.add("hidden"); }
$("modalBackdrop").addEventListener("click", e => { if (e.target.id === "modalBackdrop") closeModal(); });
// Part 3B of 3 (Append right after Part 3A)
function openSetup() {
  openModal(`<h3>App Setup</h3><br>
    <div class="field"><label>Web App URL</label><input id="cfgUrl" value="${esc(cfg.url)}"></div>
    <div class="field"><label>API Key</label><input id="cfgKey" type="password" value="${esc(cfg.key)}"></div>
    <div class="field"><label>Profile</label><select id="cfgUser">
      <option value="taylor" ${cfg.user === "taylor" ? "selected" : ""}>Taylor</option>
      <option value="char" ${cfg.user === "char" ? "selected" : ""}>Char</option>
    </select></div>
    <div class="pill-row"><button class="btn primary" onclick="saveSetup()">Save &amp; Sync</button>
    <button class="btn" onclick="closeModal()">Close</button></div>`);
}

window.saveSetup = async () => {
  cfg = { url: $("cfgUrl").value.trim(), key: $("cfgKey").value.trim(), user: $("cfgUser").value };
  localStorage.setItem(LS_CFG, JSON.stringify(cfg));
  closeModal();
  await syncAll();
};

function openQuickAdd() {
  openModal(`<h3>Quick Add</h3><br>
    <div class="field"><label>AO3 URL (adds to Down queue)</label>
      <input id="addUrl" placeholder="https://archiveofourown.org..."></div>
    <div class="pill-row"><button class="btn primary" onclick="submitDown()">Add to Down</button>
    <button class="btn" onclick="closeModal()">Cancel</button></div>`);
}

window.submitDown = async () => {
  const url = $("addUrl").value.trim();
  if (!url) return;
  const row = { "URL": url, "Added At": new Date().toISOString(), "For Char": false };
  db.Down.unshift(row);
  closeModal();
  await queueAction({ action: "upsert", tab: "Down", keyCol: "URL", row });
};

window.removeDown = async url => {
  db.Down = db.Down.filter(d => d["URL"] !== url);
  await queueAction({ action: "delete", tab: "Down", keyCol: "URL", keyVal: url });
};

window.openFicDetail = idx => {
  const f = db.Fics[idx];
  const ao3 = String(f["Identifiers"] || "").replace(/^url:/i, "");
  const quotes = db.Quotes.filter(q => q["Fic ID"] === f["Identifiers"]);
  const notes = db.Notes.filter(n => n["Fic ID"] === f["Identifiers"]);
  const isReading = f["Reading Status"] === "Reading";
  openModal(`<h3>${esc(f["Title"])}</h3>
    <div class="card-sub">${esc(f["Author"])} &bull; ${esc(f["Ship"] || f["Fandom"])}</div>
    <div class="pill-row" style="margin:8px 0">
      <button class="pill ${esc(f["W"])}" onclick="cycleGrade(${idx},'W')">W: ${esc(f["W"] || "Set")}</button>
      <button class="pill ${esc(f["C"])}" onclick="cycleGrade(${idx},'C')">C: ${esc(f["C"] || "Set")}</button>
      <button class="pill" onclick="toggleFlag(${idx},'Favorite')">${isFav(f["Favorite"]) ? "&#9829; Fav" : "&#9825; Fav"}</button>
      <button class="pill" onclick="toggleFlag(${idx},'Needs Update')">${f["Needs Update"] ? "&#9733; Update" : "&#9734; Update"}</button>
    </div>
    <div class="pill-row" style="margin:8px 0">
      ${isReading
        ? `<button class="btn primary" onclick="promptFinish(${idx})">Finished</button>`
        : `<button class="btn primary" onclick="promptStart(${idx})">Start Reading</button>`}
      ${ao3 ? `<a class="btn" href="${esc(ao3)}" target="_blank">Open AO3</a>` : ""}
      ${cfg.user === "taylor" ? `<button class="btn" onclick="sendChar(${idx})">Send to Char</button>` : ""}
    </div>
    <p style="font-size:12.5px;margin:8px 0;color:var(--muted)">${esc(f["Comments"] || "")}</p>
    <div class="pill-row" style="margin:8px 0">
      <button class="btn-sm" onclick="addQuote(${idx},'fic')">+ Quote (${quotes.length})</button>
      <button class="btn-sm" onclick="addNote(${idx},'fic')">+ Note (${notes.length})</button>
      <button class="btn-sm" onclick="closeModal()">Close</button>
    </div>
    ${quotes.map(q => `<div class="card" style="margin-top:6px"><small>${esc(q["Page or Chapter"])}</small><p>${esc(q["Quote"])}</p></div>`).join("")}
    ${notes.map(n => `<div class="card" style="margin-top:6px"><p>${esc(n["Note"])}</p></div>`).join("")}`);
};

window.cycleGrade = async (idx, col) => {
  const order = ["", "Green", "Yellow", "Red"];
  const f = db.Fics[idx];
  f[col] = order[(order.indexOf(f[col] || "") + 1) % order.length];
  openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f["Identifiers"], [col]: f[col] } });
};

window.toggleFlag = async (idx, col) => {
  const f = db.Fics[idx];
  f[col] = f[col] ? "" : "Yes";
  openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: { Identifiers: f["Identifiers"], [col]: f[col] } });
};

window.promptStart = idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const est = f["Kobo Pages"] || Math.round((Number(f["Words"]) || 0) / 150) || "";
  openModal(`<h3>Start: ${esc(f["Title"])}</h3><br>
    <div class="field"><label>Date Started</label><input id="stDate" type="date" value="${today}"></div>
    <div class="field"><label>Kobo Physical Pages</label><input id="stPages" type="number" value="${esc(est)}"></div>
    <div class="field"><label>Read Mode</label><select id="stMode">
      <option value="">First Read</option><option value="Update">Update</option><option value="Reread">Reread</option>
    </select></div>
    <button class="btn primary" onclick="confirmStart(${idx})">Confirm Start</button>`);
};
// Part 3C of 3 (Append right after Part 3B)
window.confirmStart = async idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  Object.assign(f, { "Reading Status": "Reading", "On Kobo": true,
    "Kobo Pages": Number($("stPages").value) || f["Kobo Pages"],
    "Date Started": $("stDate").value || today, "Read Mode": $("stMode").value });
  closeModal();
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: f });
};

window.promptFinish = idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const stVal = String(f["Date Started"] || "").slice(0, 10) || today;
  openModal(`<h3>Finish: ${esc(f["Title"])}</h3><br>
    <div class="field"><label>Date Started</label><input id="finStartDate" type="date" value="${esc(stVal)}"></div>
    <div class="field"><label>Date Finished</label><input id="finDate" type="date" value="${today}"></div>
    <div class="field"><label>Pages Read</label><input id="finPages" type="number" value="${esc(f["Kobo Pages"] || "")}"></div>
    <div class="field"><label>Chapters Read</label><input id="finChaps" value="${esc(f["Chapters"] || "")}"></div>
    <button class="btn primary" onclick="confirmFinish(${idx})">Save Log</button>`);
};

window.confirmFinish = async idx => {
  const f = db.Fics[idx];
  const now = new Date();
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const ldate = $("finDate").value || today;
  const sdate = $("finStartDate").value || ldate;
  const pRead = Number($("finPages").value) || Number(f["Kobo Pages"]) || 0;
  const kTot = Number(f["Kobo Pages"]) || pRead || 1;
  const wTot = Number(f["Words"]) || 0;
  const wLog = Math.round((pRead / kTot) * wTot) || wTot;
  const nextSt = String(f["Short Status"] || "").includes("\u2705") ? "RTD" : "WIP";
  const log = { "Log ID": "LOG-" + Date.now(), "Fic ID": f["Identifiers"], "Type": "Fic",
    "Date Started": sdate, "Date Finished": ldate, "Words Logged": wLog,
    "Pages Read": pRead, "Chapters Read": $("finChaps").value,
    "Timestamp UTC": now.toISOString(), "Local Date": ldate };
  db.Reading_Log.unshift(log);
  Object.assign(f, { "Reading Status": nextSt, "Needs Update": "", "Date Started": "", "Read Mode": "" });
  closeModal();
  await queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: log });
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: f });
};

window.finishBook = async idx => {
  const b = db.Books[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  b["Exclusive Shelf"] = "read";
  b["Date Read"] = today;
  await queueAction({ action: "upsert", tab: "Books", keyCol: "Book Id", row: b });
};

window.sendChar = async idx => {
  const f = db.Fics[idx];
  f["Rec for Char"] = "Sent";
  openFicDetail(idx);
  await queueAction({ action: "sendToChar", fic: f });
};

window.addQuote = async (idx, kind = "fic") => {
  const txt = prompt("Enter quote:");
  if (!txt) return;
  const pg = prompt("Page or Chapter:") || "";
  const isB = kind === "book";
  const item = isB ? db.Books[idx] : db.Fics[idx];
  const row = { "Quote ID": "Q-" + Date.now(),
    "Fic ID": isB ? "" : item["Identifiers"], "Book ID": isB ? item["Book Id"] : "",
    "Quote": txt, "Page or Chapter": pg, "Date Added": new Date().toISOString() };
  db.Quotes.unshift(row);
  if (!isB) openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Quotes", keyCol: "Quote ID", row });
};

window.addNote = async (idx, kind = "fic") => {
  const txt = prompt("Enter note:");
  if (!txt) return;
  const isB = kind === "book";
  const item = isB ? db.Books[idx] : db.Fics[idx];
  const row = { "Note ID": "N-" + Date.now(),
    "Fic ID": isB ? "" : item["Identifiers"], "Book ID": isB ? item["Book Id"] : "",
    "Date": new Date().toISOString(), "Note": txt };
  db.Notes.unshift(row);
  if (!isB) openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Notes", keyCol: "Note ID", row });
};

window.openBookDetail = idx => {
  const b = db.Books[idx];
  openModal(`<h3>${esc(b["Title"])}</h3><div class="card-sub">${esc(b["Author"])}</div>
    <p style="margin:8px 0">Shelf: ${esc(b["Exclusive Shelf"])} &bull; Pages: ${esc(b["Number of Pages"])}</p>
    <button class="btn" onclick="closeModal()">Close</button>`);
};

document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  btn.classList.add("active");
  activeTab = btn.dataset.tab;
  filterOpen = activeTab !== "reading";
  render();
}));
$("searchInput").addEventListener("input", e => { searchQuery = e.target.value; render(); });
$("btnSearchToggle").addEventListener("click", () => {
  filterOpen = !filterOpen;
  render();
  if (filterOpen) $("searchInput").focus();
});
$("btnFilterToggle").addEventListener("click", () => { filterOpen = !filterOpen; render(); });
$("btnMenuToggle").addEventListener("click", e => { e.stopPropagation(); $("navDrawer").classList.toggle("hidden"); });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
updateBadge();
render();
if (cfg.url && cfg.key) syncAll();
