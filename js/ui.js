/* =====================================================================
   UI core: state, shell, navigation, tables, popups, forms
   ===================================================================== */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => n == null || n === "" || isNaN(n) ? "—" : (n < 0 ? "-$" : "$") + Math.abs(Math.round(+n)).toLocaleString();
const moneyK = n => { if (n == null || isNaN(n)) return "—"; const a = Math.abs(n), s = n < 0 ? "-$" : "$"; return a >= 1e6 ? s + (a / 1e6).toFixed(2) + "M" : a >= 1e4 ? s + Math.round(a / 1e3) + "K" : s + Math.round(a).toLocaleString(); };
const num = n => n == null || n === "" || isNaN(n) ? "—" : Math.round(+n).toLocaleString();
const pct = n => n == null || isNaN(n) ? "—" : (n * 100).toFixed(1) + "%";
const fmtDate = d => d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
const fmtPeriod = p => p ? new Date(p + "-15").toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—";
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
const jsq = s => esc(JSON.stringify(s));   // safe JSON for inline handlers

/* ---------------- State ---------------- */
let state = {
  page: "dashboard", sidebarOpen: true, preview: null, full: null, modal: null, search: "",
  f: {},               // per-page filters, e.g. state.f.properties = {fund:"", type:""}
  showAR: {},          // optional AR view per screen
};
/* A refresh keeps the user where they were: the page, an open full view, filters, tabs and views.
   Kept per browser tab (sessionStorage), so a new tab or a sign-in link still starts on the Dashboard. */
const VIEW_KEYS = ["page", "full", "f", "tab", "propView", "showAR", "finPeriod", "stmt", "actFilter", "navOpen", "sidebarOpen", "fundSel", "propSel"];
try { Object.assign(state, JSON.parse(sessionStorage.getItem("monami-view") || "{}")); } catch (e) {}
function saveView() {
  try { sessionStorage.setItem("monami-view", JSON.stringify(Object.fromEntries(VIEW_KEYS.filter(k => state[k] !== undefined).map(k => [k, state[k]])))); } catch (e) {}
}
function setState(p) { Object.assign(state, p); render(); }
function setF(page, k, v) { state.f[page] = { ...(state.f[page] || {}), [k]: v }; render(); }
const F = page => state.f[page] || {};
/* The Knowledge Center editor asks before unsaved text is lost. */
const leaveEditor = () => typeof kcLeaveEditor !== "function" || kcLeaveEditor();
function navTo(page, filters) { if (!leaveEditor()) return; if (filters) state.f[page] = { ...filters }; setState({ page, preview: null, full: null, modal: null }); document.querySelector(".main-content")?.scrollTo(0, 0); }

/* Single click → preview popup. Double click → full screen.
   The single click waits briefly so a double click doesn't flash the preview. */
let clickTimer = null;
function openPreview(kind, id) { clearTimeout(clickTimer); clickTimer = setTimeout(() => setState({ preview: { kind, id } }), 230); }
function openFull(kind, id) { clearTimeout(clickTimer); if (!leaveEditor()) return; if (kind === "article") kcShowInMenu(id); setState({ preview: null, full: { kind, id } }); }
const clickAttrs = (kind, id) => `onclick="openPreview('${kind}','${esc(id)}')" ondblclick="openFull('${kind}','${esc(id)}')"`;
const rowAttrs = (kind, id) => `class="clickable" ${clickAttrs(kind, id)}`;
const nameLink = (kind, id, text) => `<span class="link" onclick="event.stopPropagation();openFull('${kind}','${esc(id)}')">${esc(text)}</span>`;

let toastTimer;
function toast(msg) { let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = msg; t.style.display = "block"; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = "none", 2600); }

/* ---------------- Icons (Lucide-style line icons) ---------------- */
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  leasing: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  collections: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  funds: '<path d="M21.2 15.9A10 10 0 1 1 8 2.8"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  entities: '<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8"/>',
  properties: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  tenants: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  uploads: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  users: '<circle cx="12" cy="8" r="4"/><path d="M6 21v-1a6 6 0 0 1 12 0v1"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
  pct: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  dollar: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  area: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  financials: '<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-6"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
const icon = (name, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ""}</svg>`;
function statIcon(label) {
  const l = label.toLowerCase();
  if (/occup/.test(l)) return ["pct", "green"];
  if (/broker|no activity|over 30|> 30|ar /.test(l) || l.startsWith("ar")) return [/broker/.test(l) ? "leasing" : /activity/.test(l) ? "clock" : "alert", "red"];
  if (/rent|income|noi|net|value|ar on file|sale/.test(l)) return [/sale/.test(l) ? "tag" : /noi|net/.test(l) ? "trend" : "dollar", /sale/.test(l) ? "purple" : ""];
  if (/expense/.test(l)) return ["collections", "navy"];
  if (/vacant|area/.test(l)) return ["area", "blue"];
  if (/pipeline|deal|space/.test(l)) return ["leasing", "blue"];
  if (/activity/.test(l)) return ["activity", "navy"];
  if (/tenant/.test(l)) return ["tenants", "navy"];
  if (/propert/.test(l)) return ["properties", "navy"];
  return ["dashboard", "navy"];
}

/* ---------------- Building blocks ---------------- */
function statCard(label, value, note, onclick, warn) {
  const [ic, tone] = statIcon(label);
  return `<div class="stat-card ${onclick ? "click" : ""} ${warn ? "warn" : ""}" ${onclick ? `onclick="${onclick}"` : ""}>
    <div class="stat-icon ${warn ? "red" : tone === "red" ? "navy" : tone}">${icon(ic)}</div>
    <div class="stat-main"><div class="stat-label">${esc(label)}</div><div class="stat-value">${value}</div>${note ? `<div class="stat-note">${note}</div>` : ""}</div></div>`;
}
function card(title, body, actions = "") { return `<div class="card"><div class="card-header"><h3>${esc(title)}</h3><div>${actions}</div></div><div class="card-body">${body}</div></div>`; }
function info(label, value) { return `<div class="info-item"><div class="info-label">${esc(label)}</div><div class="info-value">${value ?? "—"}</div></div>`; }
function listingBadge(type) {
  if (!type) return "";
  return `<span class="listing-badges">${type === "both" ? `<span class="lb lb-both">Lease + Sale</span>` : type === "lease" ? `<span class="lb lb-lease">For Lease</span>` : `<span class="lb lb-sale">For Sale</span>`}</span>`;
}
function statusBadge(s) { const m = { Active: "b-ok", Sold: "b-gray", Leased: "b-ok", Vacant: "b-bad", "Not available": "b-gray" }; return `<span class="badge ${m[s] || "b-gold"}">${esc(s || "—")}</span>`; }
function select(options, value, onchange, placeholder) {
  return `<select onchange="${onchange}">${placeholder != null ? `<option value="">${esc(placeholder)}</option>` : ""}${options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value ?? "") ? "selected" : ""}>${esc(l)}</option>`; }).join("")}</select>`;
}
function arToggle(screen) { return `<label class="toggle"><input type="checkbox" ${state.showAR[screen] ? "checked" : ""} onchange="state.showAR['${screen}']=this.checked;render()"> Show AR</label>`; }

/* Table: cols = [{h, r: row=>html, cls}] */
function table(cols, rows, kind, idf = r => r.id, foot) {
  if (!rows.length) return `<div class="empty">No records yet. Admins can load data on the Data Uploads page.</div>`;
  return `<div class="data-table"><table><thead><tr>${cols.map(c => `<th class="${c.cls || ""}">${c.hh ?? esc(c.h)}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(r => `<tr ${kind ? rowAttrs(kind, idf(r)) : ""}>${cols.map(c => `<td class="${c.cls || ""}">${c.r(r)}</td>`).join("")}</tr>`).join("")}</tbody>
  ${foot ? `<tfoot><tr>${cols.map(c => `<td class="${c.cls || ""}" style="font-weight:800;border-top:2px solid var(--navy)">${foot[c.h] ?? ""}</td>`).join("")}</tr></tfoot>` : ""}</table></div>`;
}

/* Popups */
function popup(title, sub, body, foot, wide) {
  return `<div class="popup" style="${wide ? "width:760px" : ""}"><div class="popup-header"><div><h2>${title}</h2>${sub ? `<div class="hint" style="margin-top:4px">${sub}</div>` : ""}</div>
    <button class="x-btn" onclick="setState({preview:null,modal:null})">×</button></div><div class="popup-body">${body}</div>${foot ? `<div class="popup-foot">${foot}</div>` : ""}</div>`;
}
function fullScreen(title, sub, body, actions = "") {
  return `<div class="fs-header"><div><div class="fs-kicker">${sub || ""}</div><h2>${title}</h2></div>
    <div style="display:flex;gap:8px;align-items:center">${actions}<button class="btn" onclick="setState({full:null})">Close ✕</button></div></div><div class="fs-body">${body}</div>`;
}
const fullBtn = (kind, id) => `<button class="btn primary" onclick="openFull('${kind}','${esc(id)}')">Open full view</button>`;

/* Forms: fields = [{k, label, type, options, value, span}] */
function formFields(fields) {
  return fields.map(f => {
    const v = f.value ?? "";
    let input;
    if (f.type === "select") input = `<select name="${f.k}">${(f.options || []).map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? "selected" : ""}>${esc(ol)}</option>`; }).join("")}</select>`;
    else if (f.type === "textarea") input = `<textarea name="${f.k}">${esc(v)}</textarea>`;
    else if (f.type === "checkbox") input = `<input type="checkbox" name="${f.k}" ${v ? "checked" : ""} style="width:auto">`;
    else if (f.type === "access") input = accessGrid(f.k, f.value || {});
    else if (f.type === "file") input = `<input type="file" name="${f.k}" ${f.multiple ? "multiple" : ""}>`;
    else input = `<input name="${f.k}" type="${f.type || "text"}" value="${esc(v)}" ${f.step ? `step="${f.step}"` : ""}>`;
    return `<div class="form-row" ${f.span ? `style="grid-column:span ${f.span}"` : ""}><label>${esc(f.label)}</label>${input}</div>`;
  }).join("");
}
/* None / View / Edit for each section. Reads back as name = { section: level }. */
function accessGrid(k, v) {
  const lbl = { none: "None", view: "View", edit: "Edit" };
  return `<div class="access-grid">${SECTIONS.map(sec => `<div class="access-row"><span>${esc(sec.label)}</span><div class="seg">${ACCESS_LEVELS.map(l => {
    const off = l === "edit" && sec.noEdit;
    return `<label class="${off ? "off" : ""}" title="${off ? "Only admins can edit users" : ""}"><input type="radio" name="${k}.${sec.key}" value="${l}" ${(v[sec.key] || "none") === l ? "checked" : ""} ${off ? "disabled" : ""}><span>${lbl[l]}</span></label>`;
  }).join("")}</div></div>`).join("")}</div>`;
}
function readForm(el) {
  const o = {};
  el.querySelectorAll("[name]").forEach(i => {
    if (i.type === "radio") { if (!i.checked) return; const [k, sub] = i.name.split("."); if (sub) { (o[k] = o[k] || {})[sub] = i.value; } else o[k] = i.value; return; }
    o[i.name] = i.type === "checkbox" ? i.checked : i.type === "number" ? (i.value === "" ? null : +i.value) : i.type === "file" ? i.files : i.value.trim();
  });
  return o;
}
/* Generic modal form. onSave(values) returns false to keep it open. */
const MODAL_HANDLERS = {};
function openForm(title, fields, onSave, opts = {}) {
  MODAL_HANDLERS.save = onSave;
  setState({ modal: { title, html: `<div class="${opts.cols === 3 ? "form-3" : opts.cols === 1 ? "" : "form-2"}">${formFields(fields)}</div>`, saveLabel: opts.saveLabel || "Save", footLeft: opts.footLeft || "" } });
}
async function submitModal() {
  const el = document.getElementById("modal-form"); const vals = readForm(el);
  const r = await MODAL_HANDLERS.save(vals); if (r !== false) setState({ modal: null });
}
function renderModal(m) {
  return `<div class="overlay" style="z-index:200" onclick="if(event.target===this)setState({modal:null})"><div class="popup modal-sm" style="width:${m.width || 560}px">
    <div class="popup-header"><h2>${esc(m.title)}</h2><button class="x-btn" onclick="setState({modal:null})">×</button></div>
    <div class="popup-body" id="modal-form">${m.html}</div>
    <div class="popup-foot">${m.footLeft ? `<div style="margin-right:auto">${m.footLeft}</div>` : ""}<button class="btn" onclick="setState({modal:null})">Cancel</button>${m.saveLabel ? `<button class="btn gold" onclick="submitModal()">${esc(m.saveLabel)}</button>` : ""}</div></div></div>`;
}
const userOptions = (role, blank = "— Unassigned —") => [["", blank], ...DB.all("users").filter(u => !role || u.role === role || u.role === "Admin").map(u => [u.id, u.name])];
const fundOptions = () => DB.all("funds").map(f => [f.id, f.name]).sort((a, b) => a[1].localeCompare(b[1]));

/* ---------------- Navigation & shell ---------------- */
/* Sidebar: top-level menus (Leasing and Financials have sub menus), then the Admin section pinned at the bottom. */
const NAV_MAIN = [
  { key: "dashboard", label: "Dashboard", icon: "dashboard", sub: "Portfolio at a glance" },
  { key: "properties", label: "Properties", icon: "properties", sub: "Every property, unit and listing" },
  { key: "leasingGroup", label: "Leasing", icon: "leasing", children: [
    { key: "leasing", label: "Leasing & Sales", icon: "leasing", sub: "Lease and sale pipelines" },
    { key: "tenants", label: "Tenants", icon: "tenants", sub: "Leases, rent and expirations" },
  ] },
  { key: "collections", label: "Collections", icon: "collections", sub: "AR and collections activity" },
  { key: "financials", label: "Financials", icon: "financials", children: [
    { key: "funds", label: "Funds", icon: "funds", sub: "Funds and everything they hold" },
    { key: "entities", label: "Entities", icon: "entities", sub: "LLCs and the properties they own" },
  ] },
  { key: "knowledge", label: "Knowledge Center", icon: "book", sub: "Mon Ami processes and SOPs" },
];
const NAV_ADMIN = [
  { key: "uploads", label: "Data Uploads", icon: "uploads", admin: 1, sub: "Load CSV and Excel files" },
  { key: "users", label: "Mon Ami Users", icon: "users", sub: "Team members, roles and access" },
];
const NAV = [...NAV_MAIN.flatMap(n => n.children ? n.children : [n]), ...NAV_ADMIN];
function toggleNavGroup(key) { const o = { ...(state.navOpen || {}) }; o[key] = !navGroupOpen(key); setState({ navOpen: o }); }
function navGroupOpen(key) { const o = state.navOpen?.[key]; return o != null ? o : true; }
function navButton(n, child) {
  return `<button class="nav-btn ${child ? "child" : ""} ${state.page === n.key ? "active" : ""}" onclick="navTo('${n.key}')" title="${esc(n.label)}">${icon(n.icon)}<span class="nav-label">${esc(n.label)}</span></button>`;
}
function navHtml() {
  const main = NAV_MAIN.map(n => {
    if (n.key === "knowledge") return AUTH.can(n.key) ? kcNav(n) : "";   // its menus and submenus come from the Knowledge Center
    if (!n.children) return AUTH.can(n.key) ? navButton(n) : "";
    const kids = n.children.filter(c => AUTH.can(c.key)); if (!kids.length) return "";
    const open = navGroupOpen(n.key), hasActive = kids.some(c => c.key === state.page);
    return `<button class="nav-btn parent ${hasActive ? "has-active" : ""}" onclick="toggleNavGroup('${n.key}')" title="${esc(n.label)}">${icon(n.icon)}<span class="nav-label">${esc(n.label)}</span><span class="nav-caret ${open ? "open" : ""}">${icon("chevR", "ico sm")}</span></button>
      ${open || !state.sidebarOpen ? `<div class="nav-children">${kids.map(c => navButton(c, true)).join("")}</div>` : ""}`;
  }).join("");
  const admin = NAV_ADMIN.filter(n => AUTH.can(n.key));
  return `<nav>${main}</nav><div class="nav-bottom"><div class="nav-group">Admin</div>${admin.map(n => navButton(n)).join("")}</div>`;
}
const PAGES = {}, PREVIEW = {}, FULL = {};
/* Access gates: sections set to None are hidden and blocked, previews included. */
const kindAllowed = kind => !KIND_SECTION[kind] || AUTH.can(KIND_SECTION[kind]);
const sectionLabel = key => SECTIONS.find(s => s.key === key)?.label || NAV.find(n => n.key === key)?.label || key;
const noAccessText = kind => `<div class="empty">You don't have access to ${esc(sectionLabel(KIND_SECTION[kind] || kind))}. Ask an admin if you need it.</div>`;
const noAccess = label => card(label, `<div class="empty">You don't have access to ${esc(label)}. Ask an admin if you need it.</div>`);

function globalSearchResults(q) {
  q = norm(q); if (q.length < 2) return [];
  const hit = s => norm(s).includes(q);
  // Typing a Yardi property code (P0000123, or its start such as P00001) also finds the property's LLC and fund(s).
  const isCode = /^p\d+$/.test(q.replace(/\s+/g, ""));
  const codeHit = p => isCode && norm(p.code).replace(/\s+/g, "").startsWith(q.replace(/\s+/g, "")) || hit(p.code);
  const props = DB.all("properties").filter(p => codeHit(p) || hit(p.name) || hit(p.address) || hit(p.city));
  const byCode = isCode ? props.filter(codeHit) : [];
  const codeEnts = new Map(), codeFunds = new Map();
  byCode.forEach(p => {
    const e = REL.entityOf(p); if (e) codeEnts.set(e.id, (codeEnts.get(e.id) || []).concat(p.code));
    REL.fundsOfProperty(p).forEach(f => codeFunds.set(f.id, (codeFunds.get(f.id) || []).concat(p.code)));
  });
  const codes = list => " · owns " + (list.length > 2 ? list.length + " matching properties" : list.map(c => String(c).toUpperCase()).join(", "));
  const funds = DB.all("funds").filter(f => hit(f.name) || hit(f.code) || codeFunds.has(f.id));
  const ents = DB.all("entities").filter(e => hit(e.name) || hit(e.code) || codeEnts.has(e.id));
  const pRows = props.sort((a, b) => codeHit(b) - codeHit(a)).map(p => ({ kind: "property", id: p.id, label: p.name, sub: "Property · " + (p.code ? String(p.code).toUpperCase() : "") }));
  const fRows = funds.map(f => ({ kind: "fund", id: f.id, label: f.name, sub: "Fund" + (codeFunds.has(f.id) ? codes(codeFunds.get(f.id)) : "") }));
  const eRows = ents.map(e => ({ kind: "entity", id: e.id, label: e.name, sub: "Entity" + (codeEnts.has(e.id) ? codes(codeEnts.get(e.id)) : "") }));
  // For a code, show the property first (up to 4), then its LLC and fund(s).
  const ordered = isCode ? [...pRows.slice(0, 4), ...eRows, ...fRows, ...pRows.slice(4)] : [...fRows, ...eRows, ...pRows];
  return [
    ...ordered,
    ...DB.all("tenants").filter(t => hit(t.name) || hit(t.code)).map(t => ({ kind: "tenant", id: t.id, label: t.name, sub: "Tenant · " + (t.code || "") })),
    ...(typeof kcVisible === "function" ? kcVisible() : []).filter(a => hit(a.title) || hit(a.summary)).map(a => ({ kind: "article", id: a.id, label: a.title, sub: kcPathText(a.menuId) })),
  ].filter(r => AUTH.can(KIND_SECTION[r.kind])).slice(0, 12);
}

/* Sign-in screens (shared mode only) */
function authScreen() {
  if (!SHARED) return null;
  const wrap = inner => `<div class="auth-wrap"><div class="auth-card"><div class="auth-logo"><img src="assets/logo.png" alt="Mon Ami Real Estate"></div><div class="auth-body">${inner}</div></div></div>`;
  if (!DB.backend.session) {
    if (state.otpSent) return wrap(`<h3 style="margin-bottom:8px">Check your email</h3><p class="hint">We sent ${state.otpSent.reset ? "a password reset link" : "a sign-in link"} to <b>${esc(state.otpSent.email)}</b>. Open it on this device to continue.</p><button class="btn" style="margin-top:14px" onclick="setState({otpSent:null})">Back to sign in</button>`);
    const em = `<div class="form-row"><label>Work email</label><input id="login-email" type="email" placeholder="you@monamire.com" value="${esc(state.loginEmail || "")}" oninput="state.loginEmail=this.value" onkeydown="if(event.key==='Enter')${state.loginMode === "link" ? "sendLogin()" : "document.getElementById('login-pw').focus()"}"></div>`;
    if (state.loginMode === "link") return wrap(`<h3>Sign in to Mon Ami ERP</h3><p class="hint" style="text-align:center;margin-bottom:18px">We'll email you a secure sign-in link.</p>${em}<button class="btn gold" onclick="sendLogin()">Email me a sign-in link</button><p class="hint auth-alt"><span class="link" onclick="setState({loginMode:null})">Sign in with a password instead</span></p>`);
    return wrap(`<h3>Sign in to Mon Ami ERP</h3><p class="hint" style="text-align:center;margin-bottom:18px">Use your work email and password.</p>${em}
      <div class="form-row"><label>Password</label><input id="login-pw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')passwordLogin()"></div>
      <button class="btn gold" onclick="passwordLogin()">Sign in</button>
      <p class="hint auth-alt"><span class="link" onclick="sendReset()">Forgot password?</span> · <span class="link" onclick="setState({loginMode:'link'})">Email me a sign-in link</span></p>
      <p class="hint auth-alt">New to Mon Ami ERP? Open the email an admin sent you, or use "Email me a sign-in link" and choose a password after you sign in.</p>`);
  }
  if (AUTH.needsPassword) return wrap(`<h3 style="margin-bottom:8px">${sessionStorage.getItem("monami-recovery") === "1" ? "Choose a new password" : "Create your password"}</h3><p class="hint" style="margin-bottom:12px">Signed in as <b>${esc(AUTH.email)}</b>. You'll use this password to sign in next time.</p>
    <div class="form-row"><label>New password (at least 8 characters)</label><input id="pw1" type="password" autocomplete="new-password"></div>
    <div class="form-row"><label>Confirm password</label><input id="pw2" type="password" autocomplete="new-password" onkeydown="if(event.key==='Enter')savePassword()"></div>
    <button class="btn gold" onclick="savePassword()">Save password</button><p class="hint auth-alt"><span class="link" onclick="AUTH.signOut()">Sign out</span></p>`);
  if (!DB.all("users").length) return wrap(`<h3 style="margin-bottom:8px">Set up the first admin</h3><p class="hint" style="margin-bottom:12px">No Mon Ami users exist yet. You'll be the first admin as <b>${esc(AUTH.email)}</b>.</p><div class="form-row"><label>Your name</label><input id="boot-name"></div><button class="btn gold" style="width:100%" onclick="bootstrapAdmin()">Continue</button>`);
  if (!AUTH.current.id) return wrap(`<h3 style="margin-bottom:8px">Access pending</h3><p class="hint"><b>${esc(AUTH.email)}</b> isn't on the Mon Ami Users list yet. Ask an admin to add this email, then reload.</p><button class="btn" style="margin-top:14px" onclick="AUTH.signOut()">Sign out</button>`);
  return null;
}
const loginEmail = () => { const email = document.getElementById("login-email").value.trim(); if (!/.+@.+\..+/.test(email)) { toast("Enter your email address"); return null; } return email; };
const appUrl = () => location.origin + location.pathname;
async function sendLogin() {
  const email = loginEmail(); if (!email) return;
  const { error } = await DB.backend.client.auth.signInWithOtp({ email, options: { emailRedirectTo: appUrl() } });
  if (error) return toast(error.message); setState({ otpSent: { email } });
}
async function passwordLogin() {
  const email = loginEmail(); if (!email) return; const password = document.getElementById("login-pw").value;
  if (!password) return toast("Enter your password");
  const { error } = await DB.backend.client.auth.signInWithPassword({ email, password });
  if (error) toast(/invalid/i.test(error.message) ? "Wrong email or password. New here, or never set a password? Use \"Email me a sign-in link\"." : error.message);
}
async function sendReset() {
  const email = loginEmail(); if (!email) return;
  const { error } = await DB.backend.client.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
  if (error) return toast(error.message); setState({ otpSent: { email, reset: true } });
}
async function savePassword() {
  const a = document.getElementById("pw1").value, b = document.getElementById("pw2").value;
  if (a.length < 8) return toast("Use at least 8 characters"); if (a !== b) return toast("The two passwords don't match");
  const { data, error } = await DB.backend.client.auth.updateUser({ password: a, data: { password_set: true } });
  if (error) return toast(error.message);
  if (data?.user) DB.backend.session = { ...DB.backend.session, user: data.user };
  sessionStorage.removeItem("monami-recovery"); toast("Password saved"); render();
}
async function bootstrapAdmin() {
  const name = document.getElementById("boot-name").value.trim(); if (!name) return toast("Enter your name");
  const row = { id: uid("users"), name, email: AUTH.email, role: "Admin" };
  const { error } = await DB.backend.client.from("records").insert(DB.backend._row("users", row));
  if (error) return toast(error.message);
  DB.data.users.push(row); DB.reindex(); render();
}

function render() {
  const gate = authScreen(); if (gate) { document.getElementById("app").innerHTML = gate; return; }
  const s = state, me = AUTH.current;
  const results = globalSearchResults(s.search);
  const focus = document.activeElement?.id, navTop = document.querySelector(".sidebar nav")?.scrollTop || 0;
  const cur = NAV.find(n => n.key === s.page) || NAV[0];
  const initials = esc((me.name || "G").split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase());
  document.getElementById("app").innerHTML = `
    <div class="sidebar ${s.sidebarOpen ? "" : "collapsed"}">
      <div class="sidebar-logo"><div class="logo-mark">${icon("properties")}</div><div class="logo-text"><b>MON AMI</b><span>Real Estate ERP</span></div></div>
      ${navHtml()}
      <div class="sidebar-foot"><button class="sidebar-toggle" onclick="setState({sidebarOpen:${!s.sidebarOpen}})" title="${s.sidebarOpen ? "Collapse" : "Expand"} menu">${icon(s.sidebarOpen ? "chevL" : "chevR")}${s.sidebarOpen ? `<span class="nav-label">Collapse</span>` : ""}</button></div>
    </div>
    <div class="main-wrap">
      <div class="header">
        <div><h1>${esc(cur.label)}</h1><div class="header-sub">${esc(cur.sub || "")}</div></div>
        <div class="header-right">
          <div style="position:relative">
            <div class="search-box">${icon("search", "ico")}<input id="gsearch" placeholder="Search funds, entities, properties, tenants" value="${esc(s.search)}" oninput="state.search=this.value;render()"></div>
            ${results.length ? `<div class="search-results">${results.map(r => `<div class="search-item" onclick="state.search='';openFull('${r.kind}','${esc(r.id)}')"><span class="search-kind">${esc(r.kind)}</span><div style="min-width:0"><div class="cta-title">${esc(r.label)}</div><div class="cta-sub">${esc(r.sub)}</div></div></div>`).join("")}</div>` : ""}
          </div>
          <button class="icon-btn" title="Calls to action on the dashboard" onclick="navTo('dashboard')">${icon("bell")}</button>
          <div class="user-chip">
            <div class="avatar">${initials}</div>
            ${SHARED ? `<div><div class="user-name">${esc(me.name)}</div><div class="user-role">${esc(me.role || "")} · <span class="link" onclick="AUTH.signOut()">Sign out</span></div></div>`
            : `<div class="header-user" title="Browser-only mode: pick who you are. Data is saved in this browser until the shared database is connected.">
              ${select(DB.all("users").map(u => [u.id, u.name]), me.id, "AUTH.set(this.value);render()", DB.all("users").length ? null : "Guest (Admin)")}
              <div class="user-role">${esc(me.role || "")} · <span style="color:var(--gold)">browser-only</span></div>
            </div>`}
          </div>
        </div>
      </div>
      <div class="main-content">${AUTH.can(cur.key) ? (PAGES[s.page] || PAGES.dashboard)() : noAccess(cur.label)}</div>
      ${s.full && FULL[s.full.kind] ? `<div class="fullscreen">${kindAllowed(s.full.kind) ? FULL[s.full.kind](s.full.id) : fullScreen("No access", "", noAccessText(s.full.kind))}</div>` : ""}
    </div>
    ${s.preview && PREVIEW[s.preview.kind] ? `<div class="overlay" onclick="if(event.target===this)setState({preview:null})">${kindAllowed(s.preview.kind) ? PREVIEW[s.preview.kind](s.preview.id) : popup("No access", "", noAccessText(s.preview.kind))}</div>` : ""}
    ${s.modal ? renderModal(s.modal) : ""}`;
  document.querySelector(".sidebar nav").scrollTop = navTop;
  saveView();
  if (focus === "gsearch") { const i = document.getElementById("gsearch"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || (document.getElementById("kc-editor") && !state.modal)) return;   // the editor stays open
  if (state.modal) setState({ modal: null }); else if (state.preview) setState({ preview: null }); else if (state.full) setState({ full: null }); else if (state.search) setState({ search: "" });
});

/* Hover tips: any element with data-tip shows it in a small box under it (kept inside the window). */
(function () {
  let tip = null;
  document.addEventListener("mouseover", e => {
    const el = e.target.closest && e.target.closest("[data-tip]");
    if (!el) { if (tip) { tip.remove(); tip = null; } return; }
    if (!tip) { tip = document.createElement("div"); tip.className = "tip"; document.body.appendChild(tip); }
    tip.textContent = el.getAttribute("data-tip");
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + "px";
    tip.style.top = (r.bottom + 6 + h > window.innerHeight ? r.top - h - 6 : r.bottom + 6) + "px";
  });
  document.addEventListener("scroll", () => { if (tip) { tip.remove(); tip = null; } }, true);
})();
