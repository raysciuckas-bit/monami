/* =====================================================================
   Knowledge Center: Mon Ami processes and SOPs
   Everyone on the Mon Ami Users list can read published documents.
   Admins, and users with Edit access, write and upload them and set up menus.
   Only Admins delete.
   knowledgeMenus: {name, parentId}, any number of tiers
   knowledge: {title, menuId, status, ownerId, summary, body (safe HTML),
               attachments and images:[{id,name,size,storagePath|dataUrl}],
               createdAt, updatedAt, updatedByName}
   Pictures in the text are stored as files; the body only holds <img data-file="id">.
   Note, Warning and Example boxes are <div data-callout="note">; css/app.css adds the title, icon and colors.
   ===================================================================== */
const KC_STATUS = ["Published", "Draft"], KC_MAX_MB = 25;

/* Uses the per-section access set on Mon Ami Users where the app has it; otherwise only Admins write. */
const kcCanEdit = () => AUTH.canEdit ? AUTH.canEdit("knowledge") : AUTH.isAdmin();
const kcCanDelete = () => AUTH.canDelete ? AUTH.canDelete() : AUTH.isAdmin();
if (typeof KIND_SECTION !== "undefined") KIND_SECTION.article = "knowledge";   // search results and full views follow that access too

/* ---------------- Safe HTML ----------------
   Text pasted from Word, Google Docs or the web is reduced to plain formatting.
   Runs on paste, on save and again before display, so nothing else can get through. */
const KC_TAGS = { H1: "h2", H2: "h2", H3: "h3", H4: "h3", H5: "h3", H6: "h3", P: "p", UL: "ul", OL: "ol", LI: "li", B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", BLOCKQUOTE: "blockquote", TABLE: "table", THEAD: "thead", TBODY: "tbody", TR: "tr", TH: "th", TD: "td", A: "a" };
const KC_CALLOUTS = { note: "Note", warning: "Warning", example: "Example" };
const KC_DROP = new Set(["SCRIPT", "STYLE", "HEAD", "TITLE", "META", "LINK", "TEMPLATE", "IFRAME", "OBJECT", "SVG", "MATH", "NOSCRIPT", "TEXTAREA", "SELECT", "BUTTON"]);
const KC_BLOCKS = "p,div,ul,ol,table,h1,h2,h3,h4,h5,h6,blockquote";
function kcClean(html, show) {   // show: include the address of pictures, for display only
  const walk = node => [...node.childNodes].map(n => {
    if (n.nodeType === 3) return esc(n.nodeValue);
    if (n.nodeType !== 1 || KC_DROP.has(n.tagName.toUpperCase())) return "";
    if (n.tagName === "BR") return "<br>";
    if (n.tagName === "IMG") {
      const id = n.getAttribute("data-file") || ""; if (!/^\w+$/.test(id)) return "";
      return `<img data-file="${id}" alt="${esc(n.getAttribute("alt") || "")}"${show && KC_URLS.get(id) ? ` src="${esc(KC_URLS.get(id).url)}"` : ""}>`;
    }
    if (n.tagName === "DIV" && KC_CALLOUTS[n.getAttribute("data-callout")]) {
      const inner = walk(n); if (!inner.trim()) return "";
      return `<div data-callout="${n.getAttribute("data-callout")}">${n.querySelector(KC_BLOCKS) ? inner : `<p>${inner}</p>`}</div>`;
    }
    let inner = walk(n), tag = KC_TAGS[n.tagName];
    const weight = n.style?.fontWeight || "";
    // Google Docs wraps everything in <b style="font-weight:normal"> and marks bold with spans.
    if (tag === "strong" && /^(normal|[1-4]00)$/.test(weight)) tag = null;
    if (n.tagName === "SPAN" && /^(bold|[6-9]00)$/.test(weight) && inner.trim()) tag = "strong";
    if (n.tagName === "DIV" && !n.querySelector(KC_BLOCKS)) tag = "p";
    if (!tag) return inner;
    if (tag === "a") {
      const href = (n.getAttribute("href") || "").trim();
      return /^(https?:\/\/|mailto:)/i.test(href) ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner;
    }
    const start = tag === "ol" ? parseInt(n.getAttribute("start"), 10) : 0;
    const span = tag === "td" || tag === "th" ? ["colspan", "rowspan"].map(a => { const v = parseInt(n.getAttribute(a), 10); return v > 1 ? ` ${a}="${v}"` : ""; }).join("") : "";
    const type = tag === "ol" && /^[aAiI]$/.test(n.getAttribute("type") || "") ? ` type="${n.getAttribute("type")}"` : "";
    const cont = tag === "ol" && n.hasAttribute("data-cont") ? ` data-cont="1"` : "";   // carries on from the steps before it
    return `<${tag}${type}${cont}${start > 1 ? ` start="${start}"` : ""}${span}>${tag === "table" ? kcColgroup(n) : ""}${inner}</${tag}>`;
  }).join("");
  return walk(new DOMParser().parseFromString(String(html || ""), "text/html").body);
}
/* Column widths set in the edit screen (percentages only; widths from Word are left to the page). */
function kcColgroup(table) {
  const w = [...table.children].filter(c => c.tagName === "COLGROUP").flatMap(g => [...g.children]).map(c => (c.style.width.match(/^(\d{1,3}(?:\.\d+)?)%$/) || [])[1]);
  return w.length && w.length <= 30 && w.every(Boolean) ? `<colgroup>${w.map(x => `<col style="width:${x}%">`).join("")}</colgroup>` : "";
}
const kcText = html => new DOMParser().parseFromString(String(html || "").replace(/<(\/(p|h2|h3|li|td|th|tr|blockquote)|br)>/g, " $&"), "text/html").body.textContent.replace(/\s+/g, " ").trim();

/* Stored files open through links that expire after an hour, so they are looked up when needed. */
const KC_URLS = new Map();   // file id -> {url, at}
async function kcFileUrl(f) {
  if (f.dataUrl) return f.dataUrl;
  const hit = KC_URLS.get(f.id); if (hit && Date.now() - hit.at < 50 * 60000) return hit.url;
  const url = await DB.backend.fileUrl(f.storagePath); if (url) KC_URLS.set(f.id, { url, at: Date.now() });
  return url;
}
function kcShowFiles(files) {
  (files || []).forEach(async f => {
    const known = KC_URLS.get(f.id), url = await kcFileUrl(f); if (!url) return;
    if (f.dataUrl) KC_URLS.set(f.id, { url, at: Infinity });
    if (known?.url !== url) document.querySelectorAll(`[data-file="${f.id}"]`).forEach(el => { el.src = url; });
  });
}

/* ---------------- Menus (any number of tiers) ---------------- */
const kcMenu = id => DB.get("knowledgeMenus", id);
const kcByName = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" });
const kcSubs = id => DB.where("knowledgeMenus", m => id ? m.parentId === id : !kcMenu(m.parentId)).sort(kcByName);
/* A menu and everything beneath it. */
function kcBranch(id) { const out = new Set([id]); for (const x of out) DB.where("knowledgeMenus", m => m.parentId === x).forEach(m => out.add(m.id)); return out; }
function kcPath(id) { const out = [], seen = new Set(); for (let m = kcMenu(id); m && !seen.has(m.id); m = kcMenu(m.parentId)) { seen.add(m.id); out.unshift(m.name); } return out; }
const kcPathText = id => kcPath(id).join(" › ") || "Not in a menu";
function kcMenuOptions(skip) { const out = [], walk = id => kcSubs(id).forEach(m => { if (skip?.has(m.id)) return; out.push([m.id, kcPathText(m.id)]); walk(m.id); }); walk(null); return out; }
async function kcSaveMenu(name, parentId, id) {
  name = String(name || "").trim(); if (!name) { toast("Enter a menu name"); return null; }
  if (kcSubs(parentId || null).some(m => m.id !== id && norm(m.name) === norm(name))) { toast(`There's already a menu called ${name} there`); return null; }
  const cur = id && kcMenu(id), prev = cur && { ...cur }, row = { id: id || uid("menu"), name, parentId: parentId || null };
  try { await DB.appendMany("knowledgeMenus", [row]); return row.id; }
  catch (e) {
    console.error(e); toast("Couldn't save the menu: " + (e.message || e));
    if (prev) Object.assign(kcMenu(id), prev); else { DB.data.knowledgeMenus = DB.data.knowledgeMenus.filter(m => m.id !== row.id); DB.reindex(); }
    return null;
  }
}
function kcEditMenu(id, parentId) {
  if (!kcCanEdit()) return;
  const m = id ? kcMenu(id) : { parentId }; if (!m) return;
  openForm(id ? "Edit Menu" : "Add Menu", [{ k: "name", label: "Menu name", value: m.name },
    { k: "parentId", label: "Goes under", type: "select", options: [["", "Top level"], ...kcMenuOptions(id && kcBranch(id))], value: m.parentId }],
    async v => { const saved = await kcSaveMenu(v.name, v.parentId, id); if (!saved) return false; kcOpenTo(saved); if (KC_ED) kcFillMenus(document.getElementById("kc-menu").value); }, { cols: 1 });
}
async function kcDeleteMenu(id) {
  const m = kcMenu(id); if (!m || !kcCanDelete()) return;
  if (kcSubs(id).length || DB.where("knowledge", a => a.menuId === id).length) return toast("Move or delete its documents and submenus first");
  if (!confirm(`Delete the menu "${m.name}"?`)) return;
  await DB.remove("knowledgeMenus", id); setF("knowledge", "menu", m.parentId || "");
}
const kcOpen = new Set();   // menus expanded in the sidebar
function kcOpenTo(id) { const seen = new Set(); for (let m = kcMenu(kcMenu(id)?.parentId); m && !seen.has(m.id); m = kcMenu(m.parentId)) { seen.add(m.id); kcOpen.add(m.id); } }
/* Clicking a menu shows everything under it; clicking it again folds it away. */
function kcPick(id) {
  if (!leaveEditor()) return;
  if (kcOpen.has(id) && state.page === "knowledge" && F("knowledge").menu === id && !F("knowledge").q && !state.full) return kcToggle(id);
  kcOpen.add(id); navTo("knowledge", { menu: id });
}
function kcOpenDoc(id) { if (!leaveEditor()) return; state.f.knowledge = {}; openFull("article", id); }   // from the sidebar
function kcToggle(id) { kcOpen.has(id) ? kcOpen.delete(id) : kcOpen.add(id); render(); }
/* Opening a document from a search also shows where it sits in the sidebar. */
function kcShowInMenu(id) {
  const a = DB.get("knowledge", id); if (!a) return;
  const m = kcMenu(a.menuId); if (m) kcOpenTo(m.id); kcOpen.add(m ? m.id : "none");
  state.page = "knowledge"; state.navOpen = { ...state.navOpen, knowledge: true };
  if (!F("knowledge").q) state.f.knowledge = { menu: m ? m.id : "none" };   // keep search results to come back to
}

/* ---------------- Sidebar: Knowledge Center with its menus, submenus and documents beneath ---------------- */
const kcNavOpen = () => state.navOpen?.knowledge ?? state.page === "knowledge";
function kcNavClick() {
  const home = state.page === "knowledge" && !F("knowledge").menu && !F("knowledge").q && !state.full && !KC_ED;
  if (home && state.sidebarOpen) return setState({ navOpen: { ...state.navOpen, knowledge: !kcNavOpen() } });   // a second click folds the menus away
  if (!leaveEditor()) return;
  state.navOpen = { ...state.navOpen, knowledge: true }; state.sidebarOpen = true; navTo("knowledge", {});
}
function kcNav(n) {
  const here = state.page === "knowledge", open = kcNavOpen(), f = F("knowledge");
  const article = here && state.full?.kind === "article" ? DB.get("knowledge", state.full.id) : null;
  const sel = !here ? null : article ? article.id : f.q ? null : f.menu || null;
  const row = (id, name, depth, subs) => `<div class="kc-node ${sel === id ? "on" : ""}" style="padding-left:${24 + Math.min(depth, 6) * 13}px">
    ${subs ? `<button class="kc-caret" aria-label="${kcOpen.has(id) ? "Collapse" : "Expand"} ${esc(name)}" aria-expanded="${kcOpen.has(id)}" onclick="kcToggle('${esc(id)}')"><span class="${kcOpen.has(id) ? "open" : ""}">${icon("chevR")}</span></button>` : `<span class="kc-caret"></span>`}
    <button class="kc-name" onclick="kcPick('${esc(id)}')">${esc(name)}</button></div>`;
  const docs = new Map(); kcVisible().forEach(a => { const k = kcMenu(a.menuId) ? a.menuId : "none"; docs.set(k, [...(docs.get(k) || []), a]); });
  const leaves = (id, depth) => (docs.get(id) || []).sort((a, b) => kcByName({ name: a.title }, { name: b.title })).map(a => `<div class="kc-node doc ${sel === a.id ? "on" : ""}" style="padding-left:${24 + Math.min(depth, 6) * 13}px">
    <span class="kc-caret"></span><button class="kc-name" onclick="kcOpenDoc('${esc(a.id)}')">${esc(a.title)}${a.status === "Draft" ? " (draft)" : ""}</button></div>`).join("");
  const walk = (id, depth) => kcSubs(id).map(m => row(m.id, m.name, depth, kcSubs(m.id).length || docs.has(m.id)) + (kcOpen.has(m.id) ? walk(m.id, depth + 1) + leaves(m.id, depth + 1) : "")).join("");
  return `<button class="nav-btn ${here && !sel ? "active" : ""}" onclick="kcNavClick()" title="${esc(n.label)}" aria-expanded="${open}">${icon(n.icon)}<span class="nav-label">${esc(n.label)}</span><span class="nav-caret ${open ? "open" : ""}">${icon("chevR", "ico sm")}</span></button>
    ${open && state.sidebarOpen ? `<div class="kc-tree">${walk(null, 0)}${docs.has("none") ? row("none", "Not in a menu", 0, true) + (kcOpen.has("none") ? leaves("none", 1) : "") : ""}</div>` : ""}`;
}

/* ---------------- Finding documents ---------------- */
const kcVisible = () => DB.where("knowledge", a => a.status !== "Draft" || kcCanEdit());
function kcMatches(a, q) {
  const hay = norm([a.title, a.summary, kcPathText(a.menuId), REL.user(a.ownerId)?.name, (a.attachments || []).map(f => f.name).join(" "), kcText(a.body)].join(" "));
  return norm(q).split(" ").every(w => hay.includes(w));
}
function kcList() {
  const f = F("knowledge"), all = kcVisible(), menu = f.menu && f.menu !== "none" ? kcMenu(f.menu) : null;
  if (!f.q && !menu && f.menu !== "none") return kcIntro();
  // A search looks in every menu; otherwise the list shows the menu picked in the sidebar and what's under it.
  const ids = menu && kcBranch(menu.id);
  const rows = all.filter(a => f.q ? kcMatches(a, f.q) : ids ? ids.has(a.menuId) : !kcMenu(a.menuId));
  const title = f.q ? "Search results" : menu ? kcPathText(menu.id) : "Not in a menu";
  const tools = menu && !f.q && kcCanEdit() ? `<div style="display:flex;gap:8px"><button class="btn" onclick="kcEditMenu(null,'${esc(menu.id)}')">+ Submenu</button><button class="btn" onclick="kcEditMenu('${esc(menu.id)}')">Rename or move</button>${kcCanDelete() ? `<button class="btn" style="color:var(--bad)" onclick="kcDeleteMenu('${esc(menu.id)}')">Delete</button>` : ""}</div>` : "";
  if (!rows.length) return card(title, f.q ? `<div class="empty">No documents match. Try a different word.</div>`
    : `<div class="placeholder" style="padding:50px 20px"><h2>No documents here yet</h2><p>${kcCanEdit() ? "Upload a Word or PDF document, or write a new one." : "Documents will show here once they are published."}</p></div>`, tools);
  const groups = new Map(); rows.forEach(a => { const k = kcPathText(a.menuId); groups.set(k, [...(groups.get(k) || []), a]); });
  const paths = [...groups.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return card(`${title} (${rows.length})`, paths.map(k => (paths.length > 1 || k !== title ? `<div class="section-title">${esc(k)}</div>` : "") +
    groups.get(k).sort((a, b) => (a.title || "").localeCompare(b.title || "", undefined, { numeric: true })).map(a => `<div class="cta" tabindex="0" role="button" onclick="openFull('article','${esc(a.id)}')" onkeydown="if(event.key==='Enter')openFull('article','${esc(a.id)}')">
      <div style="min-width:0;flex:1"><div class="cta-title">${esc(a.title)}</div>${a.summary ? `<div class="cta-sub">${esc(a.summary)}</div>` : ""}</div>
      ${a.attachments?.length ? `<span class="hint" style="white-space:nowrap">${plural(a.attachments.length, "file", "files")}</span>` : ""}
      ${a.status === "Draft" ? `<span class="badge b-gold">Draft</span>` : ""}
      <span class="hint" style="white-space:nowrap">Updated ${fmtDate(a.updatedAt)}</span></div>`).join("")).join(""), tools);
}
/* Typing only redraws the list, so the search box keeps its focus. */
function kcSearch(q) { state.f.knowledge = { ...F("knowledge"), q }; document.getElementById("kc-list").innerHTML = kcList(); }

/* Home screen text */
function kcIntro() {
  return `<div class="grid-2 kc-help" ${kcCanEdit() ? "" : `style="grid-template-columns:1fr"`}>${card("How to use the Knowledge Center", `<ol>
      <li><b>Browse:</b> click Knowledge Center in the sidebar, then a menu. Its submenus and documents open below it.</li>
      <li><b>Search:</b> type any word above. The search looks at titles and the full text of every document.</li>
      <li><b>Read:</b> click a document to open it. Click a picture to see it larger. The original Word or PDF file, if there is one, is at the bottom under Attached files.</li></ol>`)}
    ${kcCanEdit() ? card("Adding documents", `<ol>
      <li><b>Upload Word or PDF</b> opens an existing document in the edit screen. Word files come in best.</li>
      <li><b>+ New Document</b> starts a blank one.</li>
      <li>Enter the title, choose the menu it belongs in, check the text and save. Save it as a draft if it isn't ready for the team.</li>
      <li>Need a new menu or submenu? Click <b>+ New menu</b> in the edit screen. To rename or move one, open it from the sidebar.</li></ol>`) : ""}</div>`;
}
PAGES.knowledge = () => {
  const f = F("knowledge"), home = !f.menu || (f.menu !== "none" && !kcMenu(f.menu));
  const search = `<input id="kc-q" type="text" class="${home ? "kc-search" : ""}" aria-label="Search the Knowledge Center" placeholder="Search the Knowledge Center" ${home ? "" : `style="width:340px"`} value="${esc(f.q || "")}" oninput="kcSearch(this.value)">`;
  const actions = kcCanEdit() ? `<div class="page-actions"><button class="btn" onclick="kcEdit()">+ New Document</button><button class="btn gold" onclick="document.getElementById('kc-upload').click()">Upload Word or PDF</button>
      <input id="kc-upload" type="file" accept=".docx,.pdf" aria-label="Upload Word or PDF" style="display:none" onchange="const f=this.files[0];this.value='';kcUpload(f)"></div>` : "";
  return (home ? `${actions ? `<div class="toolbar" style="margin-bottom:0">${actions}</div>` : ""}<div class="kc-hero"><h2>Mon Ami Knowledge Center</h2>
      <p>This is the one place for Mon Ami's processes and SOPs. Use it to look up how something is done, train new team members, and make sure everyone works from the current version.</p>${search}</div>`
    : `<div class="toolbar">${search}${actions}</div>`) + `<div id="kc-list">${kcList()}</div>`;
};

/* ---------------- Reading a document ---------------- */
FULL.article = id => {
  const a = kcVisible().find(x => x.id === id);
  if (!a) return fullScreen("Document not found", "Knowledge Center", `<div class="empty">This document was removed or isn't published.</div>`);
  const files = a.attachments || [], written = kcText(a.body) || /<img/.test(a.body || ""), pdf = !written && files.find(f => /\.pdf$/i.test(f.name));
  kcShowFiles([...(a.images || []), ...(pdf ? [pdf] : [])]);
  return fullScreen(esc(a.title), `Knowledge Center · ${esc(kcPathText(a.menuId))}${a.status === "Draft" ? " · Draft" : ""}`, `<div class="kc-read">
    <div class="card"><div class="card-body">${a.summary ? `<p class="kc-summary">${esc(a.summary)}</p>` : ""}
      ${written ? `<div class="kc-body">${kcClean(a.body, true)}</div>` : pdf ? `<iframe class="kc-pdf" title="${esc(pdf.name)}" data-file="${esc(pdf.id)}" ${KC_URLS.get(pdf.id) ? `src="${esc(KC_URLS.get(pdf.id).url)}"` : ""}></iframe>`
        : `<div class="empty">${files.length ? "Open the attached file to read this document." : "Nothing written yet."}</div>`}</div></div>
    ${files.length ? `<div class="kc-files">Attached files: ${files.map(f => `<span class="link" onclick="kcOpenFile('${esc(a.id)}','${esc(f.id)}')">${esc(f.name)}</span>`).join(", ")}</div>` : ""}</div>`,
    (kcCanDelete() ? `<button class="btn" style="color:var(--bad)" onclick="kcDelete('${esc(a.id)}')">Delete</button>` : "") + (kcCanEdit() ? `<button class="btn gold" onclick="kcEdit('${esc(a.id)}')">Edit</button>` : ""));
};
async function kcOpenFile(articleId, fileId) {
  const f = (DB.get("knowledge", articleId)?.attachments || []).find(x => x.id === fileId); if (!f) return;
  const url = await kcFileUrl(f);
  if (!url) return toast("Couldn't open the file");
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; if (f.dataUrl) a.download = f.name; a.click();
}
async function kcDelete(id) {
  const a = DB.get("knowledge", id); if (!a || !kcCanDelete() || !confirm(`Delete "${a.title}"? This can't be undone.`)) return;
  await DB.remove("knowledge", id); setState({ full: null });
}

/* ---------------- Writing a document (admins) ----------------
   The editor sits outside #app, so a live update from someone else never redraws
   the page underneath and wipes what's being typed.                              */
let KC_ED = null;   // {id, orig, files and images: already stored, pending: new File[], newImages:[{id, blob}], saving}
async function kcUpload(file) {
  if (!file || !kcCanEdit()) return;
  const ext = (file.name.match(/\.(\w+)$/) || [])[1]?.toLowerCase();
  if (ext === "doc") return toast("This is an older Word file. Save it as .docx in Word, then upload it.");
  if (ext !== "docx" && ext !== "pdf") return toast("Upload a Word (.docx) or PDF file");
  if (file.size > KC_MAX_MB * 1048576) return toast(`${file.name} is over ${KC_MAX_MB} MB`);
  toast(`Reading ${file.name}…`);
  let doc;
  try { doc = await (ext === "pdf" ? kcReadPdf(file) : kcReadWord(file)); }
  catch (e) { console.error(e); doc = { html: "", images: [], notes: [`The text couldn't be read from this file${e.name === "PasswordException" ? " because it has a password" : ""}. It's attached, so you can still save it, or type the steps here.`] }; }
  if (KC_ED) return toast("Save or close the open document first");
  kcEdit(null, { file, title: file.name.replace(/\.\w+$/, "").replace(/_+/g, " ").trim(), ...doc });
}
/* up: text and pictures read from an uploaded file */
function kcEdit(id, up) {
  if (!kcCanEdit() || KC_ED) return;
  const a = id ? DB.get("knowledge", id) : { status: "Published", ownerId: AUTH.current.id, menuId: F("knowledge").menu, title: up?.title, body: up?.html };
  if (!a) return;
  KC_ED = { id: id || uid("knowledge"), files: [...(a.attachments || [])], images: [...(a.images || [])], pending: up ? [up.file] : [], newImages: up?.images || [] };
  KC_ED.newImages.forEach(i => KC_URLS.set(i.id, { url: URL.createObjectURL(i.blob), at: Infinity }));
  const el = document.createElement("div"); el.id = "kc-editor"; el.className = "kc-editor"; el.setAttribute("role", "region"); el.setAttribute("aria-labelledby", "kc-ed-title");
  el.innerHTML = `<div class="fs-header"><div><div class="fs-kicker">Knowledge Center</div><h2 id="kc-ed-title">${id ? "Edit Document" : up ? "Uploaded Document" : "New Document"}</h2></div>
    <div style="display:flex;gap:8px"><button class="btn" onclick="kcCloseEditor()">Cancel</button><button class="btn gold" id="kc-save" onclick="kcSave()">Save</button></div></div>
    <div class="fs-body"><div class="card"><div class="card-body" id="kc-form">
      ${(up?.notes || []).map(n => `<div class="notice">${esc(n)}</div>`).join("")}
      ${formFields([{ k: "title", label: "Title", value: a.title }])}
      <div class="form-row"><label>Menu</label><div style="display:flex;gap:8px"><select name="menuId" id="kc-menu" aria-label="Menu" style="flex:1;min-width:0"></select><button type="button" class="btn" onclick="kcNewMenuRow()">+ New menu</button></div>
        <div id="kc-newmenu" class="kc-newmenu" hidden><input id="kc-nm-name" aria-label="New menu name" placeholder="New menu name" onkeydown="if(event.key==='Enter'){event.preventDefault();kcAddMenuHere()}"><select id="kc-nm-parent" aria-label="Goes under"></select><button type="button" class="btn primary" onclick="kcAddMenuHere()">Add menu</button></div></div>
      <div class="form-2">
        ${formFields([{ k: "ownerId", label: "Owner", type: "select", options: userOptions(null, "— None —"), value: a.ownerId },
          { k: "status", label: "Status", type: "select", options: KC_STATUS, value: a.status }])}
      </div>
      ${formFields([{ k: "summary", label: "Short summary (optional)", value: a.summary }])}
      <div class="form-row"><label id="kc-body-label">Steps and details</label>
        <div class="kc-tools" onmousedown="if(!event.target.closest('input,label'))event.preventDefault()">
          ${[["formatBlock", "Heading", "h2"], ["formatBlock", "Subheading", "h3"], ["formatBlock", "Text", "p"], ["bold", "<b>B</b>"], ["italic", "<i>I</i>"], ["insertOrderedList", "1. Steps"], ["insertUnorderedList", "• Bullets"]].map(([c, l, v]) => `<button type="button" title="${c === "bold" ? "Bold" : c === "italic" ? "Italic" : ""}" onclick="kcFormat('${c}','${v || ""}')">${l}</button>`).join("")}<button type="button" onclick="kcLink()">Link</button>
          <span class="kc-sep"></span>${Object.entries(KC_CALLOUTS).map(([k, l]) => `<button type="button" title="Put the selected paragraph in a ${l} box. Click again to remove it." onclick="kcCallout('${k}')"><i class="kc-ci" data-ci="${k}"></i>${l}</button>`).join("")}
          <span class="kc-sep"></span><button type="button" title="Insert image" aria-label="Insert image" onclick="kcPickImage()"><i class="kc-ci" data-ci="image"></i></button><button type="button" title="Insert table" onclick="kcAskTable()"><i class="kc-ci" data-ci="table"></i>Table</button>
          <div id="kc-bar" class="kc-bar" data-kind="" hidden></div></div>
        <input id="kc-image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple aria-label="Insert image" style="display:none" onchange="const f=[...this.files];this.value='';kcAddImages(f,KC_AT)">
        <div class="kc-body kc-write" id="kc-write" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="kc-body-label" onpaste="kcPaste(event)" onkeydown="kcEnter(event)" ondragover="event.preventDefault()" ondrop="kcDrop(event)">${kcClean(a.body, true) || "<p><br></p>"}</div>
        <div class="hint" style="margin-top:5px">For a Note, Warning or Example box, select a paragraph and click the button. Pictures are sized for you; you can also paste a screenshot.</div></div>
      <div class="form-row"><label>Attached files (up to ${KC_MAX_MB} MB each)</label><div id="kc-files"></div><input type="file" multiple aria-label="Attach files" onchange="kcAddFiles(this)"></div>
    </div></div></div>`;
  // Escape closes the editor only, not the article behind it.
  el.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); kcCloseEditor(); } });
  document.body.appendChild(el);
  document.execCommand("defaultParagraphSeparator", false, "p");
  kcTail(); kcEditorReady(); kcFillMenus(kcMenu(a.menuId) ? a.menuId : ""); kcDrawFiles(); kcShowFiles(KC_ED.images);
  KC_ED.orig = up ? null : kcSnapshot();   // an upload counts as unsaved from the start
  const t = el.querySelector("[name=title]"); t.focus(); t.select();
}
function kcFillMenus(value) { document.getElementById("kc-menu").innerHTML = [["", "— Choose a menu —"], ...kcMenuOptions()].map(([v, l]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(l)}</option>`).join(""); }
function kcNewMenuRow() {
  document.getElementById("kc-newmenu").hidden = false;
  document.getElementById("kc-nm-parent").innerHTML = [["", "Top level"], ...kcMenuOptions().map(([v, l]) => [v, "Under " + l])].map(([v, l]) => `<option value="${esc(v)}" ${v === document.getElementById("kc-menu").value ? "selected" : ""}>${esc(l)}</option>`).join("");
  document.getElementById("kc-nm-name").focus();
}
async function kcAddMenuHere() {
  const id = await kcSaveMenu(document.getElementById("kc-nm-name").value, document.getElementById("kc-nm-parent").value); if (!id || !KC_ED) return;
  kcOpenTo(id); kcFillMenus(id); document.getElementById("kc-nm-name").value = ""; document.getElementById("kc-newmenu").hidden = true; render();
}
/* Called before anything else takes over the screen. False means stay in the editor. */
function kcLeaveEditor() { if (KC_ED) kcCloseEditor(); return !KC_ED; }
const kcValues = () => ({ ...readForm(document.getElementById("kc-form")), body: kcClean(document.getElementById("kc-write").innerHTML).replace(/(<p>(<br>|\s)*<\/p>\s*)+$/, "") });
const kcSnapshot = () => JSON.stringify([kcValues(), KC_ED.files.map(f => f.id), KC_ED.pending.length]);
function kcCloseEditor(force) {
  if (!KC_ED || (KC_ED.saving && !force)) return;
  if (!force && kcSnapshot() !== KC_ED.orig && !confirm("Close without saving your changes?")) return;
  document.getElementById("kc-editor").remove(); KC_ED = null;
}
function kcFormat(cmd, val) { document.getElementById("kc-write").focus(); document.execCommand(cmd, false, val || null);
  if (/List$/.test(cmd)) kcWrapLoose();
}
function kcLink() {
  const sel = getSelection(), box = document.getElementById("kc-write");
  if (!sel.rangeCount || sel.isCollapsed || !box.contains(sel.anchorNode)) return toast("Select the words to link first");
  const range = sel.getRangeAt(0); let url = (prompt("Web address to link to") || "").trim(); if (!url) return;
  if (!/^(https?:\/\/|mailto:)/i.test(url)) url = "https://" + url;
  box.focus(); sel.removeAllRanges(); sel.addRange(range); document.execCommand("createLink", false, url);
}
/* The selection, if it is inside the text being written. */
function kcRange() {
  const sel = getSelection(), box = document.getElementById("kc-write");
  return sel.rangeCount && box.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0) : null;
}
/* Puts the selected paragraphs in a Note, Warning or Example box. Clicking the same button again takes
   the box off; clicking another one changes its kind. */
function kcCallout(kind) {
  const box = document.getElementById("kc-write"), range = kcRange();
  if (!range) return toast("Select a paragraph first");
  const at = range.commonAncestorContainer, el = at.nodeType === 1 ? at : at.parentElement, inside = el.closest("[data-callout]");
  const a = range.startContainer, ao = range.startOffset, b = range.endContainer, bo = range.endOffset;
  if (inside && box.contains(inside)) {
    if (inside.dataset.callout === kind) inside.replaceWith(...inside.childNodes); else inside.dataset.callout = kind;
  } else {
    // Within one step or table cell only that step or cell is boxed; otherwise whole paragraphs are.
    const cell = el.closest("li,td,th"), home = cell && box.contains(cell) ? cell : box;
    let nodes = [...home.childNodes].filter(n => !(home.tagName === "LI" && /^[OU]L$/.test(n.nodeName)));
    if (home === box || home.querySelector(":scope > p")) nodes = nodes.filter(n => range.intersectsNode(n));
    nodes = nodes.filter(n => n.nodeType === 1 || n.nodeValue?.trim());
    if (!nodes.length || !nodes.some(n => n.textContent.trim() || n.nodeName === "IMG" || n.querySelector?.("img"))) return toast("Select a paragraph first");
    const wrap = document.createElement("div"); wrap.dataset.callout = kind;
    nodes[0].before(wrap);
    let line = null;   // loose text goes into a paragraph
    nodes.forEach(n => {
      if (n.nodeType === 1 && n.dataset.callout) { wrap.append(...n.childNodes); n.remove(); line = null; }
      else if (n.nodeType === 1 && n.matches(KC_BLOCKS)) { wrap.append(n); line = null; }
      else { if (!line) wrap.append(line = document.createElement("p")); line.append(n); }
    });
  }
  kcTail();
  try { getSelection().setBaseAndExtent(a, ao, b, bo); } catch { /* the text moved; the cursor stays where the browser puts it */ }
  box.focus();
}
/* Always leaves a line to type on after a box or table at the end. */
function kcTail() { const box = document.getElementById("kc-write"); if (box.lastElementChild?.matches("[data-callout],table")) box.insertAdjacentHTML("beforeend", "<p><br></p>"); }
/* Enter on an empty line at the end of a box leaves the box. */
function kcEnter(e) {
  if (e.key !== "Enter" || e.shiftKey) return;
  const range = kcRange(); if (!range?.collapsed) return;
  const n = range.startContainer, p = (n.nodeType === 1 ? n : n.parentElement).closest("p"), co = p?.parentElement;
  if (!co?.dataset.callout || p.nextElementSibling || !p.previousElementSibling || p.textContent.trim() || p.querySelector("img")) return;
  e.preventDefault(); co.after(p); getSelection().collapse(p, 0);
}

/* ---------------- Pictures ----------------
   Every picture gets the same look from css/app.css: shown up to a set size, with a border.
   One that is bigger than that opens in a popup when a reader clicks it.               */
let KC_AT = null;   // where the cursor was before the file window opened
function kcPickImage() { KC_AT = kcRange()?.cloneRange() || null; document.getElementById("kc-image").click(); }
function kcAddImages(files, range) {
  const ok = [...files].filter(f => {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) { toast(`${f.name || "This picture"} can't be used. Use a PNG, JPG, GIF or WebP picture.`); return false; }
    if (f.size > KC_MAX_MB * 1048576) { toast(`${f.name} is over ${KC_MAX_MB} MB`); return false; }
    return true;
  });
  if (!ok.length || !KC_ED) return;
  const box = document.getElementById("kc-write"), sel = getSelection(); box.focus();
  if (range && box.contains(range.commonAncestorContainer)) { sel.removeAllRanges(); sel.addRange(range); }
  else { sel.selectAllChildren(box); sel.collapseToEnd(); }
  if (!sel.isCollapsed) sel.collapseToEnd();   // add after the selected text, never in place of it
  document.execCommand("insertHTML", false, ok.map(f => {
    const id = uid("img"); KC_ED.newImages.push({ id, blob: f }); KC_URLS.set(id, { url: URL.createObjectURL(f), at: Infinity });
    return `<img data-file="${id}" alt="${esc((f.name || "Picture").replace(/\.\w+$/, "").replace(/_+/g, " "))}" src="${esc(KC_URLS.get(id).url)}">`;
  }).join(""));
}
/* "load" doesn't bubble, so it is caught on the way down. */
document.addEventListener("load", e => {
  const i = e.target; if (i.tagName !== "IMG" || !i.closest(".kc-read .kc-body")) return;
  if (i.naturalWidth <= i.clientWidth + 1 && i.naturalHeight <= i.clientHeight + 1) return;
  i.classList.add("zoom"); i.title = "Click to enlarge"; i.tabIndex = 0; i.setAttribute("role", "button");
}, true);
document.addEventListener("click", e => { if (e.target.matches?.(".kc-read img.zoom")) { e.preventDefault(); kcZoom(e.target); } });
document.addEventListener("keydown", e => {
  const open = document.getElementById("kc-zoom");
  if (open && e.key === "Escape") { e.stopPropagation(); open.remove(); }   // closes the picture, not the document
  else if (!open && (e.key === "Enter" || e.key === " ") && e.target.matches?.(".kc-read img.zoom")) { e.preventDefault(); kcZoom(e.target); }
}, true);
function kcZoom(img) {
  const el = document.createElement("div"); el.id = "kc-zoom"; el.className = "overlay"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", img.alt || "Picture");
  el.innerHTML = `<div class="kc-zoom-box"><button class="x-btn" aria-label="Close">×</button><div class="kc-zoom-pic"><img src="${esc(img.src)}" alt="${esc(img.alt)}"></div></div>`;
  el.addEventListener("click", e => {
    if (e.target === el || e.target.closest(".x-btn")) { el.remove(); img.focus(); }
    else if (e.target.tagName === "IMG") e.target.parentElement.classList.toggle("full");   // fit to the window, or actual size
  });
  document.body.appendChild(el); el.querySelector(".x-btn").focus();
}
function kcPaste(e) {
  const d = e.clipboardData, html = d.getData("text/html"), pics = [...d.files].filter(f => /^image\//.test(f.type));
  if (pics.length && !kcText(html)) { e.preventDefault(); return kcAddImages(pics, kcRange()); }   // a screenshot or a copied picture
  if (!html) return;   // plain text: the browser handles it
  e.preventDefault(); document.execCommand("insertHTML", false, kcClean(html, true));
  if (/<img\b(?![^>]*data-file)/i.test(html)) toast("Pictures don't come along with pasted text. Add them with the picture button.");
}
/* Without this the browser would open a dropped file and lose the page. */
function kcDrop(e) { if (!e.dataTransfer.files.length) return; e.preventDefault(); kcAddImages(e.dataTransfer.files, kcRange()); }
function kcAddFiles(input) {
  [...input.files].forEach(f => { if (f.size > KC_MAX_MB * 1048576) toast(`${f.name} is over ${KC_MAX_MB} MB`); else KC_ED.pending.push(f); });
  input.value = ""; kcDrawFiles();
}
function kcDrawFiles() {
  const row = (name, list, i) => `<div class="feed-item" style="display:flex;justify-content:space-between;gap:10px"><span>${esc(name)}</span><span class="link" role="button" tabindex="0" onclick="KC_ED.${list}.splice(${i},1);kcDrawFiles()">Remove</span></div>`;
  document.getElementById("kc-files").innerHTML = KC_ED.files.map((f, i) => row(f.name, "files", i)).join("") + KC_ED.pending.map((f, i) => row(f.name, "pending", i)).join("");
}
async function kcSave() {
  if (!KC_ED || KC_ED.saving) return;
  const v = kcValues(); if (!v.title) return toast("Enter a title");
  if (!v.menuId) { document.getElementById("kc-menu").focus(); return toast("Choose a menu for this document"); }
  const btn = document.getElementById("kc-save"), ed = KC_ED; ed.saving = true; btn.disabled = true; btn.textContent = "Saving…";
  const cur = DB.get("knowledge", ed.id), prev = cur && { ...cur };
  try {
    const store = async f => DB.backend.uploadFile ? { storagePath: await DB.backend.uploadFile(f, "knowledge") }
      : { dataUrl: await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); }) };
    // A file moves to the kept list once stored, so a retry doesn't upload it twice.
    while (ed.pending.length) { const f = ed.pending[0]; ed.files.push({ id: uid("file"), name: f.name, type: f.type, size: f.size, ...await store(f) }); ed.pending.shift(); }
    const used = id => v.body.includes(`data-file="${id}"`);   // pictures deleted from the text aren't kept
    while (ed.newImages.length) {
      const { id, blob } = ed.newImages[0], name = `picture.${blob.type.split("/")[1].replace("jpeg", "jpg")}`;
      if (used(id)) ed.images.push({ id, name, ...await store(new File([blob], name, { type: blob.type })) });
      ed.newImages.shift();
    }
    const now = new Date().toISOString();
    await DB.appendMany("knowledge", [{ ...v, id: ed.id, attachments: ed.files, images: ed.images.filter(i => used(i.id)), createdAt: prev?.createdAt || now, updatedAt: now, updatedBy: AUTH.current.id, updatedByName: AUTH.current.name }]);
    kcCloseEditor(true); kcShowInMenu(ed.id); toast("Document saved"); setState({ full: { kind: "article", id: ed.id } });
  } catch (e) {
    console.error(e);
    // Put the list back to what the database holds, and keep the editor open with the text in it.
    if (prev) Object.assign(DB.get("knowledge", ed.id), prev); else { DB.data.knowledge = DB.data.knowledge.filter(r => r.id !== ed.id); DB.reindex(); }
    ed.saving = false; btn.disabled = false; btn.textContent = "Save"; kcDrawFiles();
    toast("Couldn't save the document: " + (e.message || e));
  }
}
