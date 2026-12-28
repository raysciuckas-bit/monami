/* =====================================================================
   Leasing & Sales CRM
   Two parallel pipelines. A property can be listed for lease, sale or both.
   Lease pipeline: every vacant space unless marked "not available", plus
   leased spaces expiring by a date the user picks (off by default).
   Sale pipeline: every property listed for sale.
   ===================================================================== */
const STAGES = {
  lease: ["Available", "Showings", "LOI", "Due Diligence", "Lease Execution", "Move In"],
  sale: ["Listed", "Showings", "LOI", "Due Diligence", "Contract Execution", "Closing"],
};
const MILESTONES = { lease: STAGES.lease.slice(1), sale: STAGES.sale.slice(1) };
const ACT_ICON = { Showing: "SH", Showings: "SH", LOI: "LOI", "Due Diligence": "DD", "Lease Execution": "LE", "Contract Execution": "CE", "Move In": "MI", Closing: "CL", Note: "N", Call: "☎", Link: "🔗", Collateral: "📎", Assignment: "→", Stage: "»", Tenant: "T" };

/* ---------- Build the list of spaces in each pipeline ---------- */
const listingId = (pipeline, pid, unitKey) => pipeline === "sale" ? `L-sale-${pid}` : `L-lease-${pid}-${unitKey || "all"}`;

function leaseSpaces(expiringBy) {
  const out = [];
  DB.all("properties").filter(p => (p.status || "Active") !== "Sold").forEach(p => {
    const units = REL.setUpUnitsOf(p.id);
    if (units.length) {
      units.forEach(u => {
        if (u.status !== "Leased") { if (!u.notAvailable) out.push(space("lease", p, u)); return; }
        if (!expiringBy) return;
        const t = REL.tenantOfUnit(u) || DB.all("tenants").find(x => x.propertyId === p.id && norm(x.suite) === norm(u.unit));
        if (t?.leaseEnd && t.leaseEnd <= expiringBy) out.push(space("lease", p, u, t));
      });
      if (expiringBy) REL.tenantsOf(p.id).filter(t => t.leaseEnd && t.leaseEnd <= expiringBy && t.leaseEnd >= addDays(today(), -365) && !units.some(u => norm(u.unit) === norm(t.suite)))
        .forEach(t => out.push(space("lease", p, { id: "t-" + t.id, unit: t.suite || "—", area: null, status: "Leased" }, t)));
    } else {
      // No unit detail loaded: a property listed for lease is one space.
      const l = DB.get("listings", listingId("lease", p.id));
      if ((p.listForLease || l) && !l?.notAvailable) out.push(space("lease", p, null));
    }
  });
  return out;
}
function saleSpaces() { return DB.all("properties").filter(p => p.listForSale && (p.status || "Active") !== "Sold" || DB.get("listings", listingId("sale", p.id))?.closed === false && p.listForSale).map(p => space("sale", p, null)); }
function addDays(d, n) { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }

function space(pipeline, p, u, tenant) {
  const id = listingId(pipeline, p.id, u?.id);
  const l = DB.get("listings", id) || {};
  const acts = REL.activityOf(id);
  return {
    id, pipeline, p, u, tenant, listing: l,
    stage: (!l.closed && l.stage) || STAGES[pipeline][0],   // a closed cycle that's vacant again starts over
    repId: l.repId || p.leasingRepId || null,
    broker: l.brokerName ? { name: l.brokerName, phone: l.brokerPhone, email: l.brokerEmail, start: l.brokerStart, exp: l.brokerExpiration } : { name: p.brokerName, phone: p.brokerPhone, email: p.brokerEmail, start: p.brokerStart, exp: p.brokerExpiration },
    last: acts[0], acts, expiring: !!tenant,
    label: u ? `${p.name} · Suite ${u.unit}` : p.name,
  };
}
function spaceById(id) {
  const m = id.match(/^L-(lease|sale)-(.+?)(?:-(all|[^-]+_.+|t-.+|[^-]+))?$/);
  const l = DB.get("listings", id);
  const pid = l?.propertyId || (m && (m[1] === "sale" ? id.slice(7) : null));
  const p = DB.get("properties", pid) || DB.all("properties").find(x => id.startsWith(`L-lease-${x.id}-`) || id === `L-sale-${x.id}`);
  if (!p) return null;
  const pipeline = id.startsWith("L-sale-") ? "sale" : "lease";
  if (pipeline === "sale") return space("sale", p, null);
  const ukey = id.slice(`L-lease-${p.id}-`.length);
  if (ukey === "all") return space("lease", p, null);
  if (ukey.startsWith("t-")) { const t = DB.get("tenants", ukey.slice(2)); return space("lease", p, { id: ukey, unit: t?.suite || "—", status: "Leased" }, t); }
  const u = DB.get("units", ukey); const t = u && u.status === "Leased" ? REL.tenantOfUnit(u) : null;
  return space("lease", p, u, t);
}
function ensureListing(sp, reopen = true) {
  const ex = DB.get("listings", sp.id);
  if (ex?.closed && reopen) { ex.closed = false; ex.stage = STAGES[sp.pipeline][0]; ex.reopenedAt = new Date().toISOString(); DB.upsert("listings", ex); }
  return ex || DB.upsert("listings", { id: sp.id, pipeline: sp.pipeline, propertyId: sp.p.id, unitId: sp.u?.id || null, stage: sp.stage, createdAt: new Date().toISOString() });
}
function logActivity(sp, a) {
  ensureListing(sp, false);
  return DB.upsert("leasingActivity", { listingId: sp.id, pipeline: sp.pipeline, propertyId: sp.p.id, unitId: sp.u?.id || null, by: AUTH.current.id, byName: AUTH.current.name, createdAt: new Date().toISOString(), date: today(), ...a });
}

/* ---------- Filtering ---------- */
function pipelineSpaces() {
  const fl = F("leasing"), pipe = fl.pipeline || "lease";
  let rows = pipe === "sale" ? saleSpaces() : leaseSpaces(fl.expBy || null);
  if (fl.fund) { const ids = new Set(REL.propertiesOfFund(fl.fund).map(p => p.id)); rows = rows.filter(s => ids.has(s.p.id)); }
  if (fl.type) rows = rows.filter(s => s.p.type === fl.type);
  if (fl.rep) rows = rows.filter(s => fl.rep === "none" ? !s.repId : s.repId === fl.rep);
  if (fl.broker) rows = rows.filter(s => fl.broker === "none" ? !s.broker.name : s.broker.name === fl.broker);
  if (fl.state) rows = rows.filter(s => s.p.state === fl.state);
  if (fl.stale) rows = rows.filter(s => !s.last || daysSince(s.last.createdAt || s.last.date) > 14);
  if (fl.q) rows = rows.filter(s => [s.label, s.p.code, s.p.city, s.broker.name, s.tenant?.name].some(x => norm(x).includes(norm(fl.q))));
  return rows.sort((a, b) => a.label.localeCompare(b.label));
}

/* ---------- Page ---------- */
PAGES.leasing = () => {
  const fl = F("leasing"), pipe = fl.pipeline || "lease", view = fl.view || "board";
  const rows = pipelineSpaces();
  const all = DB.all("properties");
  const brokers = [...new Set([...all.map(p => p.brokerName), ...DB.all("listings").map(l => l.brokerName)].filter(Boolean))].sort();
  const types = PROP_TYPES;
  const states = [...new Set(all.map(p => p.state).filter(Boolean))].sort();
  const leaseCount = leaseSpaces(null).length, saleCount = saleSpaces().length;
  const vacantSF = rows.filter(s => !s.expiring).reduce((a, s) => a + (+s.u?.area || (s.u ? 0 : M.propertyStats(s.p).vacantArea) || 0), 0);
  const active = rows.filter(s => STAGES[pipe].indexOf(s.stage) > 0).length;
  const noBroker = rows.filter(s => !s.broker.name).length;
  const stale = rows.filter(s => !s.last || daysSince(s.last.createdAt || s.last.date) > 14).length;

  const filters = `<div class="toolbar">
      <div class="seg"><button class="${pipe === "lease" ? "on" : ""}" onclick="setF('leasing','pipeline','lease')">Lease pipeline (${leaseCount})</button><button class="${pipe === "sale" ? "on" : ""}" onclick="setF('leasing','pipeline','sale')">Sale pipeline (${saleCount})</button></div>
      <div class="seg"><button class="${view === "board" ? "on" : ""}" onclick="setF('leasing','view','board')">Board</button><button class="${view === "list" ? "on" : ""}" onclick="setF('leasing','view','list')">List</button></div>
      <div class="page-actions">${AUTH.canEdit("leasing") ? `<button class="btn gold" onclick="pickPropertyToList()">+ List a property</button>` : ""}</div></div>
    <div class="toolbar">
      <input placeholder="Search space, broker, tenant" value="${esc(fl.q || "")}" onchange="setF('leasing','q',this.value)" style="padding:7px 10px;border:1px solid var(--line);border-radius:7px;font-size:13px">
      ${select(fundOptions(), fl.fund, "setF('leasing','fund',this.value)", "All funds")}
      ${select(types, fl.type, "setF('leasing','type',this.value)", "All types")}
      ${select(states, fl.state, "setF('leasing','state',this.value)", "All states")}
      ${select([["none", "No rep assigned"], ...userOptions("Leasing Rep").slice(1)], fl.rep, "setF('leasing','rep',this.value)", "All leasing reps")}
      ${select([["none", "No broker"], ...brokers], fl.broker, "setF('leasing','broker',this.value)", "All brokers")}
      ${pipe === "lease" ? `<label class="toggle" title="Also show leased spaces whose lease ends by this date">Leases expiring by <input type="date" value="${esc(fl.expBy || "")}" onchange="setF('leasing','expBy',this.value||null)" style="width:auto;padding:5px 8px;border:1px solid var(--line);border-radius:7px">${fl.expBy ? `<span class="link" onclick="setF('leasing','expBy',null)">clear</span>` : ""}</label>` : ""}
      ${fl.stale ? `<span class="chip" onclick="setF('leasing','stale',null)">No activity in 14 days ✕</span>` : ""}
    </div>`;
  const stats = `<div class="grid-4 mb">
    ${statCard(pipe === "lease" ? "Spaces in pipeline" : "Properties for sale", num(rows.length), pipe === "lease" ? `${num(vacantSF)} SF vacant${fl.expBy ? ` · ${rows.filter(s => s.expiring).length} expiring by ${fmtDate(fl.expBy)}` : ""}` : "")}
    ${statCard("Active deals", num(active), "Past " + STAGES[pipe][0].toLowerCase())}
    ${statCard("No broker", num(noBroker), "Click to filter", `setF('leasing','broker','none')`, noBroker > 0)}
    ${statCard("No activity in 14 days", num(stale), "Click to filter", `setF('leasing','stale',1)`, stale > 0)}</div>`;

  let body;
  if (view === "board") {
    body = `<div class="board">${STAGES[pipe].map(st => { const cards = rows.filter(s => s.stage === st); return `<div class="col"><div class="col-head"><span>${esc(st)}</span><span class="col-count">${cards.length}</span></div><div class="col-body">${cards.map(spaceCard).join("") || `<div class="hint" style="padding:8px">None</div>`}</div></div>`; }).join("")}</div>`;
  } else {
    body = card(`${pipe === "lease" ? "Lease" : "Sale"} pipeline (${rows.length})`, table([
      { h: "Space", r: s => `<b>${esc(s.label)}</b> ${listingBadge(M.listingType(s.p))}${s.expiring ? ` <span class="badge" style="background:#ece8fd;color:#5b3fd1">Expiring ${fmtDate(s.tenant.leaseEnd)}</span>` : ""}<div class="hint">${esc(s.p.code || "")} · ${esc(s.p.city || "")}</div>` },
      { h: "Stage", r: s => `<span class="badge b-gold">${esc(s.stage)}</span>` },
      ...(pipe === "lease" ? [{ h: "Area (SF)", cls: "r", r: s => num(s.u?.area) }] : [{ h: "Asking", cls: "r", r: s => money(s.p.askingPrice) }]),
      { h: "Leasing Rep", r: s => esc(REL.userName(s.repId)) },
      { h: "Broker", r: s => s.broker.name ? esc(s.broker.name) : `<span class="badge b-bad">None</span>` },
      { h: "Last Activity", r: s => s.last ? `${esc(s.last.type)} · ${fmtDate(s.last.date)}` : `<span class="hint">None</span>` },
    ], rows, "space"));
  }
  return filters + stats + body;
};
function spaceCard(s) {
  const d = s.last ? daysSince(s.last.createdAt || s.last.date) : null;
  return `<div class="kcard ${s.pipeline === "sale" ? "sale" : ""} ${s.expiring ? "expiring" : ""}" ${clickAttrs("space", s.id)}>
    <div class="kcard-title">${esc(s.u ? s.p.name : s.p.name)}</div>
    <div class="kcard-sub">${s.u ? "Suite " + esc(s.u.unit) + (s.u.area ? ` · ${num(s.u.area)} SF` : "") : esc([s.p.city, s.p.state].filter(Boolean).join(", "))}</div>
    <div style="margin-top:5px">${listingBadge(M.listingType(s.p))}${s.expiring ? ` <span class="lb" style="background:#ece8fd;color:#5b3fd1">Exp ${fmtDate(s.tenant.leaseEnd)}</span>` : ""}</div>
    <div class="kcard-row"><span class="hint">Rep</span><span>${esc(REL.userName(s.repId))}</span></div>
    <div class="kcard-row"><span class="hint">Broker</span><span>${esc(s.broker.name || "—")}</span></div>
    ${!s.broker.name ? `<div class="kcard-flag">No broker assigned</div>` : d == null ? `<div class="kcard-flag">No activity logged</div>` : d > 14 ? `<div class="kcard-flag">${d} days since last activity</div>` : `<div class="hint" style="font-size:10px;margin-top:5px">Last: ${esc(s.last.type)} · ${fmtDate(s.last.date)}</div>`}
  </div>`;
}

/* ---------- Preview & full view of a space ---------- */
PREVIEW.space = id => {
  const s = spaceById(id); if (!s) return "";
  return popup(`${esc(s.label)} ${listingBadge(M.listingType(s.p))}`, `${s.pipeline === "sale" ? "Sale" : "Lease"} pipeline · ${esc(s.p.code || "")}`, `
    ${stageBar(s, false)}
    <div class="info-grid" style="margin-top:12px">${info("Leasing Rep", esc(REL.userName(s.repId)))}${info("Broker", esc(s.broker.name || "—"))}${s.u ? info("Area", num(s.u.area) + " SF") + info("Asking Rent", money(s.u.monthlyRent)) : info("Asking Price", money(s.p.askingPrice)) + info("Fund", esc(REL.fundNames(s.p)))}
    ${s.tenant ? info("Current Tenant", esc(s.tenant.name)) + info("Lease End", fmtDate(s.tenant.leaseEnd)) : ""}</div>
    <div class="section-title">Recent activity</div>${s.acts.slice(0, 4).map(activityItem).join("") || `<div class="hint">No activity yet.</div>`}`,
    (AUTH.canEdit("leasing") ? `<button class="btn" onclick="addActivity('${esc(id)}','Note')">Add note</button><button class="btn" onclick="addActivity('${esc(id)}','Call')">Log call</button>` : "") + fullBtn("space", id));
};
function stageBar(s, clickable = true) {
  clickable = clickable && AUTH.canEdit("leasing");
  const st = STAGES[s.pipeline], i = st.indexOf(s.stage);
  return `<div class="stages">${st.map((x, j) => `<div class="stage ${j < i ? "done" : j === i ? "cur" : ""}" ${clickable ? `onclick="setStage('${esc(s.id)}','${esc(x)}')" title="Set stage to ${esc(x)}"` : ""}>${esc(x)}</div>`).join("")}</div>`;
}
function activityItem(a) {
  const file = a.fileId ? DB.get("files", a.fileId) : null;
  return `<div class="activity"><div class="act-icon">${esc(ACT_ICON[a.type] || a.type?.[0] || "•")}</div><div class="act-body">
    <div class="act-head"><span><b>${esc(a.type)}</b>${a.prospect ? " · " + esc(a.prospect) : ""}${a.count ? ` · ${num(a.count)}` : ""}</span><span>${fmtDate(a.date)} · ${esc(a.byName || REL.userName(a.by))}</span></div>
    ${a.text ? `<div class="act-text">${esc(a.text)}</div>` : ""}
    ${a.url ? `<div class="act-text"><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.urlLabel || a.url)}</a></div>` : ""}
    ${file ? `<div class="act-text">${fileLink(file)} <span class="hint">${num(file.size / 1024)} KB</span></div>` : ""}</div></div>`;
}
FULL.space = id => {
  const s = spaceById(id); if (!s) return `<div class="fs-body">This space is no longer in the pipeline. <button class="btn" onclick="setState({full:null})">Close</button></div>`;
  const l = s.listing, links = l.links || [], files = DB.where("files", f => f.listingId === id), ed = AUTH.canEdit("leasing");
  const fl = state.actFilter?.[id] || "";
  const acts = s.acts.filter(a => !fl || a.type === fl || (fl === "Milestones" && MILESTONES[s.pipeline].includes(a.type)));
  const counts = Object.fromEntries(MILESTONES[s.pipeline].map(m => [m, s.acts.filter(a => a.type === m).reduce((n, a) => n + (+a.count || 1), 0)]));
  const left = `
    ${card("Pipeline stage", stageBar(s) + (ed ? `<div class="hint">Click a stage to move this ${s.pipeline === "sale" ? "property" : "space"}. Logging a milestone below moves it forward automatically.</div>` : "") + `
      <div class="grid-${MILESTONES[s.pipeline].length > 4 ? 3 : 4}" style="margin-top:12px;gap:8px">${MILESTONES[s.pipeline].map(m => `<div class="info-item" style="text-align:center"><div class="info-label">${esc(m)}</div><div class="info-value" style="font-size:18px">${counts[m]}</div></div>`).join("")}</div>`)}
    <div style="height:18px"></div>
    ${card("Activity", `
      ${ed ? `<div class="toolbar" style="margin-bottom:8px">
        ${MILESTONES[s.pipeline].map(m => `<button class="btn" onclick="addActivity('${esc(id)}','${esc(m)}')">+ ${esc(m)}</button>`).join("")}
      </div>` : ""}
      <div class="toolbar">${ed ? `<button class="btn" onclick="addActivity('${esc(id)}','Note')">+ Broker note</button><button class="btn" onclick="addActivity('${esc(id)}','Call')">+ Call</button>` : ""}
        <span style="margin-left:auto">${select([["Milestones", "Milestones"], ...["Note", "Call", "Link", "Collateral", "Assignment", "Stage"].map(x => [x, x])], fl, `state.actFilter={...(state.actFilter||{}),'${esc(id)}':this.value};render()`, "All activity")}</span></div>
      ${acts.map(activityItem).join("") || `<div class="empty">No activity yet.</div>`}`)}`;
  const right = `
    ${card("Assignment", `<div class="info-grid">${info("Mon Ami Leasing Rep", esc(REL.userName(s.repId)))}${info("Broker", esc(s.broker.name || "—"))}${info("Broker Phone", s.broker.phone ? `<a href="tel:${esc(s.broker.phone)}">${esc(s.broker.phone)}</a>` : "—")}${info("Broker Email", s.broker.email ? `<a href="mailto:${esc(s.broker.email)}">${esc(s.broker.email)}</a>` : "—")}${info("Broker Start", fmtDate(s.broker.start))}${info("Broker Expiration", fmtDate(s.broker.exp))}</div>
      ${ed ? `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="assignSpace('${esc(id)}')">Assign rep / broker</button>${!l.brokerName && s.p.brokerName ? `<span class="hint" style="align-self:center">Broker comes from the property. Assigning here overrides it for this ${s.pipeline === "sale" ? "listing" : "space"}.</span>` : ""}</div>` : ""}`)}
    <div style="height:18px"></div>
    ${card("Space", `<div class="info-grid">${info("Property", nameLink("property", s.p.id, s.p.name))}${info("Code", esc(s.p.code))}${s.u ? info("Suite", esc(s.u.unit)) + info("Area", num(s.u.area) + " SF") + info("Type", esc(s.u.type || s.p.type)) + info("Asking Rent / mo", money(s.u.monthlyRent)) : info("Type", esc(s.p.type)) + info("Total Area", num(M.propertyStats(s.p).area) + " SF") + info("Asking Price", money(s.p.askingPrice)) + info("Appraised Value", money(s.p.appraisedValue))}
      ${info("Fund", esc(REL.fundNames(s.p) || "—"))}${info("Listing", listingBadge(M.listingType(s.p)))}${s.tenant ? info("Current Tenant", nameLink("tenant", s.tenant.id, s.tenant.name)) + info("Lease End", fmtDate(s.tenant.leaseEnd)) : ""}</div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        ${!ed ? "" : s.pipeline === "lease" ? `<button class="btn gold" onclick="addTenantFromSpace('${esc(id)}')">+ Add Tenant</button>` : `<button class="btn gold" onclick="markSold('${esc(id)}')">Mark property sold</button>`}
        ${ed && s.pipeline === "lease" && !s.expiring ? `<button class="btn" onclick="markNotAvailable('${esc(id)}')">Mark not available</button>` : ""}
      </div>`)}
    <div style="height:18px"></div>
    ${card("Listings & marketing collateral", `
      ${links.map((k, i) => `<div class="feed-item">🔗 <a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.label || k.url)}</a> <span class="hint">· ${esc(k.byName || "")} ${fmtDate(k.date)}</span> ${AUTH.canDelete() ? `<span class="link" style="float:right" onclick="removeLink('${esc(id)}',${i})">remove</span>` : ""}</div>`).join("")}
      ${files.map(f => `<div class="feed-item">${fileLink(f)} <span class="hint">· ${num(f.size / 1024)} KB · ${esc(f.byName || "")} ${fmtDate(f.createdAt)}</span></div>`).join("")}
      ${!links.length && !files.length ? `<div class="hint">No listing links or collateral yet.</div>` : ""}
      ${ed ? `<div style="margin-top:10px;display:flex;gap:8px"><button class="btn" onclick="addLink('${esc(id)}')">+ Listing link</button><button class="btn" onclick="uploadCollateral('${esc(id)}')">+ Upload collateral</button></div>` : ""}`)}`;
  return fullScreen(`${esc(s.label)} ${listingBadge(M.listingType(s.p))}`, `${s.pipeline === "sale" ? "Sale" : "Lease"} pipeline · ${esc(s.stage)}`, `<div class="two-col">${left ? `<div>${left}</div>` : ""}<div>${right}</div></div>`);
};

/* ---------- Actions ---------- */
function setStage(id, stage) {
  const s = spaceById(id); if (!s || s.stage === stage) return;
  const l = ensureListing(s); l.stage = stage; DB.upsert("listings", l);
  logActivity(s, { type: "Stage", text: `Stage changed from ${s.stage} to ${stage}` }); toast("Stage updated"); render();
}
function addActivity(id, type) {
  const s = spaceById(id); const milestone = MILESTONES[s.pipeline].includes(type);
  const fields = [{ k: "date", label: "Date", type: "date", value: today() }];
  if (milestone || type === "Call") fields.push({ k: "prospect", label: type === "Call" ? "With (broker or prospect)" : "Prospect / buyer", value: "" });
  if (type === "Showings") fields.push({ k: "count", label: "Number of showings", type: "number", value: 1 });
  if (type === "LOI") fields.push({ k: "amount", label: s.pipeline === "sale" ? "Offer price" : "Proposed rent / mo", type: "number" });
  fields.push({ k: "text", label: type === "Call" ? "Call notes" : "Notes", type: "textarea", span: 2 });
  openForm(`${type === "Note" ? "Broker note" : type === "Call" ? "Log a call" : "Log " + type} · ${s.label}`, fields, v => {
    if (!milestone && !v.text) { toast("Add a note"); return false; }
    const text = [v.amount ? (s.pipeline === "sale" ? "Offer " : "Proposed rent ") + money(v.amount) : "", v.text].filter(Boolean).join(". ");
    logActivity(s, { type, date: v.date || today(), prospect: v.prospect, count: v.count, text });
    if (milestone) { const st = STAGES[s.pipeline]; if (st.indexOf(type) > st.indexOf(s.stage)) { const l = ensureListing(s); l.stage = type; DB.upsert("listings", l); } }
    toast(`${type} logged`);
  });
}
function assignSpace(id) {
  const s = spaceById(id);
  openForm(`Assign · ${s.label}`, [
    { k: "repId", label: "Mon Ami leasing rep", type: "select", options: userOptions("Leasing Rep"), value: s.repId, span: 2 },
    { k: "brokerName", label: "Third-party broker", value: s.broker.name }, { k: "brokerPhone", label: "Broker phone", value: s.broker.phone },
    { k: "brokerEmail", label: "Broker email", value: s.broker.email }, { k: "brokerStart", label: "Broker start date", type: "date", value: s.broker.start },
    { k: "brokerExpiration", label: "Broker expiration", type: "date", value: s.broker.exp },
    { k: "applyAll", label: "Apply broker to every space at this property", type: "checkbox", value: false },
  ], v => {
    const l = ensureListing(s); const changes = [];
    if ((v.repId || null) !== (s.repId || null)) changes.push(`Leasing rep: ${REL.userName(s.repId)} → ${REL.userName(v.repId)}`);
    if ((v.brokerName || "") !== (s.broker.name || "")) changes.push(`Broker: ${s.broker.name || "none"} → ${v.brokerName || "none"}`);
    const b = { brokerName: v.brokerName, brokerPhone: v.brokerPhone, brokerEmail: v.brokerEmail, brokerStart: v.brokerStart, brokerExpiration: v.brokerExpiration };
    Object.assign(l, { repId: v.repId || null }, b); DB.upsert("listings", l);
    if (v.applyAll) { DB.upsert("properties", { ...s.p, ...b, leasingRepId: v.repId || s.p.leasingRepId }); DB.where("listings", x => x.propertyId === s.p.id && x.id !== l.id).forEach(x => DB.upsert("listings", { ...x, ...b })); }
    if (changes.length) logActivity(s, { type: "Assignment", text: changes.join("\n") });
    toast("Assignment saved");
  });
}
function editLeasingAssign(pid) {
  const p = DB.get("properties", pid);
  openForm(`Leasing assignment · ${p.name}`, [
    { k: "leasingRepId", label: "Mon Ami leasing rep", type: "select", options: userOptions("Leasing Rep"), value: p.leasingRepId, span: 2 },
    { k: "brokerName", label: "Broker", value: p.brokerName }, { k: "brokerPhone", label: "Broker phone", value: p.brokerPhone },
    { k: "brokerEmail", label: "Broker email", value: p.brokerEmail }, { k: "brokerStart", label: "Broker start date", type: "date", value: p.brokerStart },
    { k: "brokerExpiration", label: "Broker expiration", type: "date", value: p.brokerExpiration },
  ], v => { DB.upsert("properties", { ...p, ...v }); toast("Leasing assignment saved"); });
}
function editListing(pid) {
  const p = DB.get("properties", pid);
  openForm(`Listing · ${p.name}`, [
    { k: "listForLease", label: "Listed for lease", type: "checkbox", value: p.listForLease }, { k: "listForSale", label: "Listed for sale", type: "checkbox", value: p.listForSale },
    { k: "askingPrice", label: "Asking sale price", type: "number", value: p.askingPrice },
  ], v => {
    const was = M.listingType(p); DB.upsert("properties", { ...p, ...v });
    if (v.listForSale && !p._saleLogged) { const sp = space("sale", DB.get("properties", pid), null); ensureListing(sp); }
    toast("Listing updated. Now: " + ({ both: "Lease + Sale", lease: "For lease", sale: "For sale" }[M.listingType(DB.get("properties", pid))] || "Not listed"));
  }, { cols: 1 });
}
function pickPropertyToList() {
  openForm("List a property", [
    { k: "pid", label: "Property", type: "select", options: DB.all("properties").filter(p => p.status !== "Sold").map(p => [p.id, p.name]).sort((a, b) => a[1].localeCompare(b[1])) },
    { k: "listForLease", label: "List for lease", type: "checkbox", value: true }, { k: "listForSale", label: "List for sale", type: "checkbox", value: false },
  ], v => {
    const p = DB.get("properties", v.pid); if (!p) return false;
    DB.upsert("properties", { ...p, listForLease: v.listForLease || p.listForLease, listForSale: v.listForSale || p.listForSale });
    toast(`${p.name} listed`);
  }, { cols: 1 });
}
function addLink(id) {
  const s = spaceById(id);
  openForm("Add listing or marketing link", [{ k: "label", label: "Label (e.g. LoopNet listing, brochure)", span: 2 }, { k: "url", label: "URL", type: "url", span: 2 }], v => {
    if (!/^https?:\/\//i.test(v.url)) { toast("Enter a full link starting with https://"); return false; }
    const l = ensureListing(s); l.links = [...(l.links || []), { label: v.label, url: v.url, date: today(), byName: AUTH.current.name }]; DB.upsert("listings", l);
    logActivity(s, { type: "Link", url: v.url, urlLabel: v.label || v.url }); toast("Link added");
  });
}
function removeLink(id, i) { if (!AUTH.canDelete()) return toast("Only admins can delete data"); const l = DB.get("listings", id); l.links.splice(i, 1); DB.upsert("listings", l); render(); }
function uploadCollateral(id) {
  const s = spaceById(id);
  openForm("Upload marketing collateral", [{ k: "files", label: "Files (brochures, flyers, photos, site plans; up to 10 MB each)", type: "file", multiple: true, span: 2 }, { k: "text", label: "Note (optional)", span: 2 }], async v => {
    const list = [...(v.files || [])]; if (!list.length) { toast("Choose a file"); return false; }
    for (const f of list) {
      if (f.size > 10 * 1024 * 1024) { toast(`${f.name} is over 10 MB`); continue; }
      let stored;
      try { stored = DB.backend.uploadFile ? { storagePath: await DB.backend.uploadFile(f, s.p.id) } : { dataUrl: await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }) }; }
      catch (e) { toast(`Couldn't upload ${f.name}: ${e.message}`); continue; }
      const rec = DB.upsert("files", { name: f.name, type: f.type, size: f.size, ...stored, listingId: id, propertyId: s.p.id, by: AUTH.current.id, byName: AUTH.current.name, createdAt: new Date().toISOString() });
      logActivity(s, { type: "Collateral", fileId: rec.id, text: v.text });
    }
    toast("Collateral uploaded");
  });
}
function markNotAvailable(id) {
  const s = spaceById(id);
  if (!confirm(`Mark ${s.label} as not available? It will leave the lease pipeline until someone marks it available again from the property's Units tab.`)) return;
  if (s.u && DB.get("units", s.u.id)) DB.upsert("units", { ...s.u, notAvailable: true });
  else { const l = ensureListing(s); l.notAvailable = true; DB.upsert("listings", l); }
  logActivity(s, { type: "Note", text: "Marked not available" }); setState({ full: null, preview: null }); toast("Marked not available");
}
function addTenantFromSpace(id) {
  const s = spaceById(id);
  editTenant(null, { propertyId: s.p.id, suite: s.u?.unit, monthlyRent: s.u?.monthlyRent, leaseStart: today() }, t => {
    if (s.u && DB.get("units", s.u.id)) DB.upsert("units", { ...DB.get("units", s.u.id), status: "Leased", monthlyRent: t.monthlyRent ?? s.u.monthlyRent });
    const l = ensureListing(s); l.stage = "Move In"; l.closed = true; l.closedAt = today(); DB.upsert("listings", l);
    logActivity(s, { type: "Move In", prospect: t.name, text: `Tenant added: ${t.name}${t.monthlyRent ? ", " + money(t.monthlyRent) + "/mo" : ""}. Cycle closed.` });
    setTimeout(() => setState({ full: { kind: "tenant", id: t.id } }), 0);
  });
}
function markSold(id) {
  const s = spaceById(id);
  if (!confirm(`Mark ${s.p.name} as sold? Its status becomes Sold and it leaves both pipelines.`)) return;
  DB.upsert("properties", { ...s.p, status: "Sold", listForSale: false, listForLease: false, soldDate: today() });
  const l = ensureListing(s); l.stage = "Closing"; l.closed = true; DB.upsert("listings", l);
  logActivity(s, { type: "Closing", text: "Property sold. Cycle closed." }); setState({ full: null }); toast("Property marked sold");
}

/* Property → Leasing tab */
function leasingForProperty(pid) {
  const p = DB.get("properties", pid);
  const lease = leaseSpaces(null).filter(s => s.p.id === pid), sale = saleSpaces().filter(s => s.p.id === pid);
  const rows = [...lease, ...sale];
  const closed = DB.where("listings", l => l.propertyId === pid && l.closed);
  return `<div class="toolbar">${listingBadge(M.listingType(p)) || `<span class="hint">Not listed for lease or sale.</span>`}<div class="page-actions">${AUTH.canEdit("leasing") ? `<button class="btn" onclick="editListing('${esc(pid)}')">Lease / sale listing</button><button class="btn" onclick="editLeasingAssign('${esc(pid)}')">Assign rep / broker</button>` : ""}</div></div>` +
    card("Open spaces and listings", table([
      { h: "Pipeline", r: s => `<span class="lb ${s.pipeline === "sale" ? "lb-sale" : "lb-lease"}">${s.pipeline}</span>` },
      { h: "Space", r: s => `<b>${esc(s.u ? "Suite " + s.u.unit : "Whole property")}</b>` },
      { h: "Stage", r: s => `<span class="badge b-gold">${esc(s.stage)}</span>` },
      { h: "Rep", r: s => esc(REL.userName(s.repId)) }, { h: "Broker", r: s => esc(s.broker.name || "—") },
      { h: "Last Activity", r: s => s.last ? `${esc(s.last.type)} · ${fmtDate(s.last.date)}` : "—" },
    ], rows, "space")) +
    (closed.length ? `<div style="height:18px"></div>` + card("Closed cycles", closed.map(l => `<div class="feed-item">${esc(l.pipeline)} · ${esc(l.stage)} · ${fmtDate(l.closedAt)} <span class="link" onclick="openFull('space','${esc(l.id)}')">history</span></div>`).join("")) : "");
}

function fileLink(f) { return `<span class="link" onclick="event.stopPropagation();openFileRec('${esc(f.id)}')">📎 ${esc(f.name)}</span>`; }
async function openFileRec(id) {
  const f = DB.get("files", id); if (!f) return;
  const url = f.storagePath ? await DB.backend.fileUrl(f.storagePath) : f.dataUrl;
  if (!url) return toast("Couldn't open the file");
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; if (f.dataUrl) a.download = f.name; a.click();
}
