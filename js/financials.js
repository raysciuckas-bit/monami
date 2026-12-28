/* =====================================================================
   Financials: Funds, Entities, Properties, Tenants
   Fund → Entity → Property roll-up (waterfall distributions come later)
   ===================================================================== */

/* ---------- Shared pieces ---------- */
function tabs(key, list) {
  const want = state.tab?.[key], cur = list.some(x => x[0] === want) ? want : list[0][0];
  return { cur, html: `<div class="tabs">${list.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" onclick="state.tab={...(state.tab||{}),'${key}':'${k}'};render()">${esc(l)}</button>`).join("")}</div>` };
}

function arTable(rows, showProperty = true) {
  if (!rows.length) return `<div class="empty">No AR on file. Upload the Yardi aging report on Data Uploads.</div>`;
  const sum = k => rows.reduce((s, r) => s + (+r[k] || 0), 0);
  const cols = [
    { h: "Tenant", r: a => { const t = DB.all("tenants").find(x => x.code && x.code === a.tenantCode); return t ? nameLink("tenant", t.id, a.tenantName) : esc(a.tenantName); } },
    ...(showProperty ? [{ h: "Property", r: a => { const p = DB.get("properties", a.propertyId); return p ? esc(p.name) : esc(a.propertyCode || "—"); } }] : []),
    { h: "Unit", r: a => esc(a.unit || "") },
    { h: "0-30", cls: "r", r: a => money(a.d0_30) }, { h: "31-60", cls: "r", r: a => money(a.d31_60) }, { h: "61-90", cls: "r", r: a => money(a.d61_90) },
    { h: "90+", cls: "r", r: a => `<span style="${a.d90plus > 0 ? "color:var(--bad);font-weight:700" : ""}">${money(a.d90plus)}</span>` },
    { h: "Total Owed", cls: "r", r: a => `<b>${money(a.total)}</b>` },
    { h: "Last Paid", r: a => a.lastPaymentDate ? fmtDate(a.lastPaymentDate) : "—" },
    { h: "Collector", r: a => esc(a.collector || "") },
  ];
  const sorted = [...rows].sort((a, b) => (b.total || 0) - (a.total || 0));
  const foot = { "0-30": money(sum("d0_30")), "31-60": money(sum("d31_60")), "61-90": money(sum("d61_90")), "90+": money(sum("d90plus")), "Total Owed": money(sum("total")) };
  foot[cols[0].h] = "Total";
  return table(cols, sorted, null, null, foot);
}

function financialStatement(ownerType, ids, label) {
  const periods = FIN.periods(ownerType, ids);
  if (!periods.length) return `<div class="empty">No ${label} financials yet. Upload a Yardi trial balance on Data Uploads.</div>`;
  const key = ownerType + ":" + ids.join(",");
  const period = state.finPeriod?.[key] && periods.includes(state.finPeriod[key]) ? state.finPeriod[key] : periods[0];
  const { grp, totals: T } = FIN.summarize(FIN.rows(ownerType, ids, period));
  const sec = (title, lines, sign) => `<tr class="sub"><td colspan="4">${title}</td></tr>` + lines.map(l => `<tr><td class="acct">${esc(l.account)}</td><td>${esc(l.name)}</td><td class="r">${money(sign * l.period)}</td><td class="r">${money(sign * l.ending)}</td></tr>`).join("");
  const tot = (label, mtd, ytd) => `<tr class="total"><td></td><td>${label}</td><td class="r">${money(mtd)}</td><td class="r">${money(ytd)}</td></tr>`;
  const bs = (title, lines, sign) => `<tr class="sub"><td colspan="3">${title}</td></tr>` + lines.map(l => `<tr><td class="acct">${esc(l.account)}</td><td>${esc(l.name)}</td><td class="r">${money(sign * l.ending)}</td></tr>`).join("");
  const sel = select(periods.map(p => [p, fmtPeriod(p)]), period, `state.finPeriod={...(state.finPeriod||{}),'${key}':this.value};render()`);
  return `
    <div class="toolbar"><span class="hint">Period</span>${sel}<span class="hint">${ids.length > 1 ? `Roll-up of ${ids.length} ${ownerType === "entity" ? "entities" : "properties"} with financials on file for this period.` : ""}</span></div>
    <div class="grid-4 mb">
      ${statCard("Income (YTD)", moneyK(T.incomeYTD), "Month: " + moneyK(T.incomeMTD))}
      ${statCard("Operating Expenses (YTD)", moneyK(T.opexYTD), "Month: " + moneyK(T.opexMTD))}
      ${statCard("NOI (YTD)", moneyK(T.noiYTD), "Month: " + moneyK(T.noiMTD), null, T.noiYTD < 0)}
      ${statCard("Net Income (YTD)", moneyK(T.netYTD), "After interest and other: " + moneyK(T.otherYTD), null, T.netYTD < 0)}
    </div>
    <div class="grid-2">
      ${card("Income Statement", `<div class="data-table fin-table"><table><thead><tr><th>Acct</th><th>Account</th><th class="r">${fmtPeriod(period)}</th><th class="r">YTD</th></tr></thead><tbody>
        ${sec("Income", grp("Income"), -1)}${tot("Total Income", T.incomeMTD, T.incomeYTD)}
        ${sec("Operating Expenses", grp("Operating Expenses"), 1)}${tot("Total Operating Expenses", T.opexMTD, T.opexYTD)}
        ${tot("Net Operating Income", T.noiMTD, T.noiYTD)}
        ${sec("Interest & Other", grp("Other Expenses"), 1)}${tot("Net Income", T.netMTD, T.netYTD)}</tbody></table></div>`)}
      ${card("Balance Sheet", `<div class="data-table fin-table"><table><thead><tr><th>Acct</th><th>Account</th><th class="r">${fmtPeriod(period)}</th></tr></thead><tbody>
        ${bs("Assets", grp("Assets"), 1)}<tr class="total"><td></td><td>Total Assets</td><td class="r">${money(T.assets)}</td></tr>
        ${bs("Liabilities", grp("Liabilities"), -1)}<tr class="total"><td></td><td>Total Liabilities</td><td class="r">${money(T.liabilities)}</td></tr>
        ${bs("Equity", grp("Equity"), -1)}<tr class="total"><td></td><td>Total Equity (before current-year income)</td><td class="r">${money(T.equity)}</td></tr></tbody></table></div>`)}
    </div>`;
}

function portfolioStatCards(r) {
  return `<div class="grid-4 mb">
    ${statCard("Properties", num(r.count), `${num(r.active)} active · ${num(r.units)} units`)}
    ${statCard("Occupancy (by area)", pct(r.occupancy), `${num(r.vacantArea)} SF vacant · ${num(r.vacantUnits)} vacant units`, null, r.occupancy != null && r.occupancy < .8)}
    ${statCard("Monthly Rent", moneyK(r.rent), "Annualized " + moneyK(r.rent * 12))}
    ${statCard("Value", moneyK(r.value), "Appraised, or purchase price if no appraisal")}
  </div>`;
}

const propCols = (opts = {}) => [
  { h: "Property", r: p => `<div style="font-weight:700">${esc(p.name)}</div><div class="hint">${esc(p.code || "")}${p.city ? " · " + esc(p.city) + ", " + esc(p.state || "") : ""}</div>` },
  ...(opts.noFund ? [] : [{ h: "Fund", r: p => esc(REL.fundNames(p)) }]),
  ...(opts.noEntity ? [] : [{ h: "Entity", r: p => esc(REL.entityOf(p)?.name || "—") }]),
  { h: "Type", r: p => esc(p.type || "—") },
  { h: "Status", r: p => statusBadge(p.status) },
  { h: "Listing", r: p => listingBadge(M.listingType(p)) },
  { h: "Area (SF)", cls: "r", r: p => num(M.propertyStats(p).area) },
  { h: "Occupancy", cls: "r", r: p => { const o = M.propertyStats(p).occupancy; return `<span style="${o != null && o < .7 ? "color:var(--bad);font-weight:700" : ""}">${pct(o)}</span>`; } },
  { h: "Monthly Rent", cls: "r", r: p => money(M.propertyStats(p).rent) },
  ...(opts.ar ? [{ h: "AR > 30", cls: "r", r: p => { const v = M.propertyStats(p).ar30; return `<span style="${v > 0 ? "color:var(--bad);font-weight:700" : ""}">${money(v)}</span>`; } }] : []),
  { h: "Asset Mgr", r: p => esc(REL.userName(p.assetManagerId)) },
];

/* ======================= FUNDS ======================= */
PAGES.funds = () => {
  const showAR = state.showAR.funds;
  const rows = DB.all("funds").map(f => ({ f, ents: REL.entitiesOfFund(f.id), r: M.rollup(REL.propertiesOfFund(f.id)) })).sort((a, b) => b.r.value - a.r.value || a.f.name.localeCompare(b.f.name));
  const sel = state.fundSel || [];
  const cols = [
    { h: "", r: x => `<input type="checkbox" ${sel.includes(x.f.id) ? "checked" : ""} onclick="event.stopPropagation();toggleFundSel('${esc(x.f.id)}')" ondblclick="event.stopPropagation()" style="accent-color:var(--gold)">` },
    { h: "Fund", r: x => `<b>${esc(x.f.name)}</b>` },
    { h: "Type", r: x => `<span class="badge b-gold">${esc(x.f.type || "Fund")}</span>` },
    { h: "Entities", cls: "r", r: x => num(x.ents.length) },
    { h: "Properties", cls: "r", r: x => num(x.r.count) },
    { h: "Value", cls: "r", r: x => moneyK(x.r.value) },
    { h: "Occupancy", cls: "r", r: x => pct(x.r.occupancy) },
    { h: "Monthly Rent", cls: "r", r: x => money(x.r.rent) },
    ...(showAR ? [{ h: "AR Total", cls: "r", r: x => money(x.r.arTotal) }, { h: "AR > 30", cls: "r", r: x => `<span style="${x.r.ar30 > 0 ? "color:var(--bad);font-weight:700" : ""}">${money(x.r.ar30)}</span>` }] : []),
  ];
  const selBox = sel.length ? `<div class="card mb"><div class="card-header"><h3>${sel.length} fund${sel.length > 1 ? "s" : ""} selected</h3><div style="display:flex;gap:8px"><button class="btn" onclick="state.fundSel=[];render()">Clear</button><button class="btn primary" onclick="openFull('fund','${esc(sel.join("|"))}')">Open combined view</button></div></div><div class="card-body">${portfolioStatCards(M.rollup(propertiesOfFunds(sel)))}<div class="hint">Combined roll-up of every entity and property under the selected funds. An LLC that sits in more than one selected fund is counted once.</div></div></div>` : "";
  return selBox + `<div class="toolbar"><span class="hint">Click a fund for a preview, double-click for the full view. Tick several funds to combine them.</span><div class="page-actions">${arToggle("funds")}${AUTH.canEdit("funds") ? `<button class="btn gold" onclick="editFund()">+ Add Fund</button>` : ""}</div></div>
    ${card(`Investment Funds (${rows.length})`, table(cols, rows, "fund", x => x.f.id))}`;
};
PREVIEW.fund = id => {
  const f = DB.get("funds", id); if (!f) return "";
  const ents = REL.entitiesOfFund(id), props = REL.propertiesOfFund(id), r = M.rollup(props);
  return popup(esc(f.name), `${esc(f.type || "Fund")} · ${ents.length} entities · ${props.length} properties`, `
    <div class="info-grid">${info("Value", moneyK(r.value))}${info("Occupancy", pct(r.occupancy))}${info("Monthly Rent", money(r.rent))}${info("Vacant Area", num(r.vacantArea) + " SF")}${info("AR Total", money(r.arTotal))}${info("AR > 30 days", money(r.ar30))}</div>
    <div class="section-title">Entities</div>
    ${ents.map(e => `<div class="feed-item"><b>${esc(e.name)}</b> <span class="hint">· ${plural(REL.propertiesOfEntity(e.id).length, "property", "properties")}${pctLabel(e, id)}</span></div>`).join("") || `<div class="hint">No entities.</div>`}`,
    fullBtn("fund", id));
};
function toggleFundSel(id) { const s = new Set(state.fundSel || []); s.has(id) ? s.delete(id) : s.add(id); state.fundSel = [...s]; render(); }
function entitiesOfFunds(ids) { const m = new Map(); ids.forEach(id => REL.entitiesOfFund(id).forEach(e => m.set(e.id, e))); return [...m.values()]; }
function propertiesOfFunds(ids) { const m = new Map(); ids.forEach(id => REL.propertiesOfFund(id).forEach(p => m.set(p.id, p))); return [...m.values()]; }
function pctLabel(e, fundId) { const l = REL.fundLinks(e).find(x => x.fundId === fundId); return l?.pct != null ? ` · ${pct(l.pct)} owned` : ""; }
const hasLedger = ents => { const ids = new Set(ents.map(e => e.id)); return DB.all("entityFinancials").some(r => ids.has(r.ownerId)); };
/* Properties of an entity and of every entity under it. */
function propertiesUnderEntity(id, seen = new Set()) { if (seen.has(id)) return []; seen.add(id); return [...REL.propertiesOfEntity(id), ...DB.where("entities", c => c.parentEntityId === id).flatMap(c => propertiesUnderEntity(c.id, seen))]; }
FULL.fund = id => {
  const ids = String(id).split("|"), funds = ids.map(x => DB.get("funds", x)).filter(Boolean); if (!funds.length) return "";
  const f = funds.length === 1 ? funds[0] : { name: funds.map(x => x.name).join(" + "), type: `${funds.length} funds combined` };
  const ents = entitiesOfFunds(ids), props = propertiesOfFunds(ids), r = M.rollup(props);
  const t = tabs("fund", [["overview", "Hierarchy"], ["properties", "Properties"], ["fin", "Financials"], ...(hasLedger(ents) ? [["ledger", "Entity Ledgers"]] : []), ["ar", "Collections AR"]]);
  let body = "";
  if (t.cur === "overview") {
    const tree = ents.filter(e => !e.parentEntityId || !ents.some(x => x.id === e.parentEntityId));
    const rowsFor = (e, depth) => [`<tr class="clickable tree-row" ${clickAttrs("entity", e.id)}><td>${"<span class='tree-indent'></span>".repeat(depth)}◇ <b>${esc(e.name)}</b>${funds.length === 1 ? pctLabel(e, id) : ` <span class="hint">· ${esc(REL.fundsOfEntity(e).filter(x => ids.includes(x.id)).map(x => x.name).join(", "))}</span>`}</td><td class="hint">Entity</td><td class="r">${num(REL.propertiesOfEntity(e.id).length)}</td><td></td><td></td></tr>`,
      ...REL.propertiesOfEntity(e.id).map(p => { const s = M.propertyStats(p); return `<tr class="clickable tree-row" ${clickAttrs("property", p.id)}><td>${"<span class='tree-indent'></span>".repeat(depth + 1)}▣ ${esc(p.name)} ${listingBadge(M.listingType(p))}</td><td class="hint">${esc(p.code || "")}</td><td class="r">${pct(s.occupancy)}</td><td class="r">${money(s.rent)}</td><td class="r">${moneyK(s.value)}</td></tr>`; }),
      ...ents.filter(c => c.parentEntityId === e.id).flatMap(c => rowsFor(c, depth + 1))];
    body = card("Fund → Entity → Property", `<div class="data-table"><table><thead><tr><th>Name</th><th>Code</th><th class="r">Props / Occ.</th><th class="r">Rent</th><th class="r">Value</th></tr></thead><tbody>${tree.flatMap(e => rowsFor(e, 0)).join("")}</tbody></table></div>`);
  } else if (t.cur === "properties") body = card("Properties", table(propCols({ noFund: true, ar: true }), props, "property"));
  else if (t.cur === "fin") body = rollupFinancials(props, true);
  else if (t.cur === "ledger") body = `<div class="notice mb">Trial balances loaded for the entities themselves. They are not part of the Financials tab, which adds up the properties.</div>` + financialStatement("entity", ents.map(e => e.id), "entity");
  else body = arTable(props.flatMap(p => REL.arOfProperty(p.id)));
  return fullScreen(esc(f.name), esc(f.type || "Fund"), `<div class="fs-pin">${portfolioStatCards(r)}${t.html}</div><div class="fs-scroll">${body}</div>`, AUTH.canEdit("funds") && funds.length === 1 ? `<button class="btn" onclick="editFund('${esc(id)}')">Edit</button>` : "");
};
function editFund(id) {
  const f = id ? DB.get("funds", id) : {};
  openForm(id ? "Edit Fund" : "Add Fund", [
    { k: "name", label: "Fund name", value: f.name, span: 2 }, { k: "code", label: "Fund code", value: f.code },
    { k: "type", label: "Type", type: "select", options: ["Fund", "JV", "SPV", "Individual"], value: f.type }, { k: "notes", label: "Notes", type: "textarea", value: f.notes, span: 2 },
  ], v => { if (!v.name) { toast("Fund name is required"); return false; } DB.upsert("funds", { ...f, ...v, id: f.id }); toast("Fund saved"); });
}

/* ======================= ENTITIES ======================= */
PAGES.entities = () => {
  const fl = F("entities");
  let rows = DB.all("entities");
  if (fl.fund) { const ids = new Set(REL.entitiesOfFund(fl.fund).map(e => e.id)); rows = rows.filter(e => ids.has(e.id)); }
  rows = rows.map(e => ({ e, props: REL.propertiesOfEntity(e.id) })).sort((a, b) => a.e.name.localeCompare(b.e.name));
  const cols = [
    { h: "Entity (LLC)", r: x => `<b>${esc(x.e.name)}</b>${x.e.code ? `<div class="hint">${esc(x.e.code)}</div>` : ""}` },
    { h: "Fund(s)", r: x => REL.fundsOfEntity(x.e).map(f => esc(f.name) + pctLabel(x.e, f.id)).join("<br>") || `<span class="badge b-bad">No fund</span>` },
    { h: "Parent Entity", r: x => esc(DB.get("entities", x.e.parentEntityId)?.name || "") },
    { h: "Properties", cls: "r", r: x => num(x.props.length) },
    { h: "Occupancy", cls: "r", r: x => pct(M.rollup(x.props).occupancy) },
    { h: "Monthly Rent", cls: "r", r: x => money(M.rollup(x.props).rent) },
    { h: "Value", cls: "r", r: x => moneyK(M.rollup(x.props).value) },
  ];
  return `<div class="toolbar">${select(fundOptions(), fl.fund, "setF('entities','fund',this.value)", "All funds")}
    <div class="page-actions">${AUTH.canEdit("entities") ? `<button class="btn gold" onclick="editEntity()">+ Add Entity</button>` : ""}</div></div>
    ${card(`Entities (${rows.length})`, table(cols, rows, "entity", x => x.e.id))}`;
};
PREVIEW.entity = id => {
  const e = DB.get("entities", id); if (!e) return "";
  const props = REL.propertiesOfEntity(id), r = M.rollup(props);
  return popup(esc(e.name), "Entity · " + (REL.fundsOfEntity(e).map(f => esc(f.name)).join(", ") || "No fund"), `
    <div class="info-grid">${info("Properties", num(props.length))}${info("Occupancy", pct(r.occupancy))}${info("Monthly Rent", money(r.rent))}${info("Value", moneyK(r.value))}</div>
    <div class="section-title">Properties</div>${props.map(p => `<div class="feed-item"><span class="link" onclick="openFull('property','${esc(p.id)}')">${esc(p.name)}</span> <span class="hint">${esc(p.code || "")}</span> ${listingBadge(M.listingType(p))}</div>`).join("") || `<div class="hint">No properties.</div>`}`,
    fullBtn("entity", id));
};
FULL.entity = id => {
  const e = DB.get("entities", id); if (!e) return "";
  const props = REL.propertiesOfEntity(id), r = M.rollup(props);
  const t = tabs("entity", [["properties", "Properties"], ["fin", "Financials"], ...(hasLedger([e]) ? [["ledger", "Entity Ledger"]] : []), ["ar", "Collections AR"]]);
  const funds = REL.fundsOfEntity(e);
  let body = `<div class="info-grid cols-4 mb">${info("Fund(s)", funds.map(f => nameLink("fund", f.id, f.name) + pctLabel(e, f.id)).join("<br>") || "—")}${info("Parent Entity", e.parentEntityId ? nameLink("entity", e.parentEntityId, DB.get("entities", e.parentEntityId)?.name) : "—")}${info("Yardi Code", esc(e.code || "—"))}${info("Child Entities", DB.where("entities", c => c.parentEntityId === id).map(c => nameLink("entity", c.id, c.name)).join("<br>") || "—")}</div>` + t.html;
  if (t.cur === "properties") body += card("Properties", table(propCols({ noEntity: true, noFund: true, ar: true }), props, "property"));
  else if (t.cur === "fin") { const all = propertiesUnderEntity(id); body += rollupFinancials(all, all.length > props.length); }
  else if (t.cur === "ledger") body += financialStatement("entity", [id], "entity");
  else body += arTable(props.flatMap(p => REL.arOfProperty(p.id)));
  return fullScreen(esc(e.name), "Entity", portfolioStatCards(r) + body, AUTH.canEdit("entities") ? `<button class="btn" onclick="editEntity('${esc(id)}')">Edit</button>` : "");
};
function editEntity(id) {
  const e = id ? DB.get("entities", id) : { funds: [] };
  const links = e.funds || [];
  const fopts = [["", "— None —"], ...fundOptions()];
  openForm(id ? "Edit Entity" : "Add Entity", [
    { k: "name", label: "Entity name", value: e.name, span: 2 }, { k: "code", label: "Yardi entity code", value: e.code },
    { k: "parentEntityId", label: "Parent entity (holding layer)", type: "select", options: [["", "— None —"], ...DB.all("entities").filter(x => x.id !== id).map(x => [x.id, x.name])], value: e.parentEntityId },
    { k: "fund1", label: "Fund", type: "select", options: fopts, value: links[0]?.fundId }, { k: "pct1", label: "Ownership %", type: "number", step: "0.01", value: links[0]?.pct != null ? links[0].pct * 100 : "" },
    { k: "fund2", label: "Second fund (optional)", type: "select", options: fopts, value: links[1]?.fundId }, { k: "pct2", label: "Ownership %", type: "number", step: "0.01", value: links[1]?.pct != null ? links[1].pct * 100 : "" },
  ], v => {
    if (!v.name) { toast("Entity name is required"); return false; }
    const funds = [[v.fund1, v.pct1], [v.fund2, v.pct2]].filter(x => x[0]).map(([fundId, p]) => ({ fundId, pct: p == null ? null : p / 100 }));
    DB.upsert("entities", { ...e, id: e.id, name: v.name, code: v.code, parentEntityId: v.parentEntityId || null, funds }); toast("Entity saved");
  });
}

/* ======================= PROPERTIES ======================= */
function filteredProperties() {
  const fl = F("properties"); let rows = DB.all("properties");
  if (fl.fund) { const ids = new Set(REL.propertiesOfFund(fl.fund).map(p => p.id)); rows = rows.filter(p => ids.has(p.id)); }
  if (fl.entity) rows = rows.filter(p => p.entityId === fl.entity);
  if (fl.type) rows = rows.filter(p => p.type === fl.type);
  if (fl.status) rows = rows.filter(p => (p.status || "Active") === fl.status);
  if (fl.am) rows = rows.filter(p => p.assetManagerId === fl.am);
  if (fl.pm) rows = rows.filter(p => p.propertyManagerId === fl.pm);
  if (fl.listing) rows = rows.filter(p => { const t = M.listingType(p); return fl.listing === "none" ? !t : fl.listing === "lease" ? t === "lease" || t === "both" : fl.listing === "sale" ? t === "sale" || t === "both" : t === "both"; });
  if (fl.occBelow) rows = rows.filter(p => { const o = M.propertyStats(p).occupancy; return o != null && o < fl.occBelow; });
  if (fl.arOver30) rows = rows.filter(p => M.propertyStats(p).ar30 > 0);
  if (fl.vacant) rows = rows.filter(p => M.propertyStats(p).vacantUnits > 0 || (!REL.unitsOf(p.id).length && M.propertyStats(p).vacantArea > 0));
  if (fl.brokerExp) rows = rows.filter(p => p.brokerExpiration && daysUntil(p.brokerExpiration) <= 30);
  if (fl.noAM) rows = rows.filter(p => !p.assetManagerId && p.status !== "Sold");
  if (fl.noEntity) rows = rows.filter(p => !p.entityId);
  if (fl.q) rows = rows.filter(p => [p.name, p.code, p.address, p.city].some(x => norm(x).includes(norm(fl.q))));
  return rows.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
}
/* Property list views (Apex style): the same rows, different column sets. */
const PROP_COLS = {
  code: { h: "Code", cls: "nw", r: p => `<span style="font-weight:600">${esc(p.code || "—")}</span>` },
  address: { h: "Address", r: p => `<span style="font-weight:600;display:inline-block;min-width:190px">${esc(p.address || p.name || "—")}</span>` },
  city: { h: "City", cls: "nw", r: p => esc(p.city || "—") },
  state: { h: "State", cls: "nw", r: p => esc(p.state || "—") },
  zip: { h: "Zip", r: p => esc(p.zip || "—") },
  type: { h: "Type", cls: "nw", r: p => esc(p.type || "—") },
  units: { h: "Units", cls: "r", r: p => { const n = REL.unitCount(p); return n != null ? num(n) : "—"; } },
  area: { h: "Total Area (SF)", cls: "r", r: p => { const a = +p.totalArea || M.propertyStats(p).area; return a ? num(a) : "—"; } },
  vacantArea: { h: "Vacant (SF)", cls: "r", r: p => { const s = M.propertyStats(p); return s.occupancy == null ? "—" : num(s.vacantArea); } },
  occupancy: { h: "Occupancy", cls: "r", r: p => { const o = M.propertyStats(p).occupancy; return `<span style="${o != null && o < .7 ? "color:var(--bad);font-weight:700" : ""}">${pct(o)}</span>`; } },
  am: { h: "Asset Mgr", cls: "nw", r: p => esc(REL.userName(p.assetManagerId)) },
  pm: { h: "Property Mgr", cls: "nw", r: p => esc(REL.userName(p.propertyManagerId)) },
  status: { h: "Status", cls: "nw", r: p => statusBadge(p.status) },
  missing: { h: "", cls: "flag", r: p => { const m = propertyMissing(p); return m.length ? `<span class="miss-flag" data-tip="Missing: ${esc(m.join(", "))}" aria-label="Missing: ${esc(m.join(", "))}">!</span>` : ""; } },
  fund: { h: "Fund", cls: "nw", r: p => esc(REL.fundNames(p) || "—") },
  entity: { h: "Entity", cls: "nw", r: p => esc(REL.entityOf(p)?.name || "—") },
  rent: { h: "Monthly Rent", cls: "r", r: p => money(M.propertyStats(p).rent) },
  purchasePrice: { h: "Purchase Price", cls: "r", r: p => p.purchasePrice ? money(p.purchasePrice) : "—" },
  appraisedValue: { h: "Appraised Value", cls: "r", r: p => p.appraisedValue ? money(p.appraisedValue) : "—" },
  appraisalDate: { h: "Appraisal Date", cls: "nw", r: p => fmtDate(p.appraisalDate) },
  listing: { h: "Listing", cls: "nw", r: p => listingBadge(M.listingType(p)) || `<span class="hint">Not listed</span>` },
  leasingRep: { h: "Leasing Rep", cls: "nw", r: p => esc(REL.userName(p.leasingRepId)) },
  broker: { h: "Broker", cls: "nw", r: p => esc(p.brokerName || "—") },
  brokerStart: { h: "Broker Start", cls: "nw", r: p => fmtDate(p.brokerStart) },
  brokerExp: { h: "Broker Expiration", cls: "nw", r: p => p.brokerExpiration ? fmtDate(p.brokerExpiration) + (daysUntil(p.brokerExpiration) < 30 ? ` <span class="badge b-bad">${daysUntil(p.brokerExpiration) < 0 ? "Expired" : daysUntil(p.brokerExpiration) + "d"}</span>` : "") : "—" },
  ar30: { h: "AR > 30", cls: "r", r: p => { const v = M.propertyStats(p).ar30; return `<span style="${v > 0 ? "color:var(--bad);font-weight:700" : ""}">${money(v)}</span>`; } },
};
const PROP_VIEWS = {
  default: { label: "Default", cols: ["code", "address", "city", "state", "type", "units", "area", "occupancy", "am", "pm", "status", "missing"] },
  financial: { label: "Financial", cols: ["code", "address", "city", "state", "type", "area", "rent", "purchasePrice", "appraisedValue", "appraisalDate", "fund", "entity", "status", "missing"] },
  leasing: { label: "Leasing", cols: ["code", "address", "city", "state", "type", "area", "vacantArea", "occupancy", "listing", "leasingRep", "broker", "brokerStart", "brokerExp", "status", "missing"] },
  all: { label: "All", cols: ["code", "address", "city", "state", "zip", "type", "units", "area", "vacantArea", "occupancy", "rent", "am", "pm", "fund", "entity", "purchasePrice", "appraisedValue", "appraisalDate", "listing", "leasingRep", "broker", "brokerExp", "status", "missing"] },
};
/* Admin bulk assignment: tick properties, then assign an asset manager, property manager or leasing rep to all of them. */
const PROP_ASSIGN = { am: ["assetManagerId", "Asset Manager"], pm: ["propertyManagerId", "Property Manager"], rep: ["leasingRepId", "Leasing Rep"] };
const propSel = () => (state.propSel ||= []);
function togglePropSel(id, on) { const s = new Set(propSel()); on ? s.add(id) : s.delete(id); state.propSel = [...s]; render(); }
function togglePropSelAll(on) { state.propSel = on ? filteredProperties().map(p => p.id) : []; render(); }
const selCol = rows => ({ h: "", cls: "sel", hh: `<input type="checkbox" title="Select all shown" ${rows.length && rows.every(p => propSel().includes(p.id)) ? "checked" : ""} onclick="event.stopPropagation()" onchange="togglePropSelAll(this.checked)">`,
  r: p => `<input type="checkbox" ${propSel().includes(p.id) ? "checked" : ""} onclick="event.stopPropagation()" ondblclick="event.stopPropagation()" onchange="togglePropSel('${esc(p.id)}',this.checked)">` });
function bulkAssign(kind) {
  if (!kind || !AUTH.isAdmin()) return render();
  const [field, role] = PROP_ASSIGN[kind], ids = propSel().filter(id => DB.get("properties", id));
  if (!ids.length) return render();
  openForm(`Assign ${role} · ${ids.length} propert${ids.length > 1 ? "ies" : "y"}`, [
    { k: "userId", label: role, type: "select", options: userOptions(role, "— Unassigned (clear) —"), value: "", span: 2 },
  ], async v => {
    DB.beginBatch();
    ids.forEach(id => DB.upsert("properties", { ...DB.get("properties", id), [field]: v.userId || "" }));
    try { await DB.commitBatch(); } catch (e) { DB._err(e); return false; }
    state.propSel = []; toast(`${role} ${v.userId ? "assigned to" : "cleared on"} ${ids.length} propert${ids.length > 1 ? "ies" : "y"}`);
  }, { saveLabel: "Assign" });
}
PAGES.properties = () => {
  const fl = F("properties"), rows = filteredProperties(), admin = AUTH.isAdmin();
  if (admin && state.propSel?.length) { const ok = new Set(DB.all("properties").map(p => p.id)); state.propSel = state.propSel.filter(id => ok.has(id)); }
  const nSel = admin ? propSel().length : 0;
  const view = PROP_VIEWS[state.propView] ? state.propView : "default";
  const cols = [...PROP_VIEWS[view].cols]; if (state.showAR.properties && !cols.includes("ar30")) cols.splice(cols.indexOf("status"), 0, "ar30");
  const chips = [["occBelow", "Occupancy below " + pct(fl.occBelow)], ["arOver30", "AR over 30 days"], ["vacant", "Has vacant space"], ["brokerExp", "Broker expiring within 30 days"], ["noAM", "No asset manager"], ["noEntity", "No entity"]].filter(c => fl[c[0]]);
  return `<div class="toolbar">
      <input placeholder="Filter by address, code, city" value="${esc(fl.q || "")}" onchange="setF('properties','q',this.value)">
      ${select(fundOptions(), fl.fund, "setF('properties','fund',this.value)", "All funds")}
      ${select(PROP_TYPES, fl.type, "setF('properties','type',this.value)", "All types")}
      ${select(["Active", "Sold"], fl.status, "setF('properties','status',this.value)", "All statuses")}
      ${select([["lease", "For lease"], ["sale", "For sale"], ["both", "Lease + Sale"], ["none", "Not listed"]], fl.listing, "setF('properties','listing',this.value)", "Any listing")}
      ${select(userOptions("Asset Manager", "All asset managers").slice(1), fl.am, "setF('properties','am',this.value)", "All asset managers")}
      ${select(userOptions("Property Manager", "All property managers").slice(1), fl.pm, "setF('properties','pm',this.value)", "All property managers")}
      ${chips.map(c => `<span class="chip" onclick="setF('properties','${c[0]}',null)">${esc(c[1])} ✕</span>`).join("")}
      <div class="page-actions">${nSel ? `<span class="hint" style="white-space:nowrap">${nSel} selected · <span class="link" onclick="setState({propSel:[]})">Clear</span></span>
        <select class="bulk-assign" onchange="bulkAssign(this.value)"><option value="">Assign to selected…</option>${Object.entries(PROP_ASSIGN).map(([k, v]) => `<option value="${k}">${v[1]}</option>`).join("")}</select>` : ""}${arToggle("properties")}${AUTH.canEdit("properties") ? `<button class="btn gold" onclick="editProperty()">+ Add Property</button>` : ""}</div></div>
    ${portfolioStatCards(M.rollup(rows))}
    ${card(`Properties (${rows.length})`, `<div class="hint" style="margin-bottom:10px">${esc(PROP_VIEWS[view].label)} view · click a row for a preview, double-click for the full screen</div>` + table([...(admin ? [selCol(rows)] : []), ...cols.map(k => PROP_COLS[k])], rows, "property"),
      `<div class="seg">${Object.entries(PROP_VIEWS).map(([k, v]) => `<button class="${view === k ? "on" : ""}" onclick="setState({propView:'${k}'})">${v.label}</button>`).join("")}</div>`)}`;
};
PREVIEW.property = id => {
  const p = DB.get("properties", id); if (!p) return "";
  const s = M.propertyStats(p), units = REL.unitsOf(id);
  return popup(`${esc(p.name)} ${listingBadge(M.listingType(p))}`, `${esc(p.code || "")} · ${esc([p.address, p.city, p.state, p.zip].filter(Boolean).join(", "))}`, `
    <div class="info-grid">${info("Fund", esc(REL.fundNames(p) || "—"))}${info("Entity", esc(REL.entityOf(p)?.name || "—"))}${info("Type", esc(p.type))}${info("Status", statusBadge(p.status))}
    ${info("Occupancy", pct(s.occupancy))}${info("Monthly Rent", money(s.rent))}${info("Total Area", num(s.area) + " SF")}${info("Vacant", `${num(s.vacantUnits)} units · ${num(s.vacantArea)} SF`)}
    ${info("Asset Manager", esc(REL.userName(p.assetManagerId)))}${info("Property Manager", esc(REL.userName(p.propertyManagerId)))}${info("Leasing Rep", esc(REL.userName(p.leasingRepId)))}${info("Broker", esc(p.brokerName || "—"))}</div>
    ${units.length ? `<div class="section-title">Units</div><div class="data-table"><table><thead><tr><th>Suite</th><th class="r">Area</th><th>Status</th><th class="r">Rent</th></tr></thead><tbody>${units.map(u => `<tr><td>${esc(u.unit)}</td><td class="r">${num(u.area)}</td><td>${statusBadge(u.notAvailable && u.status !== "Leased" ? "Not available" : u.status)}</td><td class="r">${money(u.monthlyRent)}</td></tr>`).join("")}</tbody></table></div>` : ""}`,
    fullBtn("property", id));
};
FULL.property = id => {
  const p = DB.get("properties", id); if (!p) return "";
  const s = M.propertyStats(p), units = REL.unitsOf(id), tenants = REL.tenantsOf(id), admin = AUTH.canEdit("properties"), leaseEdit = AUTH.canEdit("leasing");
  const t = tabs("property", [["overview", "Overview"], ["units", `Units (${units.length})`], ["tenants", `Tenants (${tenants.length})`], ["leasing", "Leasing & Sales"], ["fin", "Financials"], ["ar", "Collections AR"]]);
  let body = "";
  if (t.cur === "overview") {
    body = `<div class="two-col"><div>${card("Property", `<div class="info-grid">
        ${info("Code", esc(p.code))}${info("Status", statusBadge(p.status))}${info("Address", esc(p.address))}<div class="info-split">${info("City", esc(p.city || "—"))}${info("State", esc(p.state || "—"))}${info("Zip", esc(p.zip || "—"))}</div>
        ${info("Type", esc(p.type))}${info("Total Area", num(+p.totalArea || s.area) + " SF")}${info("Units", REL.unitCount(p) != null ? num(REL.unitCount(p)) : "—")}${info("Market", esc(p.market || "—"))}
        ${info("Entity", p.entityId ? nameLink("entity", p.entityId, REL.entityOf(p)?.name) : "—")}${info("Fund", REL.fundsOfProperty(p).map(f => nameLink("fund", f.id, f.name)).join(", ") || "—")}
        ${info("Asset Manager", esc(REL.userName(p.assetManagerId)))}${info("Property Manager", esc(REL.userName(p.propertyManagerId)))}
        ${info("Purchase Price", money(p.purchasePrice))}${info("Appraised Value", money(p.appraisedValue))}${info("Appraisal Date", fmtDate(p.appraisalDate))}${info("Listing", listingBadge(M.listingType(p)) || "Not listed")}</div>`)}</div>
      <div>${card("Leasing", `<div class="info-grid">${info("Leasing Rep", esc(REL.userName(p.leasingRepId)))}${info("Broker", esc(p.brokerName))}${info("Broker Phone", p.brokerPhone ? `<a href="tel:${esc(p.brokerPhone)}">${esc(p.brokerPhone)}</a>` : "—")}${info("Broker Email", p.brokerEmail ? `<a href="mailto:${esc(p.brokerEmail)}">${esc(p.brokerEmail)}</a>` : "—")}${info("Broker Start", fmtDate(p.brokerStart))}${info("Broker Expiration", p.brokerExpiration ? fmtDate(p.brokerExpiration) + (daysUntil(p.brokerExpiration) < 30 ? ` <span class="badge b-bad">${daysUntil(p.brokerExpiration) < 0 ? "Expired" : daysUntil(p.brokerExpiration) + " days"}</span>` : "") : "—")}</div>
        ${leaseEdit ? `<div style="margin-top:12px;display:flex;gap:8px"><button class="btn" onclick="editLeasingAssign('${esc(id)}')">Assign rep / broker</button><button class="btn" onclick="editListing('${esc(id)}')">Lease / sale listing</button></div>` : ""}`)}</div></div>`;
  } else if (t.cur === "units") {
    body = card("Units", table([
      { h: "Suite / Unit #", r: u => `<b>${esc(u.unit)}</b>` }, { h: "Space type", r: u => esc(u.type || "") }, { h: "Area (SQFT)", cls: "r", r: u => num(u.area) },
      { h: "Status", r: u => (u.placeholder ? `<span class="badge b-gray">To set up</span>` : statusBadge(u.status)) + (u.notAvailable && u.status !== "Leased" ? ` <span class="badge b-gray">Not available</span>` : "") },
      { h: "Tenant", r: u => { const tn = REL.tenantOfUnit(u); return tn ? nameLink("tenant", tn.id, tn.name) : "—"; } },
      { h: "Monthly Rent", cls: "r", r: u => money(u.monthlyRent) },
      ...(admin ? [{ h: "", r: u => `<span class="link" onclick="event.stopPropagation();editUnit('${esc(id)}','${esc(u.id)}')">Edit</span>` }] : []),
    ], units), admin ? `<button class="btn gold" onclick="editUnit('${esc(id)}')">+ Add Unit</button>` : "");
  } else if (t.cur === "tenants") body = card("Tenants", tenantTable(tenants, false));
  else if (t.cur === "leasing") body = leasingForProperty(id);
  else if (t.cur === "fin") body = propertyFinancialsTab(id);
  else body = arTable(REL.arOfProperty(id), false);
  return fullScreen(`${esc(p.name)} ${listingBadge(M.listingType(p))}`, `Property · ${esc(p.code || "")}`,
    `<div class="fs-pin"><div class="grid-4 mb">${statCard("Occupancy", pct(s.occupancy), `${num(s.leasedUnits)} of ${num(s.units)} units leased`, null, s.occupancy != null && s.occupancy < .7)}${statCard("Monthly Rent", money(s.rent), "Annualized " + moneyK(s.rent * 12))}${statCard("Vacant Area", num(s.vacantArea) + " SF", num(s.vacantUnits) + " vacant units")}${statCard("AR > 30 days", money(s.ar30), "Total owed " + money(s.arTotal), null, s.ar30 > 0)}</div>` + t.html + `</div><div class="fs-scroll">${body}</div>`,
    admin ? `<button class="btn" onclick="editProperty('${esc(id)}')">Edit</button>` : "");
};
function editProperty(id) {
  const p = id ? DB.get("properties", id) : { status: "Active" };
  openForm(id ? "Edit Property" : "Add Property", [
    { k: "code", label: "Yardi property code *", value: p.code }, { k: "status", label: "Status", type: "select", options: ["Active", "Sold"], value: p.status },
    { k: "name", label: "Name *", value: p.name, span: 2 }, { k: "address", label: "Property address *", value: p.address, span: 2 },
    { k: "city", label: "City", value: p.city }, { k: "state", label: "State", value: p.state }, { k: "zip", label: "Zip", value: p.zip },
    { k: "type", label: "Property type *", type: "select", options: [["", "— Select —"], ...PROP_TYPES], value: normPropType(p.type) }, { k: "totalArea", label: "Total area (SF) *", type: "number", value: p.totalArea },
    { k: "spaces", label: "Units * (at least 1, except Land)", type: "number", value: p.spaces },
    { k: "entityId", label: "Owning entity *", type: "select", options: [["", "— None —"], ...DB.all("entities").map(e => [e.id, e.name]).sort((a, b) => a[1].localeCompare(b[1]))], value: p.entityId },
    { k: "fundId", label: "Fund * (comes from the entity)", type: "select", options: [["", "— None —"], ...DB.all("funds").map(f => [f.id, f.name]).sort((a, b) => a[1].localeCompare(b[1]))], value: (p.fundIds || [])[0] },
    { k: "assetManagerId", label: "Asset manager", type: "select", options: userOptions(), value: p.assetManagerId },
    { k: "propertyManagerId", label: "Property manager", type: "select", options: userOptions(), value: p.propertyManagerId },
    { k: "purchasePrice", label: "Purchase price *", type: "number", value: p.purchasePrice }, { k: "appraisedValue", label: "Appraised value", type: "number", value: p.appraisedValue },
    { k: "appraisalDate", label: "Appraisal date", type: "date", value: p.appraisalDate },
  ], v => {
    if (!v.name) { toast("Name is required"); return false; }
    const nid = p.id || (v.code ? v.code.toLowerCase() : undefined);
    v.fundIds = !v.entityId && v.fundId ? [v.fundId] : []; delete v.fundId;
    const rec = { ...p, ...v, id: nid }, miss = propertyMissing(rec);
    // A new property must be complete. An existing one can be saved, and the "!" on the list shows what is still missing.
    if (!p.id && miss.length) { toast("Required: " + miss.join(", ")); return false; }
    if (!p.id && v.code && DB.get("properties", nid)) { toast("A property with code " + v.code + " already exists"); return false; }
    DB.upsert("properties", rec); toast(miss.length ? "Property saved. Still missing: " + miss.join(", ") : "Property saved");
  });
}
const UNIT_TYPES = ["Retail", "Commercial", "Residential"];
function editUnit(pid, uidv) {
  const u = uidv ? DB.get("units", uidv) : { propertyId: pid, status: "Vacant" };
  openForm(uidv ? "Edit Unit" : "Add Unit", [
    { k: "unit", label: "Suite / Unit #", value: u.unit }, { k: "area", label: "Area (SQFT)", type: "number", value: u.area },
    { k: "type", label: "Space type", type: "select", options: [["", "— Select —"], ...UNIT_TYPES, ...(u.type && !UNIT_TYPES.includes(u.type) ? [u.type] : [])], value: u.type },
    { k: "status", label: "Status", type: "select", options: ["Vacant", "Leased"], value: u.status || "Vacant" },
    { k: "monthlyRent", label: "Monthly rent", type: "number", value: u.monthlyRent }, { k: "notAvailable", label: "Not available for lease", type: "checkbox", value: u.notAvailable },
  ], v => { if (!v.unit) { toast("Unit number is required"); return false; } DB.upsert("units", { ...u, ...v, propertyId: pid, placeholder: false }); toast("Unit saved"); });
}

/* ======================= TENANTS ======================= */
function tenantTable(rows, withProperty = true) {
  const showAR = state.showAR.tenants;
  return table([
    { h: "Tenant", r: t => `<b>${esc(t.name)}</b><div class="hint">${esc(t.code || "")}</div>` },
    ...(withProperty ? [{ h: "Property", r: t => esc(DB.get("properties", t.propertyId)?.name || t.address || "—") }] : []),
    { h: "Suite", r: t => esc(t.suite || "") },
    { h: "Lease Start", r: t => fmtDate(t.leaseStart) },
    { h: "Lease End", r: t => { const d = daysUntil(t.leaseEnd); return fmtDate(t.leaseEnd) + (d != null && d < 0 ? ` <span class="badge b-gray">Expired</span>` : d != null && d <= 90 ? ` <span class="badge b-bad">${d} days</span>` : ""); } },
    { h: "Monthly Rent", cls: "r", r: t => money(t.monthlyRent) },
    ...(showAR ? [{ h: "AR Total", cls: "r", r: t => money(REL.arOfTenant(t).reduce((s, a) => s + (+a.total || 0), 0)) }, { h: "AR > 30", cls: "r", r: t => { const v = REL.arOfTenant(t).reduce((s, a) => s + M.over30(a), 0); return `<span style="${v > 0 ? "color:var(--bad);font-weight:700" : ""}">${money(v)}</span>`; } }] : []),
  ], rows, "tenant");
}
PAGES.tenants = () => {
  const fl = F("tenants"); let rows = DB.all("tenants");
  if (fl.fund) { const ids = new Set(REL.propertiesOfFund(fl.fund).map(p => p.id)); rows = rows.filter(t => ids.has(t.propertyId)); }
  if (fl.property) rows = rows.filter(t => t.propertyId === fl.property);
  if (fl.expiring) rows = rows.filter(t => { const d = daysUntil(t.leaseEnd); return d != null && d >= 0 && d <= +fl.expiring; });
  if (!fl.showExpired) rows = rows.filter(isActiveLease);
  if (fl.ar90) rows = rows.filter(t => REL.arOfTenant(t).some(a => (+a.d90plus || 0) > 0));
  if (fl.q) rows = rows.filter(t => [t.name, t.code, t.suite].some(x => norm(x).includes(norm(fl.q))));
  rows = rows.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  return `<div class="toolbar">
    <input placeholder="Filter by tenant or code" value="${esc(fl.q || "")}" onchange="setF('tenants','q',this.value)" style="padding:7px 10px;border:1px solid var(--line);border-radius:7px;font-size:13px">
    ${select(fundOptions(), fl.fund, "setF('tenants','fund',this.value)", "All funds")}
    ${select(DB.all("properties").map(p => [p.id, p.name]).sort((a, b) => a[1].localeCompare(b[1])), fl.property, "setF('tenants','property',this.value)", "All properties")}
    ${select([["30", "Expiring in 30 days"], ["90", "Expiring in 90 days"], ["180", "Expiring in 180 days"], ["365", "Expiring in 12 months"]], fl.expiring, "setF('tenants','expiring',this.value)", "Any expiration")}
    ${fl.ar90 ? `<span class="chip" onclick="setF('tenants','ar90',null)">Balance over 90 days ✕</span>` : ""}
    <label class="toggle"><input type="checkbox" ${fl.showExpired ? "checked" : ""} onchange="setF('tenants','showExpired',this.checked)"> Include expired leases</label>
    <div class="page-actions">${arToggle("tenants")}${AUTH.canEdit("tenants") ? `<button class="btn gold" onclick="editTenant()">+ Add Tenant</button>` : ""}</div></div>
    ${card(`Tenants (${rows.length})`, tenantTable(rows))}`;
};
PREVIEW.tenant = id => {
  const t = DB.get("tenants", id); if (!t) return ""; const p = DB.get("properties", t.propertyId); const ar = REL.arOfTenant(t);
  return popup(esc(t.name), `${esc(t.code || "")} · ${esc(p?.name || t.address || "")}${t.suite ? " · Suite " + esc(t.suite) : ""}`, `
    <div class="info-grid">${info("Lease Start", fmtDate(t.leaseStart))}${info("Lease End", fmtDate(t.leaseEnd))}${info("Monthly Rent", money(t.monthlyRent))}${info("Days to Expiration", t.leaseEnd ? num(daysUntil(t.leaseEnd)) : "—")}
    ${info("AR Total", money(ar.reduce((s, a) => s + (+a.total || 0), 0)))}${info("AR > 30", money(ar.reduce((s, a) => s + M.over30(a), 0)))}</div>`, fullBtn("tenant", id));
};
FULL.tenant = id => {
  const t = DB.get("tenants", id); if (!t) return ""; const p = DB.get("properties", t.propertyId);
  const show = state.showAR.tenantFull;
  return fullScreen(esc(t.name), "Tenant · " + esc(t.code || ""), `
    <div class="grid-2 mb">${card("Lease", `<div class="info-grid">${info("Tenant Code", esc(t.code))}${info("Business Name", esc(t.name))}${info("Lease Start", fmtDate(t.leaseStart))}${info("Lease End", fmtDate(t.leaseEnd))}${info("Monthly Rent", money(t.monthlyRent))}${info("Annual Rent", money((+t.monthlyRent || 0) * 12))}</div>`)}
    ${card("Location", `<div class="info-grid">${info("Property", p ? nameLink("property", p.id, p.name) : esc(t.address))}${info("Suite", esc(t.suite))}${info("City", esc(t.city || p?.city))}${info("State", esc(t.state || p?.state))}${info("Zip", esc(t.zip || p?.zip))}${info("Fund", p ? esc(REL.fundNames(p)) : "—")}</div>`)}</div>
    <div class="toolbar">${arToggle("tenantFull")}</div>${show ? card("Collections AR", arTable(REL.arOfTenant(t), true)) : ""}`,
    AUTH.canEdit("tenants") ? `<button class="btn" onclick="editTenant('${esc(id)}')">Edit</button>` : "");
};
function editTenant(id, preset = {}, after) {
  const t = id ? DB.get("tenants", id) : preset;
  openForm(id ? "Edit Tenant" : "Add Tenant", [
    { k: "code", label: "Tenant code", value: t.code }, { k: "name", label: "Business name", value: t.name },
    { k: "propertyId", label: "Property", type: "select", options: [["", "— Select —"], ...DB.all("properties").map(p => [p.id, p.name]).sort((a, b) => a[1].localeCompare(b[1]))], value: t.propertyId },
    { k: "suite", label: "Suite", value: t.suite },
    { k: "leaseStart", label: "Lease start", type: "date", value: t.leaseStart }, { k: "leaseEnd", label: "Lease end", type: "date", value: t.leaseEnd },
    { k: "monthlyRent", label: "Monthly rent", type: "number", value: t.monthlyRent },
  ], v => {
    if (!v.name) { toast("Business name is required"); return false; }
    const p = DB.get("properties", v.propertyId);
    const saved = DB.upsert("tenants", { ...t, ...v, id: t.id, address: p?.address || p?.name, city: p?.city, state: p?.state, zip: p?.zip });
    toast("Tenant saved"); if (after) after(saved);
  });
}
