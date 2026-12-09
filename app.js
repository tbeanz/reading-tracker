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

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function saveLocal() {
  localStorage.setItem(LS_DATA, JSON.stringify(db));
  localStorage.setItem(LS_OUTBOX, JSON.stringify(outbox));
  updateBadge();
}

function updateBadge() {
  const b = $("syncBadge");
  if (!cfg.url || !cfg.key) { b.textContent = "Needs Setup"; b.className = "badge warn"; }
  else if (outbox.length) { b.textContent = outbox.length + " Pending"; b.className = "badge warn"; }
  else { b.textContent = "Synced"; b.className = "badge ok"; }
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
    const item = outbox[0];
    try {
      const res = await fetch(cfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(item)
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
function renderChips() {
  const row = $("chipRow");
  const sets = {
    reading: ["ALL", "Needs Update", "Favorites"],
    fics: ["ALL", "TBR", "WIP", "RTD", "DNF", "On Kobo", "Needs Update"],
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
  const hay = Object.values(obj).join(" ").toLowerCase();
  return hay.includes(searchQuery.toLowerCase());
}

function render() {
  renderChips();
  const main = $("mainView");
  if (activeTab === "reading") return renderReading(main);
  if (activeTab === "fics") return renderFics(main);
  if (activeTab === "books") return renderBooks(main);
  if (activeTab === "down") return renderDown(main);
  if (activeTab === "stats") return renderStats(main);
}

function ficCardHtml(f, idx) {
  const fav = String(f["Favorite"]).toLowerCase() === "yes" || f["Favorite"] === true ? "♥ " : "";
  const wPill = f["W"] ? `<span class="pill ${esc(f["W"])}">W: ${esc(f["W"])}</span>` : "";
  const cPill = f["C"] ? `<span class="pill ${esc(f["C"])}">C: ${esc(f["C"])}</span>` : "";
  const upd = f["Needs Update"] ? `<span class="pill Yellow">Update</span>` : "";
  const kobo = f["On Kobo"] === true || String(f["On Kobo"]).toUpperCase() === "TRUE"
    ? `<span class="pill">Kobo</span>` : "";
  return `<div class="card" onclick="openFicDetail(${idx})">
    <div class="card-title">${fav}${esc(f["Title"])}</div>
    <div class="card-sub">${esc(f["Author"])} • ${esc(f["Ship"] || f["Fandom"])}</div>
    <div class="pill-row">
      <span class="pill">${esc(f["Reading Status"] || "TBR")}</span>
      ${f["Timing"] ? `<span class="pill">${esc(f["Timing"])}</span>` : ""}
      ${f["Words"] ? `<span class="pill">${Number(f["Words"]).toLocaleString()}w</span>` : ""}
      ${kobo}${upd}${wPill}${cPill}
    </div>
  </div>`;
}

let readingSearchOpen = false;
function fmtWords(w) {
  const n = Number(w) || 0;
  if (!n) return "";
  if (n < 1000) return n + "w";
  const r = Math.round(n / 100) / 10;
  return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + "k";
}

function renderReading(main) {
  $("filterBar").classList.toggle("hidden", !readingSearchOpen);
  $("btnSearchToggle").classList.remove("hidden");
  let list = db.Fics.map((f, i) => ({ f, i }))
    .filter(x => x.f["Reading Status"] === "Reading" && matchQuery(x.f));
  main.innerHTML = list.length ? list.map(({ f, i }) => {
    const fav = f["Favorite"] ? " &#9829;" : "";
    const mode = f["Read Mode"] ? `<span class="pill">${esc(f["Read Mode"])}</span>` : "";
    const r1 = [String(f["Date Published"] || "").slice(0, 10), f["Timing"],
      f["Short Status"], f["Rated"]].filter(Boolean)
      .map(v => `<span class="pill">${esc(v)}</span>`).join("");
    const r2 = [fmtWords(f["Words"]), f["Kobo Pages"] ? f["Kobo Pages"] + "p" : "",
      f["Ship"]].filter(Boolean)
      .map(v => `<span class="pill">${esc(v)}</span>`).join("");
    const st = String(f["Date Started"] || "").slice(0, 10);
    return `<div class="card" onclick="openFicDetail(${i})">
      <div class="card-head">
        <div><div class="card-title-lg">${esc(f["Title"])}</div>
          <div class="card-author">${esc(f["Author"])}</div></div>
        <div class="pill-row">${mode}${fav}</div>
      </div>
      <div class="meta-row">${r1}</div>
      <div class="meta-row">${r2}</div>
      <div class="read-foot" onclick="event.stopPropagation()">
        <span class="read-started">${st ? "Started: " + esc(st) : ""}</span>
        <div class="read-btns">
          <button class="btn-sm primary" onclick="promptFinish(${i})">Finish</button>
          <button class="btn-sm" onclick="addQuoteOrNote(${i})">+ Quote / Note</button>
        </div>
      </div>
    </div>`;
  }).join("") : `<div class="card">Nothing currently in Reading.</div>`;
}

window.addQuoteOrNote = idx => {
  openModal(`<h3>Add to Fic</h3><br><div class="pill-row">
    <button class="btn primary" onclick="closeModal();addQuote(${idx})">+ Quote</button>
    <button class="btn" onclick="closeModal();addNote(${idx})">+ Note</button>
    <button class="btn" onclick="closeModal()">Cancel</button>
  </div>`);
};

function renderFics(main) {
  let list = db.Fics.map((f, i) => ({ f, i })).filter(x => matchQuery(x.f));
  if (["TBR", "WIP", "RTD", "DNF"].includes(activeChip)) {
    list = list.filter(x => x.f["Reading Status"] === activeChip);
  } else if (activeChip === "On Kobo") {
    list = list.filter(x => x.f["On Kobo"] === true || String(x.f["On Kobo"]).toUpperCase() === "TRUE");
  } else if (activeChip === "Needs Update") {
    list = list.filter(x => x.f["Needs Update"]);
  }
  main.innerHTML = list.length ? list.map(x => ficCardHtml(x.f, x.i)).join("")
    : `<div class="card">No fics match this filter.</div>`;
}

function renderBooks(main) {
  let list = db.Books.map((b, i) => ({ b, i })).filter(x => matchQuery(x.b));
  if (activeChip === "to-read" || activeChip === "read") {
    list = list.filter(x => x.b["Exclusive Shelf"] === activeChip);
  } else if (activeChip === "On Kobo") {
    list = list.filter(x => x.b["On Kobo"]);
  }
  main.innerHTML = list.slice(0, 120).map(({ b, i }) => `<div class="card" onclick="openBookDetail(${i})">
    <div class="card-title">${esc(b["Title"])}</div>
    <div class="card-sub">${esc(b["Author"])} • ${esc(b["Genre"] || "")}</div>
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
function openModal(html) {
  $("modalContent").innerHTML = html;
  $("modalBackdrop").classList.remove("hidden");
}
function closeModal() { $("modalBackdrop").classList.add("hidden"); }
$("modalBackdrop").addEventListener("click", e => {
  if (e.target.id === "modalBackdrop") closeModal();
});

function openSetup() {
  openModal(`<h3>App Setup</h3><br>
    <div class="field"><label>Web App URL</label>
      <input id="cfgUrl" value="${esc(cfg.url)}" placeholder="https://google.com..."></div>
    <div class="field"><label>API Key</label>
      <input id="cfgKey" type="password" value="${esc(cfg.key)}"></div>
    <div class="field"><label>Profile</label>
      <select id="cfgUser">
        <option value="taylor" ${cfg.user === "taylor" ? "selected" : ""}>Taylor</option>
        <option value="char" ${cfg.user === "char" ? "selected" : ""}>Char</option>
      </select></div>
    <div class="pill-row">
      <button class="btn primary" onclick="saveSetup()">Save & Sync</button>
      <button class="btn" onclick="closeModal()">Close</button>
    </div>`);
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
    <div class="pill-row">
      <button class="btn primary" onclick="submitDown()">Add to Down</button>
      <button class="btn" onclick="closeModal()">Cancel</button>
    </div>`);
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
    <div class="card-sub">${esc(f["Author"])} • ${esc(f["Ship"] || f["Fandom"])}</div>
    <div class="pill-row" style="margin:8px 0">
      <button class="pill ${esc(f["W"])}" onclick="cycleGrade(${idx},'W')">W: ${esc(f["W"] || "Set")}</button>
      <button class="pill ${esc(f["C"])}" onclick="cycleGrade(${idx},'C')">C: ${esc(f["C"] || "Set")}</button>
      <button class="pill" onclick="toggleFlag(${idx},'Favorite')">${f["Favorite"] ? "♥ Fav" : "♡ Fav"}</button>
      <button class="pill" onclick="toggleFlag(${idx},'Needs Update')">${f["Needs Update"] ? "★ Update" : "☆ Update"}</button>
    </div>
    <div class="pill-row" style="margin:8px 0">
      ${isReading
        ? `<button class="btn primary" onclick="promptFinish(${idx})">Finished</button>`
        : `<button class="btn primary" onclick="promptStart(${idx})">Start Reading</button>`}
      ${ao3 ? `<a class="btn" href="${esc(ao3)}" target="_blank">Open AO3</a>` : ""}
      ${cfg.user === "taylor" ? `<button class="btn" onclick="sendChar(${idx})">Send to Char</button>` : ""}
    </div>
    <p style="font-size:13px;margin:8px 0;color:var(--muted)">${esc(f["Comments"] || "")}</p>
    <div class="pill-row" style="margin:8px 0">
      <button class="btn-sm" onclick="addQuote(${idx})">+ Quote (${quotes.length})</button>
      <button class="btn-sm" onclick="addNote(${idx})">+ Note (${notes.length})</button>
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
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers",
    row: { Identifiers: f["Identifiers"], [col]: f[col] } });
};

window.toggleFlag = async (idx, col) => {
  const f = db.Fics[idx];
  f[col] = f[col] ? "" : "Yes";
  openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers",
    row: { Identifiers: f["Identifiers"], [col]: f[col] } });
};

window.promptStart = idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const est = f["Kobo Pages"] || Math.round((Number(f["Words"]) || 0) / 150) || "";
  openModal(`<h3>Start: ${esc(f["Title"])}</h3><br>
    <div class="field"><label>Date Started</label>
      <input id="stDate" type="date" value="${today}"></div>
    <div class="field"><label>Kobo Physical Pages</label>
      <input id="stPages" type="number" value="${esc(est)}"></div>
    <div class="field"><label>Read Mode</label>
      <select id="stMode">
        <option value="">First Read</option>
        <option value="Update">Update</option>
        <option value="Reread">Reread</option>
      </select></div>
    <button class="btn primary" onclick="confirmStart(${idx})">Confirm Start</button>`);
};

window.confirmStart = async idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const chosenDate = $("stDate").value || today;
  Object.assign(f, { "Reading Status": "Reading", "On Kobo": true,
    "Kobo Pages": Number($("stPages").value) || f["Kobo Pages"],
    "Date Started": chosenDate, "Read Mode": $("stMode").value });
  closeModal();
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: f });
};

window.promptFinish = idx => {
  const f = db.Fics[idx];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const stVal = String(f["Date Started"] || "").slice(0, 10) || today;
  openModal(`<h3>Finish: ${esc(f["Title"])}</h3><br>
    <div class="field"><label>Date Started</label>
      <input id="finStartDate" type="date" value="${esc(stVal)}"></div>
    <div class="field"><label>Date Finished</label>
      <input id="finDate" type="date" value="${today}"></div>
    <div class="field"><label>Pages Read This Session</label>
      <input id="finPages" type="number" value="${esc(f["Kobo Pages"] || "")}"></div>
    <div class="field"><label>Chapters Read (e.g. 1-12)</label>
      <input id="finChaps" value="${esc(f["Chapters"] || "")}"></div>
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
  const done = String(f["Short Status"] || "").includes("\u2705");
  const nextSt = done ? "RTD" : "WIP";
  const log = { "Log ID": "LOG-" + Date.now(), "Fic ID": f["Identifiers"], "Type": "Fic",
    "Date Started": sdate, "Date Finished": ldate,
    "Words Logged": wLog, "Pages Read": pRead, "Chapters Read": $("finChaps").value,
    "Timestamp UTC": now.toISOString(), "Local Date": ldate };
  db.Reading_Log.unshift(log);
  Object.assign(f, { "Reading Status": nextSt, "Needs Update": "",
    "Date Started": "", "Read Mode": "" });
  closeModal();
  await queueAction({ action: "upsert", tab: "Reading_Log", keyCol: "Log ID", row: log });
  await queueAction({ action: "upsert", tab: "Fics", keyCol: "Identifiers", row: f });
};

window.sendChar = async idx => {
  const f = db.Fics[idx];
  f["Rec for Char"] = "Sent";
  openFicDetail(idx);
  await queueAction({ action: "sendToChar", fic: f });
};

window.addQuote = async idx => {
  const txt = prompt("Enter quote:");
  if (!txt) return;
  const pg = prompt("Page or Chapter:") || "";
  const f = db.Fics[idx];
  const row = { "Quote ID": "Q-" + Date.now(), "Fic ID": f["Identifiers"],
    "Quote": txt, "Page or Chapter": pg, "Date Added": new Date().toISOString() };
  db.Quotes.unshift(row);
  openFicDetail(idx);
  await queueAction({ action: "upsert", tab: "Quotes", keyCol: "Quote ID", row });
};

window.addNote = async idx => {
  const txt = prompt("Enter note:");
  if (!txt) return;
  const f = db.Fics[idx];
  const row = { "Note ID": "N-" + Date.now(), "Fic ID": f["Identifiers"],
    "Date": new Date().toISOString(), "Note": txt };
  db.Notes.unshift(row);
  openFicDetail(idx);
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
  activeTab = btn.dataset.tab; $("filterBar").classList.toggle("hidden", activeTab === "reading" && !readingSearchOpen); $("btnSearchToggle").classList.toggle("hidden", activeTab !== "reading");
  render();
}));
$("searchInput").addEventListener("input", e => { searchQuery = e.target.value; render(); });
$("btnSync").addEventListener("click", syncAll); $("btnSearchToggle").addEventListener("click", () => { readingSearchOpen = !readingSearchOpen; $("filterBar").classList.toggle("hidden", !readingSearchOpen); });
$("btnQuickAdd").addEventListener("click", openQuickAdd);
$("btnSettings").addEventListener("click", openSetup);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
updateBadge();
render();
if (cfg.url && cfg.key) syncAll();