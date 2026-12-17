/* =====================================================================
   Dashboard: key company data at a glance. Every number drills through.
   ===================================================================== */
function bars(items, onclick, fmt = num, gold) {
  const max = Math.max(1, ...items.map(i => i.v));
  return items.map(i => `<div class="bar-row" onclick="${onclick(i)}"><div class="bar-name" title="${esc(i.label)}">${esc(i.label)}</div><div class="bar-track"><div class="bar-fill ${gold ? "gold" : ""}" style="width:${(i.v / max * 100).toFixed(1)}%"></div></div><div class="bar-val">${fmt(i.v)}</div></div>`).join("") || `<div class="hint">No data yet.</div>`;
}
function cta(color, title, sub, count, onclick) {
  return `<div class="cta" onclick="${onclick}"><div class="cta-dot" style="background:${color}"></div><div><div class="cta-title">${esc(title)}</div><div class="cta-sub">${esc(sub)}</div></div><div class="cta-count">${count}</div></div>`;
}

PAGES.dashboard = () => {
  const props = DB.all("properties"), active = props.filter(p => (p.status || "Active") !== "Sold");
  if (!props.length) return card("Welcome to Mon Ami ERP", `<div class="placeholder" style="padding:50px"><h2>No data yet</h2><p>${AUTH.isAdmin() ? `Start by uploading the Fund Master List on <span class="link" onclick="navTo('uploads')">Data Uploads</span>.` : "An admin needs to upload the portfolio data first."}</p></div>`);
  const R = M.rollup(active);
  const ar = DB.all("arAging"), arAsOf = ar[0]?.asOf;
  const b = k => ar.reduce((s, a) => s + (+a[k] || 0), 0);
  const leaseSp = leaseSpaces(null), saleSp = saleSpaces();
  const acts30 = DB.where("leasingActivity", a => daysSince(a.createdAt || a.date) <= 30);
  const exp90 = DB.where("tenants", t => { const d = daysUntil(t.leaseEnd); return d != null && d >= 0 && d <= 90; }).sort((a, b) => a.leaseEnd.localeCompare(b.leaseEnd));
  const stats = active.map(p => ({ p, s: M.propertyStats(p) }));

  /* Outliers and calls to action */
  const noBroker = leaseSp.filter(s => !s.broker.name).length + saleSp.filter(s => !s.broker.name).length;
  const stale = [...leaseSp, ...saleSp].filter(s => !s.last || daysSince(s.last.createdAt || s.last.date) > 14).length;
  const brokerExp = active.filter(p => p.brokerExpiration && daysUntil(p.brokerExpiration) <= 30).length;
  const lowOcc = stats.filter(x => x.s.occupancy != null && x.s.occupancy < .7 && x.s.area > 0);
  const arHeavy = stats.filter(x => x.s.ar30 > 0 && x.s.rent > 0 && x.s.ar30 > x.s.rent);
  const ar90Tenants = ar.filter(a => (+a.d90plus || 0) > 0).length;
  const noAM = active.filter(p => !p.assetManagerId).length, noEntity = props.filter(p => !p.entityId).length;
  const noRep = leaseSp.filter(s => !s.repId).length;

  const ctas = [
    noBroker && cta("var(--bad)", "Listings with no broker", "Assign a third-party broker to these spaces", noBroker, "navTo('leasing',{broker:'none'})"),
    stale && cta("var(--bad)", "No leasing activity in 14 days", "Follow up with the broker and log the call", stale, "navTo('leasing',{stale:1})"),
    exp90.length && cta("var(--gold)", "Leases expiring in 90 days", "Start renewal or re-leasing", exp90.length, "navTo('tenants',{expiring:'90'})"),
    brokerExp && cta("var(--gold)", "Broker agreements expiring within 30 days", "Renew or replace the broker", brokerExp, "navTo('properties',{brokerExp:1})"),
    lowOcc.length && cta("var(--gold)", "Properties below 70% occupancy", "Review the leasing plan", lowOcc.length, "navTo('properties',{occBelow:0.7})"),
    arHeavy.length && cta("var(--bad)", "AR over 30 days exceeds a month of rent", "Escalate collections at these properties", arHeavy.length, "navTo('properties',{arOver30:1})"),
    ar90Tenants && cta("var(--bad)", "Tenants with balances over 90 days", "Candidates for legal or payment plans", ar90Tenants, "navTo('tenants',{ar90:1})"),
    noRep && cta("var(--mid)", "Vacant spaces without a Mon Ami leasing rep", "Assign an internal owner", noRep, "navTo('leasing',{rep:'none'})"),
    noAM && cta("var(--mid)", "Properties without an asset manager", "Data gap: assign on the property", noAM, "navTo('properties',{noAM:1})"),
    noEntity && cta("var(--mid)", "Properties not linked to an entity", "Data gap: they won't roll up to a fund", noEntity, "navTo('properties',{noEntity:1})"),
  ].filter(Boolean);

  const byFund = DB.all("funds").map(f => ({ id: f.id, label: f.name, v: REL.propertiesOfFund(f.id).filter(p => p.status !== "Sold").length })).filter(x => x.v).sort((a, b) => b.v - a.v);
  const typeMap = {}; active.forEach(p => { const t = p.type || "Unspecified"; typeMap[t] = (typeMap[t] || 0) + 1; });
  const byType = Object.entries(typeMap).map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v);
  const stMap = {}; active.forEach(p => { const t = p.state || "—"; stMap[t] = (stMap[t] || 0) + 1; });

  const stageCounts = (sp, pipe) => STAGES[pipe].map(st => ({ label: st, v: sp.filter(s => s.stage === st).length }));
  const actByType = {}; acts30.forEach(a => { actByType[a.type] = (actByType[a.type] || 0) + 1; });
  const recent = [...DB.all("leasingActivity")].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 8);

  return `
  <div class="grid-4 mb">
    ${statCard("Properties", num(R.count), `${num(props.length - active.length)} sold · ${num(R.units)} units · ${num(DB.all("funds").length)} funds`, "navTo('properties',{status:'Active'})")}
    ${statCard("Occupancy (by area)", pct(R.occupancy), `${num(R.vacantArea)} SF vacant · based on ${num(R.withUnits)} properties with unit data`, "navTo('properties',{vacant:1})", R.occupancy != null && R.occupancy < .8)}
    ${statCard("Monthly Rent", moneyK(R.rent), `${moneyK(R.rent * 12)} annualized · ${num(DB.where("tenants", isActiveLease).length)} active leases`, "navTo('tenants')")}
    ${statCard("AR over 30 days", moneyK(R.ar30), ar.length ? `${moneyK(b("total"))} total owed${arAsOf ? " · as of " + fmtDate(arAsOf) : ""}` : "Upload the Yardi aging", "navTo('properties',{arOver30:1})", R.ar30 > 0)}
  </div>
  <div class="grid-2 mb">
    ${card("Calls to action", ctas.join("") || `<div class="empty">Nothing needs attention right now.</div>`)}
    ${card("Leasing & sales", `
      <div class="grid-3 mb" style="gap:10px">
        ${statCard("Lease pipeline", num(leaseSp.length), `${num(leaseSp.filter(s => s.stage !== "Available").length)} active deals`, "navTo('leasing',{pipeline:'lease'})")}
        ${statCard("Sale pipeline", num(saleSp.length), `${num(saleSp.filter(s => s.stage !== "Listed").length)} active deals`, "navTo('leasing',{pipeline:'sale'})")}
        ${statCard("Activity (30 days)", num(acts30.length), Object.entries(actByType).slice(0, 3).map(([k, v]) => `${v} ${k}`).join(" · ") || "None logged")}
      </div>
      <div class="section-title" style="margin-top:0">Lease pipeline by stage</div>${bars(stageCounts(leaseSp, "lease"), () => "navTo('leasing',{pipeline:'lease',view:'board'})")}
      ${saleSp.length ? `<div class="section-title">Sale pipeline by stage</div>${bars(stageCounts(saleSp, "sale"), () => "navTo('leasing',{pipeline:'sale',view:'board'})", num, true)}` : ""}`)}
  </div>
  <div class="grid-3 mb">
    ${card("Properties by fund", bars(byFund.slice(0, 12), i => `openFull('fund','${esc(i.id)}')`))}
    ${card("Properties by type", bars(byType, i => `navTo('properties',{type:${jsq(i.label === "Unspecified" ? "" : i.label)}})`, num, true) + `<div class="section-title">By state</div><div class="chips">${Object.entries(stMap).sort((a, b) => b[1] - a[1]).map(([s, n]) => `<span class="chip">${esc(s)} · ${n}</span>`).join("")}</div>`)}
    ${card("Lowest occupancy", bars(stats.filter(x => x.s.occupancy != null && x.s.area > 0).sort((a, b) => a.s.occupancy - b.s.occupancy).slice(0, 8).map(x => ({ id: x.p.id, label: x.p.name, v: x.s.occupancy * 100 })), i => `openFull('property','${esc(i.id)}')`, v => v.toFixed(0) + "%"))}
  </div>
  <div class="grid-3">
    ${card("Collections AR", ar.length ? `
      ${bars([["0-30", "d0_30"], ["31-60", "d31_60"], ["61-90", "d61_90"], ["90+", "d90plus"]].map(([l, k]) => ({ label: l + " days", v: b(k) })), () => "navTo('properties',{arOver30:1})", moneyK, true)}
      <div class="section-title">Largest balances over 30 days</div>
      ${ar.filter(a => M.over30(a) > 0).sort((a, c) => M.over30(c) - M.over30(a)).slice(0, 5).map(a => { const t = DB.all("tenants").find(x => x.code && x.code === a.tenantCode); const p = DB.get("properties", a.propertyId); return `<div class="feed-item" style="cursor:pointer" onclick="${t ? `openFull('tenant','${esc(t.id)}')` : p ? `openFull('property','${esc(p.id)}')` : ""}"><b>${esc(a.tenantName)}</b> · ${money(M.over30(a))}<div class="feed-meta">${esc(p?.name || a.propertyCode || "")}</div></div>`; }).join("")}` : `<div class="empty">Upload the Yardi aging report to see AR.</div>`)}
    ${card("Leases expiring in 90 days", exp90.slice(0, 8).map(t => `<div class="feed-item" style="cursor:pointer" ${clickAttrs("tenant", t.id)}><b>${esc(t.name)}</b> · ${fmtDate(t.leaseEnd)} <span class="badge ${daysUntil(t.leaseEnd) <= 30 ? "b-bad" : "b-gold"}">${daysUntil(t.leaseEnd)} days</span><div class="feed-meta">${esc(DB.get("properties", t.propertyId)?.name || "")}${t.monthlyRent ? " · " + money(t.monthlyRent) + "/mo" : ""}</div></div>`).join("") + (exp90.length > 8 ? `<div class="link" style="margin-top:8px" onclick="navTo('tenants',{expiring:'90'})">See all ${exp90.length}</div>` : "") || `<div class="empty">No leases expire in the next 90 days.</div>`)}
    ${card("Recent leasing activity", recent.map(a => { const p = DB.get("properties", a.propertyId); return `<div class="feed-item" style="cursor:pointer" onclick="openFull('space','${esc(a.listingId)}')"><b>${esc(a.type)}</b> · ${esc(p?.name || "")}${a.prospect ? " · " + esc(a.prospect) : ""}<div class="feed-meta">${esc(a.byName || "")} · ${fmtDate(a.date)}</div></div>`; }).join("") || `<div class="empty">No activity logged yet.</div>`)}
  </div>`;
};
