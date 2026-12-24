/* =====================================================================
   Knowledge Center: Mon Ami processes and SOPs
   Everyone on the Mon Ami Users list can read published articles.
   Admins write, edit and delete them.
   Record: {title, type, category, status, ownerId, summary, body (safe HTML),
            attachments:[{id,name,size,storagePath|dataUrl}], createdAt, updatedAt, updatedByName}
   ===================================================================== */
const KC_TYPES = ["SOP", "Process"], KC_STATUS = ["Published", "Draft"], KC_MAX_FILE = 10 * 1024 * 1024;

/* ---------------- Safe HTML ----------------
   Text pasted from Word, Google Docs or the web is reduced to plain formatting.
   Runs on paste, on save and again before display, so nothing else can get through. */
const KC_TAGS = { H1: "h2", H2: "h2", H3: "h3", H4: "h3", H5: "h3", H6: "h3", P: "p", UL: "ul", OL: "ol", LI: "li", B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", BLOCKQUOTE: "blockquote", TABLE: "table", THEAD: "thead", TBODY: "tbody", TR: "tr", TH: "th", TD: "td", A: "a" };
const KC_DROP = new Set(["SCRIPT", "STYLE", "HEAD", "TITLE", "META", "LINK", "TEMPLATE", "IFRAME", "OBJECT", "SVG", "MATH", "NOSCRIPT", "TEXTAREA", "SELECT", "BUTTON"]);
const KC_BLOCKS = "p,div,ul,ol,table,h1,h2,h3,h4,h5,h6,blockquote";
function kcClean(html) {
  const walk = node => [...node.childNodes].map(n => {
    if (n.nodeType === 3) return esc(n.nodeValue);
    if (n.nodeType !== 1 || KC_DROP.has(n.tagName.toUpperCase())) return "";
    if (n.tagName === "BR") return "<br>";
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
    return `<${tag}${start > 1 ? ` start="${start}"` : ""}${span}>${inner}</${tag}>`;
  }).join("");
  return walk(new DOMParser().parseFromString(String(html || ""), "text/html").body);
}
const kcText = html => new DOMParser().parseFromString(String(html || "").replace(/<(\/(p|h2|h3|li|td|th|tr|blockquote)|br)>/g, " $&"), "text/html").body.textContent.replace(/\s+/g, " ").trim();

/* ---------------- Finding articles ---------------- */
const kcVisible = () => DB.where("knowledge", a => a.status !== "Draft" || AUTH.isAdmin());
const kcCategory = a => a.category || "General";
const kcCategories = () => [...new Set(kcVisible().map(kcCategory))].sort((a, b) => a.localeCompare(b));
function kcMatches(a, q) {
  const hay = norm([a.title, a.summary, kcCategory(a), a.type, REL.user(a.ownerId)?.name, (a.attachments || []).map(f => f.name).join(" "), kcText(a.body)].join(" "));
  return norm(q).split(" ").every(w => hay.includes(w));
}
function kcList() {
  const f = F("knowledge"), all = kcVisible();
  if (!all.length) return card("Processes and SOPs", `<div class="placeholder" style="padding:50px 20px"><h2>No articles yet</h2>
    <p>${AUTH.isAdmin() ? "Add a process or SOP. You can paste it from Word or Google Docs, or attach the original file." : "Mon Ami's processes and SOPs will show here once an admin publishes them."}</p></div>`);
  const rows = all.filter(a => (!f.category || kcCategory(a) === f.category) && (!f.type || a.type === f.type) && (!f.q || kcMatches(a, f.q)));
  if (!rows.length) return card("Processes and SOPs", `<div class="empty">No articles match. Try a different word or clear the filters.</div>`);
  return [...new Set(rows.map(kcCategory))].sort((a, b) => a.localeCompare(b)).map(c => {
    const list = rows.filter(a => kcCategory(a) === c).sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    return `<div class="mb">${card(`${c} (${list.length})`, list.map(a => `<div class="cta" tabindex="0" role="button" onclick="openFull('article','${esc(a.id)}')" onkeydown="if(event.key==='Enter')openFull('article','${esc(a.id)}')">
      <div style="min-width:0;flex:1"><div class="cta-title">${esc(a.title)}</div>${a.summary ? `<div class="cta-sub">${esc(a.summary)}</div>` : ""}</div>
      ${a.attachments?.length ? `<span class="hint" style="white-space:nowrap">${plural(a.attachments.length, "file", "files")}</span>` : ""}
      ${a.status === "Draft" ? `<span class="badge b-gold">Draft</span>` : ""}<span class="badge b-gray">${esc(a.type)}</span>
      <span class="hint" style="white-space:nowrap">Updated ${fmtDate(a.updatedAt)}</span></div>`).join(""))}</div>`;
  }).join("");
}
/* Typing only redraws the list, so the search box keeps its focus. */
function kcSearch(q) { state.f.knowledge = { ...F("knowledge"), q }; document.getElementById("kc-list").innerHTML = kcList(); }

PAGES.knowledge = () => {
  const f = F("knowledge");
  return `<div class="toolbar">
    <input id="kc-q" type="text" aria-label="Search processes and SOPs" placeholder="Search processes and SOPs" style="width:300px" value="${esc(f.q || "")}" oninput="kcSearch(this.value)">
    ${select(kcCategories(), f.category, "setF('knowledge','category',this.value)", "All categories")}
    ${select(KC_TYPES, f.type, "setF('knowledge','type',this.value)", "SOPs and processes")}
    <div class="page-actions">${AUTH.isAdmin() ? `<button class="btn gold" onclick="kcEdit()">+ Add Article</button>` : ""}</div></div>
    <div id="kc-list">${kcList()}</div>`;
};

/* ---------------- Reading an article ---------------- */
FULL.article = id => {
  const a = kcVisible().find(x => x.id === id);
  if (!a) return fullScreen("Article not found", "Knowledge Center", `<div class="empty">This article was removed or isn't published.</div>`);
  const files = a.attachments || [];
  return fullScreen(esc(a.title), `Knowledge Center · ${esc(kcCategory(a))}`, `<div class="kc-read">
    <div class="card"><div class="card-body">${a.summary ? `<p class="kc-summary">${esc(a.summary)}</p>` : ""}
      ${kcText(a.body) ? `<div class="kc-body">${kcClean(a.body)}</div>` : `<div class="empty">${files.length ? "Open the attached file to read this article." : "Nothing written yet."}</div>`}</div></div>
    <div>${card("Details", `<div class="info-grid" style="grid-template-columns:1fr">${info("Type", esc(a.type))}${info("Status", esc(a.status))}${info("Owner", esc(REL.userName(a.ownerId)))}${info("Last updated", `${fmtDate(a.updatedAt)}${a.updatedByName ? " by " + esc(a.updatedByName) : ""}`)}</div>
      ${files.length ? `<div class="section-title">Attached files</div>${files.map(f => `<div class="feed-item"><span class="link" onclick="kcOpenFile('${esc(a.id)}','${esc(f.id)}')">${esc(f.name)}</span></div>`).join("")}` : ""}`)}</div></div>`,
    AUTH.isAdmin() ? `<button class="btn" style="color:var(--bad)" onclick="kcDelete('${esc(a.id)}')">Delete</button><button class="btn gold" onclick="kcEdit('${esc(a.id)}')">Edit</button>` : "");
};
async function kcOpenFile(articleId, fileId) {
  const f = (DB.get("knowledge", articleId)?.attachments || []).find(x => x.id === fileId); if (!f) return;
  const url = f.storagePath ? await DB.backend.fileUrl(f.storagePath) : f.dataUrl;
  if (!url) return toast("Couldn't open the file");
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; if (f.dataUrl) a.download = f.name; a.click();
}
async function kcDelete(id) {
  const a = DB.get("knowledge", id); if (!a || !AUTH.isAdmin() || !confirm(`Delete "${a.title}"? This can't be undone.`)) return;
  await DB.remove("knowledge", id); setState({ full: null });
}

/* ---------------- Writing an article (admins) ----------------
   The editor sits outside #app, so a live update from someone else never redraws
   the page underneath and wipes what's being typed.                              */
let KC_ED = null;   // {id, orig, files: attachments kept, pending: new File[], saving}
function kcEdit(id) {
  if (!AUTH.isAdmin()) return;
  const a = id ? DB.get("knowledge", id) : { type: "SOP", status: "Published", ownerId: AUTH.current.id, category: F("knowledge").category || "" };
  if (!a) return;
  KC_ED = { id: id || uid("knowledge"), files: [...(a.attachments || [])], pending: [] };
  const cats = [...new Set([...kcCategories(), "Leasing & Sales", "Collections", "Financials", "General"])];
  const el = document.createElement("div"); el.id = "kc-editor"; el.className = "overlay"; el.style.zIndex = 200;
  el.innerHTML = `<div class="popup" role="dialog" aria-modal="true" aria-labelledby="kc-ed-title" style="width:900px;max-width:94vw;max-height:92vh">
    <div class="popup-header"><h2 id="kc-ed-title">${id ? "Edit Article" : "Add Article"}</h2><button class="x-btn" aria-label="Close" onclick="kcCloseEditor()">×</button></div>
    <div class="popup-body" id="kc-form">
      ${formFields([{ k: "title", label: "Title", value: a.title }])}
      <div class="form-2">
        <div class="form-row"><label>Category</label><input name="category" list="kc-cats" value="${esc(a.category || "")}" placeholder="Pick one or type a new one"><datalist id="kc-cats">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
        ${formFields([{ k: "type", label: "Type", type: "select", options: KC_TYPES, value: a.type },
          { k: "ownerId", label: "Owner", type: "select", options: userOptions(null, "— None —"), value: a.ownerId },
          { k: "status", label: "Status (only admins see drafts in the app)", type: "select", options: KC_STATUS, value: a.status }])}
      </div>
      ${formFields([{ k: "summary", label: "Short summary (optional)", value: a.summary }])}
      <div class="form-row"><label id="kc-body-label">Steps and details</label>
        <div class="kc-tools" onmousedown="event.preventDefault()">
          ${[["formatBlock", "Heading", "h2"], ["formatBlock", "Subheading", "h3"], ["formatBlock", "Text", "p"], ["bold", "<b>B</b>"], ["italic", "<i>I</i>"], ["insertOrderedList", "1. Steps"], ["insertUnorderedList", "• Bullets"]].map(([c, l, v]) => `<button type="button" title="${c === "bold" ? "Bold" : c === "italic" ? "Italic" : ""}" onclick="kcFormat('${c}','${v || ""}')">${l}</button>`).join("")}<button type="button" onclick="kcLink()">Link</button></div>
        <div class="kc-body kc-write" id="kc-write" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="kc-body-label" onpaste="kcPaste(event)">${kcClean(a.body) || "<p><br></p>"}</div>
        <div class="hint" style="margin-top:5px">Paste from Word or Google Docs keeps headings, steps and tables. Pictures aren't kept, so attach the original file if it has any.</div></div>
      <div class="form-row"><label>Attached files (up to 10 MB each)</label><div id="kc-files"></div><input type="file" multiple aria-label="Attach files" onchange="kcAddFiles(this)"></div>
    </div>
    <div class="popup-foot" style="position:sticky;bottom:0"><button class="btn" onclick="kcCloseEditor()">Cancel</button><button class="btn gold" id="kc-save" onclick="kcSave()">Save</button></div></div>`;
  // Escape closes the editor only, not the article behind it.
  el.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); kcCloseEditor(); } });
  document.body.appendChild(el);
  document.execCommand("defaultParagraphSeparator", false, "p");
  kcDrawFiles(); KC_ED.orig = kcSnapshot();
  el.querySelector("[name=title]").focus();
}
const kcValues = () => ({ ...readForm(document.getElementById("kc-form")), body: kcClean(document.getElementById("kc-write").innerHTML) });
const kcSnapshot = () => JSON.stringify([kcValues(), KC_ED.files.map(f => f.id), KC_ED.pending.length]);
function kcCloseEditor(force) {
  if (!KC_ED || (KC_ED.saving && !force)) return;
  if (!force && kcSnapshot() !== KC_ED.orig && !confirm("Close without saving your changes?")) return;
  document.getElementById("kc-editor").remove(); KC_ED = null;
}
function kcFormat(cmd, val) { document.getElementById("kc-write").focus(); document.execCommand(cmd, false, val || null); }
function kcLink() {
  const sel = getSelection(), box = document.getElementById("kc-write");
  if (!sel.rangeCount || sel.isCollapsed || !box.contains(sel.anchorNode)) return toast("Select the words to link first");
  const range = sel.getRangeAt(0); let url = (prompt("Web address to link to") || "").trim(); if (!url) return;
  if (!/^(https?:\/\/|mailto:)/i.test(url)) url = "https://" + url;
  box.focus(); sel.removeAllRanges(); sel.addRange(range); document.execCommand("createLink", false, url);
}
function kcPaste(e) {
  const html = e.clipboardData.getData("text/html"); if (!html) return;   // plain text: the browser handles it
  e.preventDefault(); document.execCommand("insertHTML", false, kcClean(html));
  if (/<img\b/i.test(html)) toast("Pictures weren't pasted. Attach the original file to keep them.");
}
function kcAddFiles(input) {
  [...input.files].forEach(f => { if (f.size > KC_MAX_FILE) toast(`${f.name} is over 10 MB`); else KC_ED.pending.push(f); });
  input.value = ""; kcDrawFiles();
}
function kcDrawFiles() {
  const row = (name, list, i) => `<div class="feed-item" style="display:flex;justify-content:space-between;gap:10px"><span>${esc(name)}</span><span class="link" role="button" tabindex="0" onclick="KC_ED.${list}.splice(${i},1);kcDrawFiles()">Remove</span></div>`;
  document.getElementById("kc-files").innerHTML = KC_ED.files.map((f, i) => row(f.name, "files", i)).join("") + KC_ED.pending.map((f, i) => row(f.name, "pending", i)).join("");
}
async function kcSave() {
  if (!KC_ED || KC_ED.saving) return;
  const v = kcValues(); if (!v.title) return toast("Title is required");
  const btn = document.getElementById("kc-save"), ed = KC_ED; ed.saving = true; btn.disabled = true; btn.textContent = "Saving…";
  const cur = DB.get("knowledge", ed.id), prev = cur && { ...cur };
  try {
    // A file moves to the kept list once stored, so a retry doesn't upload it twice.
    while (ed.pending.length) {
      const f = ed.pending[0];
      const stored = DB.backend.uploadFile ? { storagePath: await DB.backend.uploadFile(f, "knowledge") }
        : { dataUrl: await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); }) };
      ed.files.push({ id: uid("file"), name: f.name, type: f.type, size: f.size, ...stored }); ed.pending.shift();
    }
    const now = new Date().toISOString();
    await DB.appendMany("knowledge", [{ ...v, id: ed.id, attachments: ed.files, createdAt: prev?.createdAt || now, updatedAt: now, updatedBy: AUTH.current.id, updatedByName: AUTH.current.name }]);
    kcCloseEditor(true); toast("Article saved"); setState({ full: { kind: "article", id: ed.id } });
  } catch (e) {
    console.error(e);
    // Put the list back to what the database holds, and keep the editor open with the text in it.
    if (prev) Object.assign(DB.get("knowledge", ed.id), prev); else { DB.data.knowledge = DB.data.knowledge.filter(r => r.id !== ed.id); DB.reindex(); }
    ed.saving = false; btn.disabled = false; btn.textContent = "Save"; kcDrawFiles();
    toast("Couldn't save the article: " + (e.message || e));
  }
}
