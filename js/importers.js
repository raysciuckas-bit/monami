/* =====================================================================
   Importers: CSV / Excel uploads into each database.
   Recognized Yardi and Mon Ami formats are detected automatically:
     - Fund Master List (Funds tab + one tab per fund: LLC | Property)
     - Yardi Trial Balance (property or ownership entity, one period)
     - Yardi AR aging (Charged To Code ... Total Owed), any number of tabs
   Everything else is matched by column headers (see FIELDS).
   ===================================================================== */

/* Column definitions per table: key, label, synonyms (lowercase), type */
const FIELDS = {
  funds: [
    ["name", "Fund Name", ["fund", "fund name", "fund / jv", "name"]],
    ["code", "Fund Code", ["code", "fund code"]],
    ["type", "Type (Fund/JV/SPV)", ["type", "fund type"]],
    ["notes", "Notes", ["notes"]],
  ],
  entities: [
    ["name", "Entity Name", ["entity", "llc", "entity name", "name", "ownership entity"]],
    ["code", "Yardi Entity Code", ["code", "entity code", "yardi entity code"]],
    ["fund", "Fund", ["fund", "fund / jv", "fund name"]],
    ["ownershipPct", "Ownership %", ["ownership", "ownership %", "pct", "%"], "pct"],
    ["parentEntity", "Parent Entity", ["parent", "parent entity", "holding entity"]],
  ],
  properties: [
    ["code", "Property Code", ["code", "property code", "yardi code"]],
    ["name", "Property Name", ["name", "property", "property name"]],
    ["status", "Status (Active/Sold)", ["status"]],
    ["address", "Address", ["address", "property address", "street"]],
    ["city", "City", ["city", "property city"]],
    ["state", "State", ["state", "property state"]],
    ["zip", "Zip", ["zip", "zipcode", "zip code", "property zipcode"]],
    ["type", "Type", ["type", "property type", "asset type"]],
    ["totalArea", "Total Area (SF)", ["total area", "area", "sf", "rentable area"], "num"],
    ["spaces", "Units", ["units", "# of units", "number of units", "spaces", "total spaces", "number of spaces"], "num"],
    ["market", "Market", ["market"]],
    ["assetManager", "Asset Manager", ["asset manager", "am"]],
    ["propertyManager", "Property Manager", ["property manager", "pm"]],
    ["entity", "Entity (Owner LLC)", ["entity", "owner", "owning entity", "llc", "ownership entity"]],
    ["purchasePrice", "Purchase Price", ["purchase price", "price", "acquisition price"], "num"],
    ["appraisedValue", "Appraised Value", ["appraised value", "appraisal", "market value", "fmv"], "num"],
    ["appraisalDate", "Appraisal Date", ["appraisal date", "valuation date"], "date"],
    ["listForLease", "Listed for Lease (Y/N)", ["for lease", "listed for lease", "lease listing"], "bool"],
    ["listForSale", "Listed for Sale (Y/N)", ["for sale", "listed for sale", "sale listing"], "bool"],
    ["leasingRep", "Leasing Rep", ["leasing rep", "rep"]],
    ["brokerName", "Broker", ["broker", "broker name"]],
    ["brokerPhone", "Broker Phone", ["broker phone"]],
    ["brokerEmail", "Broker Email", ["broker email"]],
    ["brokerStart", "Broker Start Date", ["broker start", "broker start date", "listing start"], "date"],
    ["brokerExpiration", "Broker Expiration", ["broker expiration", "broker end", "listing expiration"], "date"],
  ],
  units: [
    ["propertyCode", "Property Code", ["property code", "property", "code"]],
    ["unit", "Unit / Suite", ["unit", "suite", "unit number", "space", "spaces"]],
    ["area", "Unit Area (SF)", ["area", "unit area", "sf", "sqft"], "num"],
    ["type", "Type", ["type", "unit type"]],
    ["status", "Status (Leased/Vacant)", ["status", "occupancy", "unit status"]],
    ["monthlyRent", "Monthly Rent", ["monthly rent", "rent", "market rent"], "num"],
    ["notAvailable", "Not Available (Y/N)", ["not available", "unavailable"], "bool"],
  ],
  tenants: [
    ["code", "Tenant Code", ["code", "tenant code", "charged to code"]],
    ["name", "Business Name", ["business name", "tenant", "tenant name", "name", "dba name", "charged to"]],
    ["leaseStart", "Lease Start", ["lease start", "start", "lease from", "from"], "date"],
    ["leaseEnd", "Lease End", ["lease end", "end", "expiration", "lease to", "to", "lease expiration"], "date"],
    ["propertyCode", "Property Code", ["property code", "property"]],
    ["suite", "Suite", ["suite", "unit", "spaces", "space"]],
    ["address", "Property Address", ["address", "property address"]],
    ["city", "City", ["city"]],
    ["state", "State", ["state"]],
    ["zip", "Zip", ["zip", "zipcode"]],
    ["monthlyRent", "Monthly Rent", ["monthly rent", "rent"], "num"],
  ],
  users: [
    ["name", "Name", ["name", "full name"]],
    ["email", "Email", ["email", "e-mail"]],
    ["role", "Role", ["role", "title"]],
    ["phone", "Phone", ["phone"]],
  ],
  arAging: [
    ["tenantCode", "Tenant Code", ["charged to code", "tenant code", "code"]],
    ["tenantName", "Tenant", ["charged to", "tenant", "name", "dba name"]],
    ["propertyCode", "Property Code", ["property code"]],
    ["unit", "Spaces", ["spaces", "unit", "suite"]],
    ["collector", "Collector", ["collector"]],
    ["risk", "Risk", ["risk"]],
    ["collectionStatus", "Collection Status", ["collection status"]],
    ["d0_30", "0 - 30", ["0 - 30", "0-30", "current"], "num"],
    ["d31_60", "31 - 60", ["31 - 60", "31-60"], "num"],
    ["d61_90", "61 - 90", ["61 - 90", "61-90"], "num"],
    ["d91_120", "91 - 120", ["91 - 120", "91-120"], "num"],
    ["d121_150", "121 - 150", ["121 - 150", "121-150"], "num"],
    ["d150plus", "> 150", ["> 150", "over 150", "150+", "over 90", "> 90", "90+"], "num"],
    ["prepay", "Prepayments", ["prepayments", "prepaid"], "num"],
    ["total", "Total Owed", ["total owed", "total", "balance"], "num"],
    ["lastPaymentDate", "Last Payment Date", ["last payment date"], "date"],
    ["lastPaymentAmount", "Last Payment Amount", ["last payment amount"], "num"],
  ],
  propertyFinancials: [
    ["propertyCode", "Property Code", ["property code", "property"]],
    ["period", "Period (YYYY-MM)", ["period", "month"]],
    ["account", "Account", ["account", "gl", "account code"]],
    ["accountName", "Account Name", ["account name", "description", "name"]],
    ["beginning", "Balance Forward", ["balance forward", "beginning", "beginning balance"], "num"],
    ["debit", "Debit", ["debit"], "num"],
    ["credit", "Credit", ["credit"], "num"],
    ["ending", "Ending Balance", ["ending balance", "ending", "balance"], "num"],
  ],
};
FIELDS.entityFinancials = FIELDS.propertyFinancials.map(f => f[0] === "propertyCode" ? ["entityName", "Entity", ["entity", "ownership entity", "llc"]] : f);

const UPLOADABLE = ["funds", "entities", "properties", "units", "tenants", "users", "arAging", "propertyFinancials", "entityFinancials"];

/* ---------- File reading ---------- */
async function readWorkbook(file) {
  return workbookFrom(file.name, /\.(csv|txt)$/i.test(file.name) ? await file.text() : await file.arrayBuffer());
}
/* data: text for CSV, ArrayBuffer for Excel. */
function workbookFrom(name, data) {
  if (typeof XLSX === "undefined") throw new Error("The spreadsheet reader didn't load. Check your internet connection and reload the page.");
  // CSV is read as plain text so account numbers like "2510-10" aren't mistaken for dates.
  if (/\.(csv|txt)$/i.test(name)) return sheetsOf(XLSX.read(data, { type: "string", raw: true }));
  // Month-end workbooks are large: when there is a Trial Balance tab, read only that tab (about 10x faster).
  const names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames;
  const tb = names.find(n => n.trim().toLowerCase() === "trial balance");
  const wb = XLSX.read(data, tb ? { type: "array", cellDates: true, sheets: tb } : { type: "array", cellDates: true });
  return names.map(n => ({ name: n, rows: wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }) : [] }));
}
function sheetsOf(wb) {
  return wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }) }));
}
/* Several files at once, or .zip files (folders inside are fine): returns [{name, sheets}] for
   every spreadsheet found. Files that can't be read come back with an error instead. */
const SHEET_FILE = /\.(xlsx|xlsm|xls|csv)$/i;
async function readManyWorkbooks(files) {
  const out = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) {
      if (typeof JSZip === "undefined") throw new Error("The zip reader didn't load. Check your internet connection and reload the page.");
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const entries = Object.values(zip.files).filter(e => !e.dir && SHEET_FILE.test(e.name) && !/(^|\/)(__MACOSX|\.|~\$)/.test(e.name));
      for (const [i, e] of entries.entries()) {
        const name = e.name.split("/").pop();
        if (entries.length > 5 && i % 10 === 0) toast(`Reading file ${i + 1} of ${entries.length}…`);
        try { out.push({ name, sheets: workbookFrom(name, await e.async(/\.csv$/i.test(name) ? "string" : "arraybuffer")) }); }
        catch (err) { out.push({ name, error: err.message }); }
      }
    } else if (SHEET_FILE.test(f.name)) {
      try { out.push({ name: f.name, sheets: await readWorkbook(f) }); } catch (err) { out.push({ name: f.name, error: err.message }); }
    } else out.push({ name: f.name, error: "Not a spreadsheet" });
  }
  return out;
}
/* Which property or entity a trial balance belongs to. */
function trialBalanceOwner(t) {
  const prop = findProperty(t.pcode) || findProperty(t.propertyName);
  const target = prop || t.pcode ? "property" : "entity";
  return { target, ownerId: target === "property" ? prop?.id || null : findEntity(t.entityName)?.id || null };
}

/* ---------- Value cleaning ---------- */
const clean = {
  num(v) { if (v === "" || v == null) return null; if (typeof v === "number") return v; const s = String(v).replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1"); const n = parseFloat(s); return isNaN(n) ? null : n; },
  pct(v) { const n = clean.num(String(v).replace("%", "")); return n == null ? null : (n > 1 ? n / 100 : n); },
  date(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (typeof v === "number") { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
    const d = new Date(v); return isNaN(d) ? null : d.toISOString().slice(0, 10);
  },
  bool(v) { return /^(y|yes|true|1|x)$/i.test(String(v).trim()); },
  str(v) { return v == null ? "" : (v instanceof Date ? clean.date(v) : String(v).trim()); },
};
const codeIn = s => (String(s).match(/\b(p\d{6,8})\b/i) || [])[1]?.toLowerCase() || null;
const stripCode = s => String(s).replace(/\(\s*p\d{6,8}\s*\)/i, "").replace(/\s+/g, " ").trim().replace(/,$/, "");

/* ---------- Detection ---------- */
function detectFormat(sheets) {
  const names = sheets.map(s => s.name.toLowerCase());
  const firstCells = sheets.flatMap(s => s.rows.slice(0, 8).flat().map(c => String(c).toLowerCase()));
  if (names.includes("funds") && sheets.find(s => s.name.toLowerCase() === "funds").rows.some(r => /fund/i.test(String(r[0])))) return "fundMaster";
  if (names.includes("trial balance") || firstCells.some(c => c.includes("trial balance"))) return "trialBalance";
  // Yardi financial package (Balance Sheet + Income Statement tabs) is saved the same way as a trial balance.
  if (names.includes("balance sheet") && names.includes("income statement")) return "trialBalance";
  // One statement on its own (balance sheet, income statement or 12-month), recognized by its columns.
  if (parseStatementSheets(sheets)) return "trialBalance";
  if (sheets.some(s => s.rows.slice(0, 5).some(r => r.some(c => /charged to code/i.test(c)) && r.some(c => /total owed/i.test(c))))) return "yardiAging";
  if (sheets.some(s => s.rows.slice(0, 5).some(r => r.some(c => /^property$/i.test(String(c).trim())) && r.some(c => /^total area$/i.test(String(c).trim())) && r.some(c => /^available spaces$/i.test(String(c).trim()))))) return "yardiPropertyList";
  return "generic";
}

/* ---------- Generic header mapping ---------- */
function findHeaderRow(rows, table) {
  const syn = FIELDS[table].flatMap(f => f[2]);
  let best = 0, bestScore = -1;
  rows.slice(0, 15).forEach((r, i) => { const score = r.filter(c => syn.includes(norm(c))).length; if (score > bestScore) { best = i; bestScore = score; } });
  return best;
}
function autoMap(headers, table) {
  const map = {};
  FIELDS[table].forEach(([key, , syns]) => {
    let i = headers.findIndex(h => norm(h) === key.toLowerCase() || syns.includes(norm(h)));
    if (i < 0) i = headers.findIndex(h => syns.some(s => s.length > 3 && norm(h).includes(s)));
    if (i >= 0 && !Object.values(map).includes(i)) map[key] = i;
  });
  return map;
}
function rowsToRecords(rows, headerIdx, map, table) {
  const types = Object.fromEntries(FIELDS[table].map(f => [f[0], f[3] || "str"]));
  return rows.slice(headerIdx + 1).filter(r => r.some(c => c !== "" && c != null)).map(r => {
    const o = {}; for (const k in map) o[k] = clean[types[k]](r[map[k]]); return o;
  });
}

/* ---------- Resolve imported records into the data model ---------- */
const findFund = name => name && DB.all("funds").find(f => norm(f.name) === norm(name) || norm(f.code) === norm(name));
const findEntity = name => name && DB.all("entities").find(e => norm(e.name) === norm(name) || (e.code && norm(e.code) === norm(name)));
const findProperty = code => code && (DB.get("properties", String(code).toLowerCase()) || DB.all("properties").find(p => norm(p.code) === norm(code) || norm(p.name) === norm(code)));
const findUser = name => name && DB.all("users").find(u => norm(u.name) === norm(name) || norm(u.email) === norm(name));
function ensureUser(name, role) { if (!name) return null; let u = findUser(name); if (!u) u = DB.upsert("users", { name, role: role || "Viewer" }); return u.id; }

const RESOLVE = {
  funds: r => r.name ? { id: findFund(r.name)?.id, name: r.name, code: r.code, type: r.type || "Fund", notes: r.notes } : null,
  entities(r) {
    if (!r.name) return null;
    const ex = findEntity(r.name); const f = findFund(r.fund);
    const funds = [...(ex?.funds || [])];
    if (f && !funds.some(l => l.fundId === f.id)) funds.push({ fundId: f.id, pct: r.ownershipPct });
    const parent = findEntity(r.parentEntity);
    return { id: ex?.id, name: r.name, code: r.code || ex?.code, funds, parentEntityId: parent?.id || ex?.parentEntityId || null };
  },
  properties(r) {
    if (!r.code && !r.name) return null;
    const ex = findProperty(r.code) || findProperty(r.name);
    const o = { ...r, id: ex?.id || (r.code ? r.code.toLowerCase() : undefined), status: r.status || ex?.status || "Active" };
    // A new property only links to an entity that already exists; an existing one may add its LLC.
    if (r.entity) { const e = findEntity(r.entity) || (ex ? DB.upsert("entities", { name: r.entity, funds: [] }) : null); if (e) o.entityId = e.id; }
    o.assetManagerId = r.assetManager ? ensureUser(r.assetManager, "Asset Manager") : ex?.assetManagerId;
    o.propertyManagerId = r.propertyManager ? ensureUser(r.propertyManager, "Property Manager") : ex?.propertyManagerId;
    o.leasingRepId = r.leasingRep ? ensureUser(r.leasingRep, "Leasing Rep") : ex?.leasingRepId;
    ["entity", "assetManager", "propertyManager", "leasingRep"].forEach(k => delete o[k]);
    Object.keys(o).forEach(k => { if (o[k] == null || o[k] === "") delete o[k]; });
    return o;
  },
  units(r) {
    const p = findProperty(r.propertyCode); if (!p || !r.unit) return null;
    const ex = DB.all("units").find(u => u.propertyId === p.id && norm(u.unit) === norm(r.unit));
    let status = r.status || "Vacant"; status = /lease|occup/i.test(status) ? "Leased" : "Vacant";
    return { id: ex?.id, propertyId: p.id, unit: r.unit, area: r.area, type: r.type, status, monthlyRent: r.monthlyRent, notAvailable: !!r.notAvailable };
  },
  tenants(r) {
    if (!r.name) return null; const p = findProperty(r.propertyCode) || findProperty(r.address);
    const ex = DB.all("tenants").find(t => (r.code && t.code === r.code));
    const o = { id: ex?.id, code: r.code, name: r.name, leaseStart: r.leaseStart, leaseEnd: r.leaseEnd, propertyId: p?.id || null, suite: r.suite, monthlyRent: r.monthlyRent,
      address: r.address || p?.address || p?.name, city: r.city || p?.city, state: r.state || p?.state, zip: r.zip || p?.zip };
    return o;
  },
  users: r => r.name ? { id: findUser(r.email || r.name)?.id, name: r.name, email: r.email, role: ROLES.find(x => norm(x) === norm(r.role)) || "Viewer", phone: r.phone } : null,
  arAging(r) {
    if (!r.tenantCode && !r.tenantName) return null; const p = findProperty(r.propertyCode);
    const d90plus = (r.d91_120 || 0) + (r.d121_150 || 0) + (r.d150plus || 0);
    return { ...r, propertyId: p?.id || (r.propertyCode || "").toLowerCase() || null, d90plus };
  },
  propertyFinancials(r) { const p = findProperty(r.propertyCode); if (!p || !r.account) return null; return { ownerId: p.id, period: r.period, account: String(r.account), accountName: r.accountName, beginning: r.beginning, debit: r.debit, credit: r.credit, ending: r.ending }; },
  entityFinancials(r) { const e = findEntity(r.entityName); if (!e || !r.account) return null; return { ownerId: e.id, period: r.period, account: String(r.account), accountName: r.accountName, beginning: r.beginning, debit: r.debit, credit: r.credit, ending: r.ending }; },
};

/* ---------- Special formats ---------- */
function parseFundMaster(sheets) {
  const fundSheet = sheets.find(s => s.name.toLowerCase() === "funds");
  const fundNames = fundSheet.rows.slice(1).map(r => clean.str(r[0])).filter(Boolean);
  const out = { funds: [], entities: [], properties: [], notes: [] };
  const sheetFor = fname => sheets.find(s => norm(s.name) === norm(fname)) || sheets.find(s => norm(fname).startsWith(norm(s.name)) || norm(s.name).startsWith(norm(fname)));
  fundNames.forEach(fname => {
    out.funds.push({ name: fname, type: /\bjv\b/i.test(fname) ? "JV" : /spv/i.test(fname) ? "SPV" : "Fund" });
    const sh = sheetFor(fname); if (!sh) { out.notes.push(`No tab found for fund "${fname}"`); return; }
    sh.rows.slice(1).forEach(r => {
      let llc = clean.str(r[0]); const prop = clean.str(r[1]);
      if (!llc && !prop) return;
      if (!llc) { llc = `${fname} (LLC not specified)`; out.notes.push(`"${prop}" in ${fname} has no LLC. It was placed under "${llc}".`); }
      out.entities.push({ name: llc, fund: fname });
      if (prop && !/^sold$/i.test(prop)) out.properties.push({ code: codeIn(prop), name: stripCode(prop), entity: llc, fund: fname });
    });
  });
  return out;
}
async function commitFundMaster(parsed) {
  parsed.funds.forEach(f => { if (!findFund(f.name)) DB.upsert("funds", f); });
  const multi = {};
  parsed.entities.forEach(e => {
    const f = findFund(e.fund); let ex = findEntity(e.name);
    if (!ex) ex = DB.upsert("entities", { name: e.name, funds: [] });
    if (f && !ex.funds.some(l => l.fundId === f.id)) ex.funds.push({ fundId: f.id, pct: null });
    if (ex.funds.length > 1) multi[ex.name] = ex.funds.map(l => DB.get("funds", l.fundId)?.name);
  });
  let added = 0, updated = 0; const incomplete = [];
  parsed.properties.forEach(p => {
    const e = findEntity(p.entity);
    const ex = (p.code && findProperty(p.code)) || DB.all("properties").find(x => norm(x.name) === norm(p.name));
    if (ex) {
      if (ex.entityId && ex.entityId !== e.id && !multi[e.name]) parsed.notes.push(`"${p.name}" is listed under both ${DB.get("entities", ex.entityId)?.name} and ${e.name}. It stays with ${DB.get("entities", ex.entityId)?.name}; change it on the property if needed.`);
      ex.entityId = ex.entityId || e.id; if (p.code && !ex.code) ex.code = p.code; updated++;
    }
    else {
      // The Fund Master List has no type, units, area or price, so a property that isn't in the app yet is listed, not added.
      const miss = propertyMissing({ code: p.code || "", address: p.name, entityId: e.id });
      if (miss.length) { incomplete.push(`${p.name}${p.code ? " (" + p.code + ")" : ""}`); return; }
      DB.upsert("properties", { id: p.code || undefined, code: p.code || "", name: p.name, address: p.name, status: "Active", entityId: e.id }); added++;
    }
  });
  await DB.replaceAll("entities", DB.all("entities")); await DB.replaceAll("properties", DB.all("properties"));
  const msgs = [`${parsed.funds.length} funds, ${new Set(parsed.entities.map(e => e.name)).size} entities, ${added} properties added, ${updated} matched to existing.`];
  Object.entries(multi).forEach(([n, fs]) => msgs.push(`"${n}" appears under ${fs.join(" and ")}. It shows in both funds. Ownership % can be added later on the Entities page.`));
  if (incomplete.length) msgs.push(`Not in the app yet, so not added (a new property needs its code, type, units, area and purchase price): ${incomplete.join(", ")}.`);
  return msgs.concat(parsed.notes);
}

const MONTHS = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
function parseTrialBalance(sheets) {
  const has = n => sheets.find(s => s.name.trim().toLowerCase() === n);
  const st = has("trial balance") ? null : parseStatementSheets(sheets);
  if (!has("trial balance") && has("balance sheet") && has("income statement")) return { ...parseYardiStatements(has("balance sheet"), has("income statement")), statements: st };
  if (st) return { title: st.title, period: st.period, pcode: codeIn(st.title), entityName: null, propertyName: stripCode(st.title), lines: [], kind: "statements", statements: st };
  const sh = has("trial balance") || sheets[0];
  const head = sh.rows.slice(0, 10).map(r => r.map(clean.str).join(" "));
  const title = head[0];
  const pm = head.join(" ").match(/period\s*=\s*([a-z]{3})[a-z]*\s+(\d{4})/i);
  const period = pm ? `${pm[2]}-${MONTHS[pm[1].toLowerCase()]}` : null;
  const ent = (head.join(" ").match(/ownership entity\s*=\s*([^\n]+?)(?:\s{2,}|$)/i) || [])[1];
  const pcode = codeIn(title);
  const lines = [];
  sh.rows.forEach(r => {
    const a = clean.str(r[0]); if (!/^\d{4}-\d{2}$/.test(a)) return;
    lines.push({ account: a, accountName: clean.str(r[1]), beginning: clean.num(r[2]) || 0, debit: clean.num(r[3]) || 0, credit: clean.num(r[4]) || 0, ending: clean.num(r[5]) || 0 });
  });
  return { title, period, pcode, entityName: ent?.replace(/[;,\s]+$/, "").trim(), propertyName: stripCode(title), lines };
}

function parseYardiAging(sheets) {
  const recs = [];
  sheets.forEach(s => {
    const hi = s.rows.findIndex(r => r.some(c => /charged to code/i.test(c)));
    if (hi < 0) return;
    const headers = s.rows[hi].map(clean.str);
    const map = autoMap(headers, "arAging");
    rowsToRecords(s.rows, hi, map, "arAging").forEach(r => { if (r.tenantCode || r.tenantName) recs.push({ ...r, collectorTab: s.name, pastTenant: /past/i.test(s.name) }); });
  });
  return recs;
}

/* ---------- Yardi commercial property list ----------
   One row per Yardi property. Some cells hold several values on separate lines:
   Property = "name / p0000244 / address", Total Area = "20,104 area / 2 Spaces".
   Vacant area, occupancy, risk, pipeline and activity columns are ignored: occupancy
   comes from units and tenants. Rows that are an LLC's own books (name ends in LLC,
   no area) are entities, not properties: their Yardi codes are saved on the entity. */
function parseYardiPropertyList(sheets) {
  const out = { properties: [], entities: [], notes: [] };
  sheets.forEach(s => {
    const hi = s.rows.findIndex(r => r.some(c => /^total area$/i.test(String(c).trim())));
    if (hi < 0) return;
    const h = s.rows[hi].map(c => norm(c)), col = name => h.indexOf(name);
    const iP = col("property"), iC = col("city"), iS = col("state"), iZ = col("zip code"), iM = col("market"), iA = col("total area");
    const val = (r, i) => { const v = i < 0 ? "" : clean.str(r[i]); return v === "-" ? "" : v; };
    s.rows.slice(hi + 1).forEach(r => {
      const parts = clean.str(r[iP]).split(/\r?\n/).map(x => x.trim().replace(/[,;]+$/, "").trim()).filter(Boolean);
      if (!parts.length) return;
      const ci = parts.findIndex(x => /^p\d{6,8}$/i.test(x));
      const code = ci >= 0 ? parts[ci].toLowerCase() : codeIn(parts.join(" "));
      const name = parts[0], address = (ci >= 0 ? parts[ci + 1] : parts[1]) || name;
      const area = clean.str(r[iA]);
      const totalArea = clean.num((area.match(/([\d,.]+)\s*area/i) || [])[1]) || 0;
      const spaces = clean.num((area.match(/([\d,.]+)\s*spaces?/i) || [])[1]) || 0;
      if (!code) { out.notes.push(`"${name}" has no Yardi property code and was skipped.`); return; }
      if (/\bLLC\b/i.test(name) && !totalArea && !spaces) { out.entities.push({ name, code }); return; }
      let zip = val(r, iZ); if (/^\d{4}$/.test(zip)) zip = "0" + zip;
      if (zip && !/^\d{5}(-\d{4})?$/.test(zip)) out.notes.push(`${name} (${code}): zip code "${zip}" looks wrong. It was saved as is; fix it on the property.`);
      out.properties.push({ code, name, address, city: val(r, iC), state: val(r, iS), zip, market: val(r, iM), totalArea, spaces });
    });
  });
  return out;
}
/* Address key for matching names written differently in different lists:
   "1203 North Hobart St" = "1203 North Hobart", "1301 S Wabash Ave - Commercial" = "1301 S Wabash ave". */
const ADDR_ABBR = { avenue: "ave", street: "st", road: "rd", drive: "dr", boulevard: "blvd", highway: "hwy", parkway: "pkwy", west: "w", east: "e", north: "n", south: "s" };
const addrKey = s => (String(s || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/-\s*commercial.*$/, " ").match(/[a-z0-9]+/g) || []).map(w => ADDR_ABBR[w] || w).join(" ");
const residentialOnly = p => /residential/i.test(p.name) && !/commercial/i.test(p.name);
/* Finds the property a Yardi row belongs to among properties that have no Yardi code yet
   (e.g. from the Fund Master List). Tries, in order: same address key, one key starting
   with the other, then a shared street number plus street name. A step is used only
   when it finds exactly one property, so a guess never lands on the wrong building.  */
function matchUncodedProperty(p, taken) {
  const pool = DB.all("properties").filter(x => !x.code && !taken.has(x.id) && !residentialOnly(x));
  const mine = [addrKey(p.name), addrKey(p.address)].filter(Boolean);
  const keys = x => [addrKey(x.name), addrKey(x.address)].filter(Boolean);
  const words = k => k.split(" ");
  const tests = [
    x => keys(x).some(k => mine.includes(k)),
    x => keys(x).some(k => mine.some(m => (m.startsWith(k + " ") || k.startsWith(m + " ")) && /^\d/.test(k))),
    x => keys(x).some(k => mine.some(m => { const a = words(m), b = words(k); return a.some(w => /^\d+$/.test(w) && b.includes(w)) && a.some(w => /^[a-z]{4,}$/.test(w) && !Object.values(ADDR_ABBR).includes(w) && b.includes(w)); })),
  ];
  for (const t of tests) { const hit = pool.filter(t); if (hit.length === 1) return hit[0]; if (hit.length > 1) return null; }
  return null;
}
/* Updates properties by Yardi code (or a matching address) and adds missing ones; other fields are kept. */
function commitYardiPropertyList(parsed) {
  let added = 0, updated = 0, codes = 0;
  const unmatched = [], taken = new Set(), newOnes = [], incomplete = [];
  parsed.properties.forEach(p => {
    const ex = findProperty(p.code) || matchUncodedProperty(p, taken);
    if (ex) taken.add(ex.id); else newOnes.push(`${p.name} (${p.code})`);
    const o = { ...p }; Object.keys(o).forEach(k => { if (o[k] === "" || o[k] == null) delete o[k]; });
    if (ex) { DB.upsert("properties", { ...o, id: ex.id }); updated++; }
    else { const miss = propertyMissing({ ...o, id: p.code }); if (miss.length) { incomplete.push(`${p.name} (${p.code}): ${miss.join(", ")}`); return; }
      DB.upsert("properties", { ...o, id: p.code, status: "Active" }); added++; }
  });
  parsed.entities.forEach(e => {
    const ex = findEntity(e.name);
    if (!ex) { unmatched.push(`${e.name} (${e.code})`); return; }
    if (!ex.code) { DB.upsert("entities", { ...ex, code: e.code }); codes++; }
  });
  const msgs = [`${updated} properties updated and ${added} added. Vacant area and occupancy were not changed: they will come from units and tenants.`];
  if (incomplete.length) msgs.push(`New properties not added because required fields are missing: ${incomplete.join("; ")}.`);
  if (parsed.entities.length) msgs.push(`${parsed.entities.length} rows were LLC books rather than properties. ${codes} matching entities got their Yardi code.`);
  if (unmatched.length) msgs.push(`These LLCs aren't in Entities yet, so they were left out: ${unmatched.join(", ")}.`);
  return msgs.concat(parsed.notes);
}

/* ---------- Yardi financial package: Balance Sheet + Income Statement tabs ----------
   Turned into the same rows as a trial balance so every financial screen works the same:
   balance sheet balances as "ending"; income and expense year-to-date as "ending" and the
   month as debit/credit. Yardi statements show income, liabilities and capital as positive
   numbers; trial balance rows keep them as credits (negative). Header and TOTAL lines are
   skipped, and so is Current Earnings (it is this year's net income, already in the rows). */
function parseYardiStatements(bsSheet, isSheet) {
  const head = rows => rows.slice(0, 6).map(r => r.map(clean.str).join(" "));
  const h = head(isSheet.rows).concat(head(bsSheet.rows)), title = h[0].trim();
  const pm = h.join(" ").match(/period\s*=\s*([a-z]{3})[a-z]*\s+(\d{4})/i);
  const period = pm ? `${pm[2]}-${MONTHS[pm[1].toLowerCase()]}` : null;
  const basis = (h.join(" ").match(/book\s*=\s*(\w+)/i) || [])[1] || null;
  const credit = a => /^[234]/.test(a);
  const isDetail = r => /^\d{4}-\d{2}$/.test(clean.str(r[0])) && !/^\s*(total\b|net income)/i.test(clean.str(r[1]));
  const lines = [];
  bsSheet.rows.forEach(r => {
    const a = clean.str(r[0]), v = clean.num(r[2]);
    if (!isDetail(r) || v == null || /current earnings/i.test(r[1])) return;
    lines.push({ account: a, accountName: clean.str(r[1]), beginning: null, debit: 0, credit: 0, ending: credit(a) ? -v : v });
  });
  const iHead = isSheet.rows.findIndex(r => r.some(c => /period to date/i.test(c)));
  const cPtd = iHead >= 0 ? isSheet.rows[iHead].findIndex(c => /period to date/i.test(c)) : 2;
  const cYtd = iHead >= 0 ? isSheet.rows[iHead].findIndex(c => /year to date/i.test(c)) : 4;
  isSheet.rows.forEach(r => {
    const a = clean.str(r[0]), ptd = clean.num(r[cPtd]), ytd = clean.num(r[cYtd]);
    if (!isDetail(r) || (ptd == null && ytd == null)) return;
    const cr = credit(a), month = ptd || 0, ending = cr ? -(ytd || 0) : (ytd || 0);
    lines.push({ account: a, accountName: clean.str(r[1]), debit: cr ? 0 : month, credit: cr ? month : 0, ending, beginning: ending - (cr ? -month : month) });
  });
  return { title, period, pcode: codeIn(title), entityName: null, propertyName: stripCode(title), lines, basis, kind: "statements" };
}

