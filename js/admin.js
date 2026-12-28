/* =====================================================================
   Admin: Data Uploads, Mon Ami Users, Collections placeholder
   ===================================================================== */
let UP = null;   // pending upload: {fileName, sheets, format, table, sheetIdx, headerIdx, map, parsed, mode}

PAGES.uploads = () => {
  if (!AUTH.isAdmin()) return card("Data Uploads", `<div class="empty">Only admins can upload data.</div>`);
  const counts = Object.keys(TABLES).filter(t => t !== "files").map(t => [t, DB.all(t).length]);
  return `<div class="two-col"><div>
    ${card("Upload a CSV or Excel file", `
      <div class="drop" id="drop" ondragover="event.preventDefault();this.classList.add('on')" ondragleave="this.classList.remove('on')" ondrop="event.preventDefault();this.classList.remove('on');handleUpload(event.dataTransfer.files)">
        <div style="font-size:15px;font-weight:700;color:var(--navy)">Drop a file here</div>
        <div style="margin:6px 0 12px">or</div>
        <label class="btn gold" style="display:inline-block">Choose files<input type="file" multiple accept=".csv,.xlsx,.xls,.xlsm,.zip" style="display:none" onchange="handleUpload(this.files);this.value=''"></label>
        <div class="hint" style="margin-top:12px">Recognized automatically: Fund Master List, Yardi commercial property list, Yardi Trial Balance (property or entity), Yardi financial package or statement (Balance Sheet, Income Statement, Trailing 12), Yardi AR aging.<br>Other files are matched to a database by their column headers.<br>For a month of trial balances, drop a .zip or select all the files at once.</div>
      </div>
      ${UP ? `<div style="margin-top:18px">${uploadPanel()}</div>` : ""}`)}
  </div><div>
    ${card("Databases", `<div class="data-table"><table><thead><tr><th>Database</th><th class="r">Records</th><th></th></tr></thead><tbody>
      ${counts.map(([t, n]) => `<tr><td>${esc(TABLES[t])}</td><td class="r">${num(n)}</td><td class="r">${FIELDS[t] ? `<span class="link" onclick="downloadTemplate('${t}')">Template</span>` : `<span class="hint">${t === "collectionsActivity" || t === "leasingActivity" || t === "listings" || t.startsWith("knowledge") ? "Logged in app" : ""}</span>`}</td></tr>`).join("")}</tbody></table></div>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="exportAll()">Back up all data (JSON)</button><label class="btn">Restore backup<input type="file" accept=".json" style="display:none" onchange="restoreAll(this.files[0])"></label><button class="btn" style="color:var(--bad)" onclick="clearAllData()">Clear all data</button></div>`)}
    <div style="height:18px"></div>
    ${card("Upload order", `<ol style="font-size:13px;line-height:1.8;padding-left:18px">
      <li>Mon Ami Users (asset managers, property managers, leasing reps)</li>
      <li>Fund Master List: creates funds, entities and properties</li>
      <li>Properties: codes, addresses, types, areas, managers, values, brokers</li>
      <li>Units, then Tenants (from the Yardi rent roll)</li>
      <li>Collections AR (Yardi aging)</li>
      <li>Property and entity financials (Yardi financial package or trial balance, one file per property or entity per month)</li></ol>
      <div class="hint">Uploads update matching records (by code or name) and add new ones, so you can re-upload a newer file at any time.</div>`)}
  </div></div>`;
};

async function handleUpload(files) {
  if (!files || !files.length) return;
  files = [...files];
  // A zip, or several files: monthly trial balances, one per property or entity.
  if (files.length > 1 || /\.zip$/i.test(files[0].name)) { await handleTrialBalanceBatch(files); return; }
  const file = files[0];
  try {
    const sheets = await readWorkbook(file);
    const format = detectFormat(sheets);
    UP = { fileName: file.name, sheets, format, mode: "merge" };
    if (format === "fundMaster") UP.parsed = parseFundMaster(sheets);
    else if (format === "trialBalance") { UP.parsed = parseTrialBalance(sheets); Object.assign(UP, trialBalanceOwner(UP.parsed)); }
    else if (format === "yardiPropertyList") UP.parsed = parseYardiPropertyList(sheets);
    else if (format === "yardiAging") { UP.parsed = parseYardiAging(sheets); UP.asOf = today(); UP.mode = "replace"; }
    else { UP.sheetIdx = sheets.findIndex(s => s.rows.length > 1); if (UP.sheetIdx < 0) UP.sheetIdx = 0; guessTable(); }
  } catch (e) { UP = null; toast(e.message); console.error(e); }
  render();
}
async function handleTrialBalanceBatch(files) {
  try {
    toast("Reading files…");
    const books = await readManyWorkbooks(files);
    const items = books.map(b => {
      if (b.error) return { fileName: b.name, problem: b.error };
      if (detectFormat(b.sheets) !== "trialBalance") return { fileName: b.name, problem: "Not a Yardi trial balance" };
      const t = parseTrialBalance(b.sheets), o = trialBalanceOwner(t);
      return { fileName: b.name, parsed: t, ...o };
    });
    if (!items.length) throw new Error("No spreadsheets found in what you uploaded.");
    UP = { format: "trialBalanceBatch", fileName: files.map(f => f.name).join(", "), items };
  } catch (e) { UP = null; toast(e.message); console.error(e); }
  render();
}
const tbBatchIssue = it => it.problem || (!it.parsed.period ? "Period not found" : !it.parsed.lines.length && !it.parsed.statements ? "No GL accounts found" : !it.ownerId ? (it.target === "property" ? `Property ${it.parsed.pcode || ""} not in the app` : "Entity not found") : null);
function tbBatchPanel() {
  const its = UP.items, ok = its.filter(it => !tbBatchIssue(it)), periods = [...new Set(ok.map(it => it.parsed.period))];
  const dup = new Set(), seen = new Set(); ok.forEach(it => { const k = it.ownerId + "|" + it.parsed.period; if (seen.has(k)) dup.add(k); seen.add(k); });
  const owners = t => (t === "property" ? DB.all("properties").map(p => [p.id, `${p.name}${p.code ? " (" + p.code + ")" : ""}`]) : DB.all("entities").map(e => [e.id, e.name])).sort((a, b) => a[1].localeCompare(b[1]));
  const propOpts = owners("property"), entOpts = owners("entity");
  return `<div class="notice ok"><b>${num(its.length)} files</b> · ${num(ok.length)} trial balances ready${periods.length ? " for " + periods.map(fmtPeriod).join(", ") : ""}.</div>
    ${its.length - ok.length ? `<div class="notice bad" style="margin-top:8px">${num(its.length - ok.length)} files will be skipped. Pick the property or entity below to include them.</div>` : ""}
    ${dup.size ? `<div class="notice bad" style="margin-top:8px">Some properties have two files for the same month. The last one wins.</div>` : ""}
    <div class="data-table" style="margin-top:10px;max-height:420px;overflow:auto"><table><thead><tr><th>File</th><th>Period</th><th>Save to</th><th class="r">Accounts</th><th></th></tr></thead><tbody>
    ${its.map((it, i) => { const issue = tbBatchIssue(it); return `<tr><td>${esc(it.fileName)}${it.parsed ? `<div class="hint">${esc(it.parsed.title || "")}</div>` : ""}</td>
      <td>${it.parsed?.period ? fmtPeriod(it.parsed.period) : "—"}</td>
      <td>${it.parsed ? `${select([["property", "Property"], ["entity", "Entity"]], it.target, `UP.items[${i}].target=this.value;UP.items[${i}].ownerId=null;render()`)} ${select(it.target === "property" ? propOpts : entOpts, it.ownerId, `UP.items[${i}].ownerId=this.value||null;render()`, "— Select —")}` : ""}</td>
      <td class="r">${it.parsed ? num(it.parsed.lines.length) : ""}</td>
      <td>${issue ? `<span class="badge b-bad">${esc(issue)}</span>` : `<span class="badge b-gray">Ready</span>`}</td></tr>`; }).join("")}</tbody></table></div>
    <div class="hint" style="margin:10px 0">Each file replaces what's already on file for that property or entity and month.</div>${ok.some(it => it.parsed.statements) ? refreshMonthsBox() : ""}${uploadButtons(!ok.length)}`;
}
async function commitTrialBalanceBatch() {
  const ok = UP.items.filter(it => !tbBatchIssue(it)), skipped = UP.items.length - ok.length, warns = []; let n = 0, saved = 0, missing = false;
  for (const it of ok) {
    const t = it.parsed, table = it.target === "property" ? "propertyFinancials" : "entityFinancials";
    if (it.target === "property" && t.pcode) { const p = DB.get("properties", it.ownerId); if (p && !p.code) DB.upsert("properties", { ...p, code: t.pcode }); }
    if (it.target === "property" && t.statements && !missing) {
      try { const r = await commitStatements(it.ownerId, t, it.fileName, UP.refreshMonths); if (r.missing) { missing = true; warns.push(r.warn); } else { saved++; if (r.warn) warns.push(`${it.fileName}: ${r.warn}`); } }
      catch (e) { warns.push(`${it.fileName}: ${e.message}`); n++; continue; }
    }
    if (t.lines.length) await DB.replaceWhere(table, { ownerId: it.ownerId, period: t.period },
      t.lines.map(l => ({ ...l, id: `tb_${it.ownerId}_${t.period}_${l.account}`, ownerId: it.ownerId, period: t.period, source: it.fileName })));
    n++; if (ok.length > 3) toast(`Saved ${n} of ${ok.length} trial balances`);
  }
  await DB.commitBatch();
  return [`${ok.length} trial balances saved (${num(ok.reduce((s, it) => s + it.parsed.lines.length, 0))} GL lines).`].concat(saved ? [`Balance Sheet, Income Statement and monthly statements saved for ${num(saved)} properties.`] : [], warns, skipped ? [`${skipped} files skipped: ${UP.items.filter(it => tbBatchIssue(it)).map(it => `${it.fileName} (${tbBatchIssue(it)})`).join(", ")}.`] : []);
}
const refreshMonthsBox = () => `<label class="toggle" style="margin-bottom:10px"><input type="checkbox" ${UP.refreshMonths ? "checked" : ""} onchange="UP.refreshMonths=this.checked">Refresh earlier months already on file with this file's Trailing 12 numbers</label>`;
function guessTable() {
  const rows = UP.sheets[UP.sheetIdx].rows; let best = "properties", score = -1;
  UPLOADABLE.forEach(t => { const hi = findHeaderRow(rows, t); const m = autoMap((rows[hi] || []).map(clean.str), t); const sc = Object.keys(m).length / FIELDS[t].length + Object.keys(m).length * .05; if (sc > score) { score = sc; best = t; } });
  setUploadTable(best, true);
}
function setUploadTable(t, silent) {
  UP.table = t; const rows = UP.sheets[UP.sheetIdx].rows;
  UP.headerIdx = findHeaderRow(rows, t); UP.map = autoMap((rows[UP.headerIdx] || []).map(clean.str), t);
  if (!silent) render();
}
function uploadPanel() {
  const head = `<div class="notice ok"><b>${esc(UP.fileName)}</b> · `;
  if (UP.format === "fundMaster") {
    const p = UP.parsed;
    return head + `recognized as the Fund Master List.</div><div class="info-grid">${info("Funds", num(p.funds.length))}${info("Entities (LLCs)", num(new Set(p.entities.map(e => e.name)).size))}${info("Properties", num(p.properties.length))}${info("With Yardi code", num(p.properties.filter(x => x.code).length))}</div>
      ${p.notes.map(n => `<div class="notice bad" style="margin-top:8px">${esc(n)}</div>`).join("")}
      <div class="hint" style="margin:10px 0">Funds, entities and properties are added or matched by name and code. Existing records are kept.</div>${uploadButtons()}`;
  }
  if (UP.format === "trialBalanceBatch") return tbBatchPanel();
  if (UP.format === "yardiPropertyList") {
    const p = UP.parsed, taken = new Set(), known = p.properties.filter(x => { const ex = findProperty(x.code) || matchUncodedProperty(x, taken); if (ex) taken.add(ex.id); return ex; }).length;
    return head + `recognized as a Yardi commercial property list.</div><div class="info-grid">${info("Properties", num(p.properties.length))}${info("Already in the app", num(known))}${info("New", num(p.properties.length - known))}${info("LLC rows (saved as entity codes)", num(p.entities.length))}</div>
      ${p.notes.map(n => `<div class="notice bad" style="margin-top:8px">${esc(n)}</div>`).join("")}
      <div class="hint" style="margin:10px 0">Updates name, Yardi code, address, city, state, zip, market, total area and units. Properties are matched by Yardi code, or by address when the app has no code for them yet; their LLC and fund stay as they are. Vacant area and occupancy in the file are ignored. A property not in the app yet is added only when it has every required field (code, address, type, units, total area, purchase price, entity and fund).</div>${uploadButtons()}`;
  }
  if (UP.format === "trialBalance") {
    const t = UP.parsed;
    const ownerOpts = UP.target === "property" ? DB.all("properties").map(p => [p.id, `${p.name} ${p.code ? "(" + p.code + ")" : ""}`]) : DB.all("entities").map(e => [e.id, e.name]);
    return head + `recognized as ${t.kind === "statements" ? "a Yardi balance sheet and income statement" : "a Yardi Trial Balance"}.</div><div class="info-grid">${info("Report", esc(t.title))}${info("Period", t.period ? fmtPeriod(t.period) : `<span style="color:var(--bad)">Not found</span>`)}${info("Ownership entity", esc(t.entityName || "—"))}${info("GL accounts", num(t.lines.length))}</div>
      <div class="form-2" style="margin-top:12px"><div class="form-row"><label>Save as</label>${select([["property", "Property financials"], ["entity", "Entity financials"]], UP.target, "UP.target=this.value;UP.ownerId=null;render()")}</div>
      <div class="form-row"><label>${UP.target === "property" ? "Property" : "Entity"}</label>${select(ownerOpts.sort((a, b) => a[1].localeCompare(b[1])), UP.ownerId, "UP.ownerId=this.value;render()", "— Select —")}</div></div>
      ${UP.target === "property" && !UP.ownerId && t.pcode ? `<div class="notice bad">Property ${esc(t.pcode)} isn't in the database yet. Upload it first or pick the property above.</div>` : ""}
      ${UP.fromProperty && UP.target === "property" && UP.ownerId && UP.ownerId !== UP.fromProperty ? `<div class="notice bad" style="margin-bottom:10px">This file is for ${esc(DB.get("properties", UP.ownerId)?.name || "another property")}, not ${esc(DB.get("properties", UP.fromProperty)?.name || "the property you were on")}.</div>` : ""}
      ${UP.target === "property" && t.statements ? `<div class="info-grid" style="margin-bottom:12px">${info("Statements found", esc(statementList(t.statements)))}${info("Basis", esc(t.statements.book || "—"))}</div>${refreshMonthsBox()}` : ""}
      <div class="hint" style="margin-bottom:10px">Anything already on file for this ${UP.target} and period is replaced.${t.statements ? " Other months stay on file." : ""}</div>${uploadButtons(!UP.ownerId || !t.period)}`;
  }
  if (UP.format === "yardiAging") {
    const r = UP.parsed, matched = r.filter(x => findProperty(x.propertyCode)).length;
    return head + `recognized as a Yardi AR aging report.</div><div class="info-grid">${info("Tenant balances", num(r.length))}${info("Matched to properties", `${num(matched)} of ${num(r.length)}`)}${info("Total owed", money(r.reduce((s, x) => s + (x.total || 0), 0)))}${info("Tabs", esc(UP.sheets.map(s => s.name).join(", ")))}</div>
      <div class="form-2" style="margin-top:12px"><div class="form-row"><label>Aging as of</label><input type="date" value="${esc(UP.asOf)}" onchange="UP.asOf=this.value"></div>
      <div class="form-row"><label>Mode</label>${select([["replace", "Replace current AR"], ["merge", "Add to current AR"]], UP.mode, "UP.mode=this.value")}</div></div>${uploadButtons()}`;
  }
  const sh = UP.sheets[UP.sheetIdx], headers = (sh.rows[UP.headerIdx] || []).map(clean.str);
  const preview = rowsToRecords(sh.rows, UP.headerIdx, UP.map, UP.table).slice(0, 5);
  const fields = FIELDS[UP.table];
  return `<div class="notice">${esc(UP.fileName)} · check the column matches below, then import.</div>
    <div class="form-3"><div class="form-row"><label>Sheet</label>${select(UP.sheets.map((s, i) => [i, s.name]), UP.sheetIdx, "UP.sheetIdx=+this.value;guessTable();render()")}</div>
    <div class="form-row"><label>Import into</label>${select(UPLOADABLE.map(t => [t, TABLES[t]]), UP.table, "setUploadTable(this.value)")}</div>
    <div class="form-row"><label>Header row</label>${select(sh.rows.slice(0, 15).map((r, i) => [i, `Row ${i + 1}: ${r.filter(Boolean).slice(0, 3).join(", ").slice(0, 40)}`]), UP.headerIdx, "UP.headerIdx=+this.value;UP.map=autoMap((UP.sheets[UP.sheetIdx].rows[UP.headerIdx]||[]).map(clean.str),UP.table);render()")}</div></div>
    <div class="section-title">Column matches</div>
    <div class="form-3">${fields.map(([k, label]) => `<div class="form-row"><label>${esc(label)}</label>${select(headers.map((h, i) => [i, h || `Column ${i + 1}`]), UP.map[k], `if(this.value==='')delete UP.map['${k}'];else UP.map['${k}']=+this.value;render()`, "— not in file —")}</div>`).join("")}</div>
    <div class="section-title">Preview (first 5 rows)</div>
    <div class="data-table"><table><thead><tr>${fields.filter(f => UP.map[f[0]] != null).map(f => `<th>${esc(f[1])}</th>`).join("")}</tr></thead><tbody>${preview.map(r => `<tr>${fields.filter(f => UP.map[f[0]] != null).map(f => `<td>${esc(r[f[0]] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="form-row" style="margin-top:12px;max-width:320px"><label>Mode</label>${select([["merge", "Update matches and add new"], ["replace", "Replace the whole database"]], UP.mode, "UP.mode=this.value")}</div>
    ${uploadButtons()}`;
}
const uploadButtons = disabled => (disabled = disabled || UP.saving, `<div style="display:flex;gap:8px;margin-top:8px"><button class="btn gold" ${disabled ? "disabled style='opacity:.5'" : ""} onclick="commitUpload()">${UP.saving ? "Saving…" : "Import"}</button><button class="btn" ${UP.saving ? "disabled" : ""} onclick="UP=null;render()">Cancel</button></div>`);

async function commitUpload() {
  if (UP.saving) return;
  UP.saving = true; render();
  // Large files are saved in batches; show how far along the save is.
  DB.progress = (what, n, of) => { if (of > 500) toast(`Saving ${what}: ${num(n)} of ${num(of)}`); };
  DB.beginBatch();
  try {
    let msgs = [];
    if (UP.format === "fundMaster") { msgs = await commitFundMaster(UP.parsed); await DB.commitBatch(); }
    else if (UP.format === "yardiPropertyList") { msgs = commitYardiPropertyList(UP.parsed); await DB.commitBatch(); }
    else if (UP.format === "trialBalanceBatch") msgs = await commitTrialBalanceBatch();
    else if (UP.format === "trialBalance") {
      const t = UP.parsed, table = UP.target === "property" ? "propertyFinancials" : "entityFinancials";
      if (UP.target === "property" && t.pcode) { const p = DB.get("properties", UP.ownerId); if (p && !p.code) DB.upsert("properties", { ...p, code: t.pcode }); }
      await DB.commitBatch();
      const st = UP.target === "property" && t.statements ? await commitStatements(UP.ownerId, t, UP.fileName, UP.refreshMonths) : null;
      // One id per owner, month and account, so re-uploading a month updates the same rows.
      if (t.lines.length) await DB.replaceWhere(table, { ownerId: UP.ownerId, period: t.period },
        t.lines.map(l => ({ ...l, id: `tb_${UP.ownerId}_${t.period}_${l.account}`, ownerId: UP.ownerId, period: t.period, source: UP.fileName })));
      msgs = [st?.text, st?.warn, t.lines.length ? `${t.lines.length} GL accounts saved for ${fmtPeriod(t.period)}.` : null].filter(Boolean);
      // Back to the property the file was added from, on its Financials tab.
      if (st && !st.missing && UP.fromProperty === UP.ownerId) Object.assign(state, { page: "properties", full: { kind: "property", id: UP.ownerId } });
    } else if (UP.format === "yardiAging") {
      const recs = UP.parsed.map(r => ({ ...RESOLVE.arAging(r), asOf: UP.asOf, collectorTab: r.collectorTab, pastTenant: r.pastTenant })).filter(Boolean);
      await DB.commitBatch();
      if (UP.mode === "replace") await DB.replaceAll("arAging", recs); else await DB.appendMany("arAging", recs);
      const un = recs.filter(r => !DB.get("properties", r.propertyId)).length;
      msgs = [`${recs.length} AR balances imported as of ${fmtDate(UP.asOf)}.`].concat(un ? [`${un} balances have property codes that aren't in the database yet. They'll link automatically once those properties are uploaded.`] : []);
    } else {
      const sh = UP.sheets[UP.sheetIdx], raw = rowsToRecords(sh.rows, UP.headerIdx, UP.map, UP.table);
      // Rows are matched to existing records first, so a replace keeps their ids and links.
      const recs = new Map(), incomplete = []; let skipped = 0;
      for (const r of raw) {
        const o = RESOLVE[UP.table](r); if (!o) { skipped++; continue; }
        // A new property must have every required field; an existing one is updated as before.
        if (UP.table === "properties" && !(o.id && DB.get("properties", o.id))) {
          const miss = propertyMissing(o); if (miss.length) { incomplete.push(`${o.code || o.name}: ${miss.join(", ")}`); continue; }
        }
        const saved = DB.upsert(UP.table, o); recs.set(saved.id, saved);
      }
      if (UP.mode === "replace") { delete DB._batch[UP.table]; await DB.commitBatch(); await DB.replaceAll(UP.table, [...recs.values()]); }
      else await DB.commitBatch();
      msgs = [`${recs.size} ${TABLES[UP.table].toLowerCase()} records imported${UP.mode === "replace" ? " (the database now holds only these)" : ""}.`].concat(skipped ? [`${skipped} rows skipped (missing a name, or the property or entity wasn't found).`] : [])
        .concat(incomplete.length ? [`${incomplete.length} new properties not added because required fields are missing: ${incomplete.join("; ")}.`] : []);
    }
    UP = null; DB.reindex(); render();
    setState({ modal: { title: "Import complete", html: msgs.map(m => `<div class="feed-item">${esc(m)}</div>`).join(""), saveLabel: null } });
  } catch (e) {
    console.error(e); DB.cancelBatch(); if (UP) UP.saving = false; render();
    setState({ modal: { title: "Import failed", html: `<div class="notice bad">${esc(e.message || e)}</div><div class="feed-item">Some rows may not have been saved. Reload the page to see what's in the shared database, then upload the file again. Re-uploading is safe: matching records are updated, not duplicated.</div>`, saveLabel: null } });
  } finally { DB.progress = null; }
}
function downloadTemplate(t) {
  const csv = FIELDS[t].map(f => `"${f[1]}"`).join(",") + "\n";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `Mon Ami ERP - ${TABLES[t]} template.csv`; a.click();
}
async function exportAll() {
  let statements; try { statements = await STMT.exportAll(); } catch (e) { return toast("Backup failed: " + (e.message || e)); }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(statements ? { ...DB.data, propertyStatements: statements } : DB.data)], { type: "application/json" })); a.download = `Mon Ami ERP backup ${today()}.json`; a.click();
}
async function restoreAll(file) {
  if (!file || !confirm("Replace all data in the app with this backup?")) return;
  try { const d = JSON.parse(await file.text()); for (const t in TABLES) if (d[t]) await DB.replaceAll(t, d[t]);   // a backup made before a table existed leaves it alone
    if (d.propertyStatements) await STMT.restore(d.propertyStatements);
    toast("Backup restored"); }
  catch (e) { console.error(e); toast("Restore failed: " + (e.message || e) + ". Reload and try again."); }
  render();
}
async function clearAllData() {
  if (!confirm("Delete all data in the app, including Knowledge Center documents? Download a backup first if you may need it. This can't be undone.")) return;
  try { await DB.clearAll(); await STMT.clearAll(); toast("All data cleared"); } catch (e) { console.error(e); toast("Couldn't clear all data: " + (e.message || e)); }
  render();
}

/* ======================= USERS ======================= */
/* Last sign-in comes from Supabase Auth (admins only, supabase/user_sign_ins.sql). */
const SIGNINS = { map: null, loading: false, missing: false };
async function loadSignIns() {
  if (SIGNINS.loading || !SHARED || !AUTH.isAdmin()) return; SIGNINS.loading = true;
  const { data, error } = await DB.backend.client.rpc("user_sign_ins");
  SIGNINS.loading = false;
  if (error) { console.warn(error); SIGNINS.missing = true; SIGNINS.map = new Map(); }
  else SIGNINS.map = new Map((data || []).map(r => [norm(r.email), r]));
  if (state.page === "users") render();
}
const fmtDateTime = d => d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
function signInCell(u) {
  if (!SIGNINS.map) return `<span class="hint">…</span>`;
  if (SIGNINS.missing) return `<span class="hint" title="Run supabase/user_sign_ins.sql in Supabase">Not available yet</span>`;
  const r = SIGNINS.map.get(norm(u.email));
  if (r?.last_sign_in_at) return fmtDateTime(r.last_sign_in_at);
  return `<span class="hint">${u.invitedAt ? "Invited " + fmtDate(u.invitedAt) + ", never signed in" : "Never"}</span>`;
}
/* Email the user a sign-in link. On first sign-in the app asks them to create a password. */
async function inviteUser(id, quiet) {
  const u = DB.get("users", id); if (!u?.email) return toast("Add an email first");
  if (!SHARED) { if (!quiet) toast("Emails can only be sent when the shared database is connected"); return; }
  const { error } = await DB.backend.client.auth.signInWithOtp({ email: u.email, options: { shouldCreateUser: true, emailRedirectTo: appUrl() } });
  if (error) return toast("Couldn't email " + u.email + ": " + error.message);
  DB.upsert("users", { ...u, invitedAt: new Date().toISOString() }); toast("Sign-in email sent to " + u.email); render();
}
async function deleteUser(id) {
  const u = DB.get("users", id); if (!u || !AUTH.canDelete()) return;
  if (u.id === AUTH.current.id) return toast("You can't delete yourself");
  if (u.role === "Admin" && DB.where("users", x => x.role === "Admin").length < 2) return toast("Keep at least one Admin");
  const props = DB.where("properties", p => p.assetManagerId === id || p.propertyManagerId === id || p.leasingRepId === id);
  if (!confirm(`Delete ${u.name}? They lose access to Mon Ami ERP right away.${props.length ? ` They're assigned to ${props.length} propert${props.length > 1 ? "ies" : "y"}, which will show as unassigned.` : ""} Their past activity stays. This can't be undone.`)) return;
  props.forEach(p => DB.upsert("properties", { ...p, ...(p.assetManagerId === id && { assetManagerId: null }), ...(p.propertyManagerId === id && { propertyManagerId: null }), ...(p.leasingRepId === id && { leasingRepId: null }) }));
  await DB.remove("users", id); setState({ modal: null, preview: null, full: null }); toast(u.name + " deleted");
}
PAGES.users = () => {
  if (!SIGNINS.map) loadSignIns();
  const rows = [...DB.all("users")].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const assigned = u => DB.where("properties", p => p.assetManagerId === u.id || p.propertyManagerId === u.id || p.leasingRepId === u.id).length;
  return `<div class="toolbar"><span class="hint">Mon Ami team members. Adding a user emails them a sign-in link, then they choose a password. Admins set None, View or Edit for each section.</span><div class="page-actions">${AUTH.isAdmin() ? `<button class="btn gold" onclick="editUser()">+ Add User</button>` : ""}</div></div>` +
    card(`Mon Ami Users (${rows.length})`, table([
      { h: "Name", r: u => `<b>${esc(u.name)}</b>` }, { h: "Email", r: u => esc(u.email || "") }, { h: "Phone", r: u => esc(u.phone || "") },
      { h: "Role", r: u => `<span class="badge ${u.role === "Admin" ? "b-gold" : "b-gray"}">${esc(u.role)}</span>` },
      { h: "Access", r: u => accessChips(u) },
      ...(AUTH.isAdmin() && SHARED ? [{ h: "Last signed in", r: u => signInCell(u) }] : []),
      { h: "Properties assigned", cls: "r", r: u => num(assigned(u)) },
      { h: "Leasing activity (30 days)", cls: "r", r: u => num(DB.where("leasingActivity", a => a.by === u.id && daysSince(a.createdAt) <= 30).length) },
    ], rows, "user"));
};
PREVIEW.user = id => {
  const u = DB.get("users", id); if (!u) return "";
  const props = DB.where("properties", p => p.assetManagerId === id || p.propertyManagerId === id || p.leasingRepId === id);
  return popup(esc(u.name), esc(u.role), `<div class="info-grid">${info("Email", esc(u.email))}${info("Phone", esc(u.phone))}${AUTH.isAdmin() && SHARED ? info("Last signed in", signInCell(u)) : ""}</div>
    <div class="section-title">Access</div>${accessChips(u, true)}
    <div class="section-title">Assigned properties (${props.length})</div>${props.slice(0, 12).map(p => `<div class="feed-item">${nameLink("property", p.id, p.name)} <span class="hint">${[p.assetManagerId === id && "Asset manager", p.propertyManagerId === id && "Property manager", p.leasingRepId === id && "Leasing rep"].filter(Boolean).join(", ")}</span></div>`).join("")}`,
    AUTH.isAdmin() ? `<button class="btn" onclick="inviteUser('${esc(id)}')">Resend sign-in email</button><button class="btn primary" onclick="editUser('${esc(id)}')">Edit</button>` : "");
};
FULL.user = id => { const u = DB.get("users", id); return fullScreen(esc(u.name), esc(u.role), `<div class="card"><div class="card-body">${PREVIEW.user(id).replace(/<div class="popup-header">[\s\S]*?<\/div><\/div>/, "")}</div></div>`); };
/* Section access shown as chips: "Leasing & Sales: Edit". Admins have full access. */
function accessChips(u, long) {
  if (u.role === "Admin") return `<span class="access-chip edit">Full access (Admin)</span>`;
  const a = u.access || {}, on = SECTIONS.filter(s => a[s.key] === "view" || a[s.key] === "edit");
  if (!on.length) return `<span class="hint">${long ? "No sections yet. Only the Dashboard is visible." : "Dashboard only"}</span>`;
  return `<div class="access-chips">${on.map(s => `<span class="access-chip ${a[s.key] === "edit" ? "edit" : ""}">${esc(s.label)}: ${a[s.key] === "edit" ? "Edit" : "View"}</span>`).join("")}</div>`;
}
function editUser(id) {
  if (!AUTH.isAdmin()) return toast("Only admins can change users");
  const u = id ? DB.get("users", id) : { role: "Viewer", access: {} };
  openForm(id ? "Edit User" : "Add User", [
    { k: "name", label: "Name", value: u.name }, { k: "email", label: id ? "Email (changing it sends a new sign-in email)" : "Email (we'll email a sign-in link)", type: "email", value: u.email },
    { k: "phone", label: "Phone", value: u.phone }, { k: "role", label: "Role", type: "select", options: ROLES, value: u.role },
    { k: "access", label: "Section access (Admins always have full access; Dashboard is open to everyone)", type: "access", value: u.access || {}, span: 2 },
  ], v => {
    if (!v.name) { toast("Name is required"); return false; }
    if (!v.email) { toast("Email is required so they can sign in"); return false; }
    if (DB.all("users").some(x => x.id !== u.id && norm(x.email) === norm(v.email))) { toast("Another user already has this email"); return false; }
    const access = {}; SECTIONS.forEach(s => { const l = (v.access || {})[s.key]; access[s.key] = ACCESS_LEVELS.includes(l) && !(l === "edit" && s.noEdit) ? l : "none"; });
    const emailChanged = !id || norm(u.email) !== norm(v.email);
    const saved = DB.upsert("users", { ...u, ...v, access, id: u.id }); toast("User saved");
    if (emailChanged && SHARED) inviteUser(saved.id, true);
  }, { footLeft: id && AUTH.canDelete() && id !== AUTH.current.id ? `<button class="btn danger" onclick="deleteUser('${esc(id)}')">Delete user</button>` : "" });
}

/* ======================= COLLECTIONS (placeholder) ======================= */
PAGES.collections = () => {
  const ar = DB.all("arAging"), tot = ar.reduce((s, a) => s + (+a.total || 0), 0), o30 = ar.reduce((s, a) => s + M.over30(a), 0);
  return card("Collections", `<div class="placeholder" style="padding:50px 20px"><h2>Coming soon</h2>
    <p>The Collections app is in use by the team as a separate tool. It will move here once it's finalized, with collections activity logged by Mon Ami users.</p>
    <p style="margin-top:14px">Until then, Yardi AR is available as an optional view on the Tenant, Property and Fund screens.</p>
    ${ar.length ? `<div class="grid-3" style="max-width:640px;margin:24px auto 0">${statCard("AR on file", money(tot), ar[0]?.asOf ? "As of " + fmtDate(ar[0].asOf) : "")}${statCard("Over 30 days", money(o30), "", "navTo('properties',{arOver30:1})", o30 > 0)}${statCard("Tenants with balances", num(ar.filter(a => a.total > 0).length))}</div>` : ""}</div>`);
};
