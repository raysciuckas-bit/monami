/* =====================================================================
   Mon Ami ERP — data layer
   Every database lives here. Storage backend is swappable: browser
   IndexedDB today, a shared database (Supabase) once hosting is set up.
   Pages only use DB.* and REL.* and never touch storage directly.
   ===================================================================== */

const TABLES = {
  funds:              "Funds",
  entities:           "Entities",
  properties:         "Properties",
  units:              "Units",
  tenants:            "Tenants",
  users:              "Mon Ami Users",
  listings:           "Leasing & Sales Listings",
  leasingActivity:    "Leasing & Sales Activity",
  collectionsActivity:"Collections Activity",
  propertyFinancials: "Property Financials",
  entityFinancials:   "Entity Financials",
  arAging:            "Collections AR",
  files:              "Uploaded Files",
  knowledgeMenus:     "Knowledge Center Menus",
  knowledge:          "Knowledge Center",
};

/* ---------- Browser-only storage (used until Supabase is configured) ---------- */
const LocalBackend = {
  name: "local", _db: null,
  open() {
    return new Promise((res, rej) => {
      const req = indexedDB.open("monami-erp", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("tables");
      req.onsuccess = () => { this._db = req.result; res(); };
      req.onerror = () => rej(req.error);
    });
  },
  async loadAll() {
    const out = {};
    await Promise.all(Object.keys(TABLES).map(t => new Promise(res => {
      const r = this._db.transaction("tables").objectStore("tables").get(t);
      r.onsuccess = () => { out[t] = r.result || []; res(); };
      r.onerror = () => { out[t] = []; res(); };
    })));
    return out;
  },
  _save(t) {
    return new Promise(res => { const tx = this._db.transaction("tables", "readwrite"); tx.objectStore("tables").put(DB.data[t], t); tx.oncomplete = res; tx.onerror = res; });
  },
  put(t) { return this._save(t); }, del(t) { return this._save(t); }, replace(t) { return this._save(t); }, putMany(t) { return this._save(t); }, replaceWhere(t) { return this._save(t); },
};

/* ---------- Shared Supabase storage: one "records" table, see supabase/schema.sql ---------- */
const SupabaseBackend = {
  name: "supabase", client: null, session: null,
  async open() {
    const c = window.MONAMI_CONFIG;
    this.client = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey);
    // A "reset password" email link lands here with type=recovery: ask for a new password after it signs in.
    if (/type=recovery/.test(location.hash)) sessionStorage.setItem("monami-recovery", "1");
    this.session = (await this.client.auth.getSession()).data.session;
    this.client.auth.onAuthStateChange((ev, session) => {
      if (ev === "PASSWORD_RECOVERY") sessionStorage.setItem("monami-recovery", "1");
      const had = !!this.session; this.session = session; if (!!session !== had) location.reload();
    });
  },
  async loadAll() {
    const out = Object.fromEntries(Object.keys(TABLES).map(t => [t, []]));
    if (!this.session) return out;
    // Paging needs a stable order, or rows can be skipped or repeated between pages.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.client.from("records").select("table_name,id,data").order("table_name").order("id").range(from, from + 999);
      if (error) throw error;
      data.forEach(r => { if (out[r.table_name]) out[r.table_name].push(r.data); });
      if (data.length < 1000) break;
    }
    this.subscribe();
    return out;
  },
  _row: (t, r) => ({ table_name: t, id: r.id, data: r, updated_at: new Date().toISOString() }),
  _err(e) { console.error(e); toast("Couldn't save to the shared database: " + (e.message || e)); },
  _check(res) { if (res.error) throw new Error(res.error.message || String(res.error)); return res; },
  /* Saves rows 500 at a time and waits for each batch, so large uploads don't flood the
     database. Rows with the same id are sent once (the last wins): Postgres rejects an
     upsert batch that touches one row twice. Errors are thrown to the caller.         */
  async putMany(t, rows, progress) {
    const uniq = [...new Map(rows.map(r => [r.id, r])).values()];
    for (let i = 0; i < uniq.length; i += 500) {
      this._check(await this.client.from("records").upsert(uniq.slice(i, i + 500).map(r => this._row(t, r))));
      progress && progress(Math.min(i + 500, uniq.length), uniq.length);
    }
  },
  /* Ids on file for a table, optionally only rows whose data matches {field: value}. */
  async _ids(t, match) {
    const ids = [];
    for (let from = 0; ; from += 1000) {
      let q = this.client.from("records").select("id").eq("table_name", t);
      for (const k in match || {}) q = q.eq(`data->>${k}`, match[k]);
      const { data } = this._check(await q.order("id").range(from, from + 999));
      data.forEach(r => ids.push(r.id)); if (data.length < 1000) break;
    }
    return ids;
  },
  async _delIds(t, ids) {
    for (let i = 0; i < ids.length; i += 150) this._check(await this.client.from("records").delete().eq("table_name", t).in("id", ids.slice(i, i + 150)));
  },
  /* Makes the table hold exactly these rows. New rows are saved first and leftovers are
     removed after, so a failure part way never leaves the table empty.              */
  async replace(t, rows, progress) {
    if (!rows.length) { this._check(await this.client.from("records").delete().eq("table_name", t)); return; }
    await this.putMany(t, rows, progress);
    const keep = new Set(rows.map(r => r.id));
    await this._delIds(t, (await this._ids(t)).filter(id => !keep.has(id)));
  },
  /* Same, for only the rows whose data matches {field: value}, e.g. one property's month. */
  async replaceWhere(t, match, rows, progress) {
    await this.putMany(t, rows, progress);
    const keep = new Set(rows.map(r => r.id));
    await this._delIds(t, (await this._ids(t, match)).filter(id => !keep.has(id)));
  },
  put(t, row) { return this.client.from("records").upsert(this._row(t, row)).then(({ error }) => error && this._err(error)); },
  del(t, id) { return this.client.from("records").delete().eq("table_name", t).eq("id", id).then(({ error }) => error && this._err(error)); },
  async uploadFile(file, folder) {
    const path = `${folder}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error } = await this.client.storage.from("collateral").upload(path, file);
    if (error) throw error;
    return path;
  },
  async fileUrl(path) { const { data } = await this.client.storage.from("collateral").createSignedUrl(path, 3600); return data?.signedUrl; },
  subscribe() {
    this.client.channel("records").on("postgres_changes", { event: "*", schema: "public", table: "records" }, p => {
      const t = (p.new && p.new.table_name) || (p.old && p.old.table_name); if (!DB.data[t]) return;
      // A large upload sends thousands of events: update the index now, rebuild lists once.
      if (p.eventType === "DELETE") DB._idx[t].delete(p.old.id);
      else { const ex = DB._idx[t].get(p.new.id); if (ex) { for (const k in ex) if (!(k in p.new.data)) delete ex[k]; Object.assign(ex, p.new.data); } else DB._idx[t].set(p.new.id, p.new.data); }
      liveDirty.add(t); scheduleLiveRender();
    }).subscribe();
  },
};
let liveTimer; const liveDirty = new Set();
function scheduleLiveRender() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    liveDirty.forEach(t => { DB.data[t] = [...DB._idx[t].values()]; }); liveDirty.clear(); const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName); if (!state.modal && !typing && typeof render === "function") render(); else scheduleLiveRender(); }, 800);
}
const SHARED = !!(window.MONAMI_CONFIG && window.MONAMI_CONFIG.supabaseUrl && window.MONAMI_CONFIG.supabaseAnonKey && window.supabase);

/* Property types are a fixed list. Anything else (Yardi or a file) is mapped onto it; the original text is kept in typeSource. */
const PROP_TYPES = ["Commercial", "Residential", "CHA", "Association", "Land", "Mixed"];
function normPropType(v) {
  const t = String(v || "").trim().toLowerCase(); if (!t) return "";
  const hit = PROP_TYPES.find(x => x.toLowerCase() === t); if (hit) return hit;
  // Portfolio Playbook "Grouping" codes
  const grp = { co: "Commercial", re: "Residential", "co/re": "Mixed", "re/co": "Mixed", associations: "Association" }[t]; if (grp) return grp;
  if (/mixed/.test(t)) return "Mixed";
  if (/\bland\b|\blots?\b|acre|vacant land|parcel/.test(t)) return "Land";
  if (/resid|multi.?family|apartment|single.?family|\bsfr\b|duplex|triplex|fourplex|condo|town ?home|\bhomes?\b|mobile|manufactured/.test(t)) return "Residential";
  if (/retail|office|industr|warehouse|flex|commercial|medical|restaurant|hotel|motel|storage|strip|shopping|auto|bank|church|gas|nnn|net lease|special|daycare|school|garage|parking/.test(t)) return "Commercial";
  return "";
}
/* Fields every property must have. Returns short labels of what is missing (empty when complete).
   Units are required (at least 1) except on Land. Fund comes from the owning entity. */
function propertyMissing(p) {
  const miss = [], has = v => v != null && String(v).trim() !== "", pos = v => +v > 0;
  if (!has(p.code)) miss.push("Yardi code");
  if (!has(p.address)) miss.push("Address");
  const type = normPropType(p.type);
  if (!type) miss.push("Type");
  if (type !== "Land" && !(REL.unitCount(p) >= 1)) miss.push("Units");
  if (!pos(p.totalArea)) miss.push("Total area");
  if (!pos(p.purchasePrice)) miss.push("Purchase price");
  const e = p.entityId && DB.get("entities", p.entityId);
  if (!e) miss.push("Entity");
  if (!REL.fundsOfProperty(p).length) miss.push("Fund");
  return miss;
}
function normPropRow(r) {
  if (!r || r.type == null || PROP_TYPES.includes(r.type)) return r;
  const n = normPropType(r.type); if (r.type && n !== r.type && !r.typeSource) r.typeSource = r.type; r.type = n; return r;
}

const DB = {
  backend: SHARED ? SupabaseBackend : LocalBackend,
  data: Object.fromEntries(Object.keys(TABLES).map(t => [t, []])),
  _idx: {},
  async init() { await this.backend.open(); this.data = await this.backend.loadAll(); this.reindex(); },
  reindex() { (this.data.properties || []).forEach(normPropRow); this._idx = {}; for (const t in this.data) { const m = new Map(); this.data[t].forEach(r => m.set(r.id, r)); this._idx[t] = m; } },
  all(t) { return this.data[t] || []; },
  get(t, id) { return id == null ? null : (this._idx[t]?.get(id) || null); },
  where(t, fn) { return this.all(t).filter(fn); },
  upsert(t, row) {
    if (!row.id) row.id = uid(t);
    if (t === "properties") normPropRow(row);
    const ex = this.get(t, row.id);
    if (ex) Object.assign(ex, row); else { this.data[t].push(row); this._idx[t].set(row.id, row); }
    if (this._batch) (this._batch[t] ||= new Map()).set(row.id, ex || row);   // saved together by commitBatch
    else this.backend.put(t, ex || row);
    return ex || row;
  },
  /* Uploads change many rows: collect them and save in batches instead of one request per row. */
  _batch: null, progress: null,
  beginBatch() { this._batch = {}; },
  async commitBatch() {
    const b = this._batch || {}; this._batch = null;
    for (const t in b) await this.backend.putMany(t, [...b[t].values()], this.progress && ((n, of) => this.progress(TABLES[t], n, of)));
  },
  cancelBatch() { this._batch = null; },
  remove(t, id) { if (!AUTH.canDelete()) { toast("Only admins can delete data"); return Promise.resolve(); }
    return this._remove(t, id); },
  _remove(t, id) { this.data[t] = this.data[t].filter(r => r.id !== id); this._idx[t].delete(id); return this.backend.del(t, id); },
  _dedupe(t, rows) { rows.forEach(r => { if (!r.id) r.id = uid(t); if (t === "properties") normPropRow(r); }); return [...new Map(rows.map(r => [r.id, r])).values()]; },
  _prog(t) { return this.progress && ((n, of) => this.progress(TABLES[t], n, of)); },
  replaceAll(t, rows) { rows = this._dedupe(t, rows); if (this._batch) delete this._batch[t]; this.data[t] = rows; this.reindex(); return this.backend.replace(t, rows, this._prog(t)); },
  /* Replaces only the rows matching {field: value}, e.g. {ownerId, period} for one trial balance. */
  replaceWhere(t, match, rows) {
    rows = this._dedupe(t, rows); const hit = r => Object.keys(match).every(k => r[k] === match[k]);
    this.data[t] = [...this.data[t].filter(r => !hit(r)), ...rows]; this.reindex();
    return this.backend.replaceWhere(t, match, rows, this._prog(t));
  },
  appendMany(t, rows) { rows = this._dedupe(t, rows).map(r => { const ex = this.get(t, r.id); if (ex) return Object.assign(ex, r); this.data[t].push(r); return r; }); this.reindex(); return this.backend.putMany(t, rows, this._prog(t)); },
  async clearAll() { for (const t in TABLES) await this.replaceAll(t, []); },
};

let _uidN = 0;
function uid(prefix) { return (prefix || "x").slice(0, 3) + "_" + Date.now().toString(36) + (_uidN++).toString(36) + Math.random().toString(36).slice(2, 6); }

/* ---------------- Relationships ----------------
   Fund -> Entity (LLC) -> Property -> Unit; Tenant -> Property/Unit.
   An entity can sit under more than one fund or under a parent entity
   (holding layers), each link with an optional ownership %.            */
const REL = {
  fundLinks: e => e.funds || [],                         // [{fundId, pct}]
  entitiesOfFund(fundId) {
    const direct = DB.where("entities", e => REL.fundLinks(e).some(l => l.fundId === fundId));
    const seen = new Set(direct.map(e => e.id)); const out = [...direct];
    for (let i = 0; i < out.length; i++) DB.where("entities", c => c.parentEntityId === out[i].id && !seen.has(c.id)).forEach(c => { seen.add(c.id); out.push(c); });
    return out;
  },
  fundsOfEntity(e) {
    if (!e) return [];
    const f = REL.fundLinks(e).map(l => DB.get("funds", l.fundId)).filter(Boolean);
    if (!f.length && e.parentEntityId) return REL.fundsOfEntity(DB.get("entities", e.parentEntityId));
    return f;
  },
  propertiesOfEntity: id => DB.where("properties", p => p.entityId === id),
  // A property with no owning LLC yet can link straight to its fund(s) via p.fundIds.
  propertiesOfFund(fundId) { const ids = new Set(REL.entitiesOfFund(fundId).map(e => e.id)); return DB.where("properties", p => ids.has(p.entityId) || (!p.entityId && (p.fundIds || []).includes(fundId))); },
  entityOf: p => DB.get("entities", p.entityId),
  fundsOfProperty: p => p.entityId ? REL.fundsOfEntity(REL.entityOf(p)) : (p.fundIds || []).map(id => DB.get("funds", id)).filter(Boolean),
  fundNames: p => REL.fundsOfProperty(p).map(f => f.name).join(", "),
  unitsOf: pid => DB.where("units", u => u.propertyId === pid),
  // Placeholder units (created to match the unit count, details not entered yet) are left out of occupancy and leasing.
  setUpUnitsOf: pid => DB.where("units", u => u.propertyId === pid && !u.placeholder),
  // Unit count shown on property list and profile: unit records when loaded, else the count
  // saved on the property (Yardi "Spaces" / Playbook "# of Units").
  unitCount(p) { const n = REL.unitsOf(p.id).length; return n || (p.spaces != null && p.spaces !== "" ? +p.spaces : null); },
  tenantsOf: pid => DB.where("tenants", t => t.propertyId === pid),
  tenantOfUnit: u => DB.all("tenants").find(t => t.propertyId === u.propertyId && norm(t.suite) === norm(u.unit) && isActiveLease(t)),
  arOfTenant: t => DB.all("arAging").filter(a => (t.code && a.tenantCode === t.code) || (!a.tenantCode && a.tenantName === t.name && a.propertyId === t.propertyId)),
  arOfProperty: pid => DB.where("arAging", a => a.propertyId === pid),
  user: id => DB.get("users", id),
  userName: id => DB.get("users", id)?.name || "—",
  listingsOf: pid => DB.where("listings", l => l.propertyId === pid),
  activityOf: lid => DB.where("leasingActivity", a => a.listingId === lid).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || "")),
};

const norm = s => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const today = () => new Date().toISOString().slice(0, 10);
function isActiveLease(t) { return !t.leaseEnd || t.leaseEnd >= today(); }
function daysUntil(d) { if (!d) return null; return Math.round((new Date(d) - new Date(today())) / 86400000); }
function daysSince(d) { if (!d) return null; return Math.round((new Date(today()) - new Date(d.slice(0, 10))) / 86400000); }

/* ---------------- Metrics (shared by dashboard and detail pages) ---------------- */
const M = {
  propertyStats(p) {
    const units = REL.setUpUnitsOf(p.id);
    const area = units.reduce((s, u) => s + (+u.area || 0), 0) || (+p.totalArea || 0);
    const leasedUnits = units.filter(u => u.status === "Leased");
    const leasedArea = leasedUnits.reduce((s, u) => s + (+u.area || 0), 0);
    const vacantUnits = units.filter(u => u.status !== "Leased");
    const rent = units.length ? leasedUnits.reduce((s, u) => s + (+u.monthlyRent || 0), 0) : REL.tenantsOf(p.id).filter(isActiveLease).reduce((s, t) => s + (+t.monthlyRent || 0), 0);
    const ar = REL.arOfProperty(p.id);
    return {
      units: units.length, leasedUnits: leasedUnits.length, vacantUnits: vacantUnits.length,
      // Occupancy needs unit detail; a property with no units loaded is left out rather than counted as vacant.
      area, leasedArea, vacantArea: units.length ? Math.max(0, area - leasedArea) : 0, occArea: units.length ? area : 0,
      occupancy: !units.length ? null : area ? leasedArea / area : leasedUnits.length / units.length,
      rent, arTotal: ar.reduce((s, a) => s + (+a.total || 0), 0), ar30: ar.reduce((s, a) => s + M.over30(a), 0),
      value: +p.appraisedValue || +p.purchasePrice || 0,
    };
  },
  over30: a => (+a.d31_60 || 0) + (+a.d61_90 || 0) + (+a.d90plus || 0),
  rollup(props) {
    const s = props.map(p => M.propertyStats(p));
    const area = s.reduce((a, x) => a + x.area, 0), occArea = s.reduce((a, x) => a + x.occArea, 0), leased = s.reduce((a, x) => a + x.leasedArea, 0);
    return {
      count: props.length, active: props.filter(p => p.status !== "Sold").length,
      units: s.reduce((a, x) => a + x.units, 0), vacantUnits: s.reduce((a, x) => a + x.vacantUnits, 0),
      area, leasedArea: leased, vacantArea: Math.max(0, occArea - leased), occupancy: occArea ? leased / occArea : null,
      withUnits: s.filter(x => x.units).length,
      rent: s.reduce((a, x) => a + x.rent, 0), arTotal: s.reduce((a, x) => a + x.arTotal, 0), ar30: s.reduce((a, x) => a + x.ar30, 0),
      value: s.reduce((a, x) => a + x.value, 0),
    };
  },
  listingType(p) {
    const l = REL.listingsOf(p.id).filter(x => !x.closed);
    const lease = !!p.listForLease || l.some(x => x.pipeline === "lease"), sale = !!p.listForSale || l.some(x => x.pipeline === "sale");
    return lease && sale ? "both" : lease ? "lease" : sale ? "sale" : null;
  },
};

/* ---------------- Financials from Yardi trial balance ----------------
   Rows: {ownerType:'property'|'entity', ownerId, period:'YYYY-MM', account, accountName, beginning, debit, credit, ending}
   Account ranges: 1xxx assets, 2xxx liabilities, 3xxx equity, 4xxx income, 5xxx-9xxx expenses.
   Yardi signs: income and liabilities are negative (credits).                       */
const FIN = {
  rows(ownerType, ids, period) {
    const t = ownerType === "entity" ? "entityFinancials" : "propertyFinancials";
    const set = new Set(ids);
    return DB.where(t, r => set.has(r.ownerId) && (!period || r.period === period));
  },
  periods(ownerType, ids) {
    const t = ownerType === "entity" ? "entityFinancials" : "propertyFinancials";
    const set = new Set(ids);
    return [...new Set(DB.where(t, r => set.has(r.ownerId)).map(r => r.period))].sort().reverse();
  },
  cls(acct) {
    const n = parseInt(String(acct).replace(/\D/g, "").slice(0, 4), 10);
    if (n < 2000) return "Assets"; if (n < 3000) return "Liabilities"; if (n < 4000) return "Equity";
    if (n < 5000) return "Income"; if (n < 7000) return "Operating Expenses"; return "Other Expenses";
  },
  /* Combines rows by account. Returns {statement: {...}, totals} */
  summarize(rows) {
    const by = new Map();
    rows.forEach(r => {
      const k = r.account; const x = by.get(k) || { account: r.account, name: r.accountName, ending: 0, period: 0 };
      x.ending += +r.ending || 0; x.period += (+r.debit || 0) - (+r.credit || 0); by.set(k, x);
    });
    const lines = [...by.values()].sort((a, b) => String(a.account).localeCompare(String(b.account)));
    const grp = c => lines.filter(l => FIN.cls(l.account) === c);
    const sum = (arr, f) => arr.reduce((s, l) => s + l[f], 0);
    const inc = grp("Income"), opx = grp("Operating Expenses"), oth = grp("Other Expenses");
    const totals = {
      incomeYTD: -sum(inc, "ending"), incomeMTD: -sum(inc, "period"),
      opexYTD: sum(opx, "ending"), opexMTD: sum(opx, "period"),
      otherYTD: sum(oth, "ending"), otherMTD: sum(oth, "period"),
      assets: sum(grp("Assets"), "ending"), liabilities: -sum(grp("Liabilities"), "ending"), equity: -sum(grp("Equity"), "ending"),
    };
    totals.noiYTD = totals.incomeYTD - totals.opexYTD; totals.noiMTD = totals.incomeMTD - totals.opexMTD;
    totals.netYTD = totals.noiYTD - totals.otherYTD; totals.netMTD = totals.noiMTD - totals.otherMTD;
    totals.cash = sum(lines.filter(l => /^10[0-4]/.test(l.account)), "ending");
    return { lines, grp, totals };
  },
};

/* ---------------- Current user & permissions ----------------
   Shared mode: the signed-in email is matched to Mon Ami Users.
   Browser-only mode: the user is picked in the header.                */
const AUTH = {
  get email() { return SHARED ? DB.backend.session?.user?.email || null : null; },
  get current() {
    if (SHARED) return DB.all("users").find(u => norm(u.email) === norm(this.email)) || { id: null, name: this.email || "Guest", role: "Viewer" };
    return DB.get("users", localStorage.getItem("monami-user")) || DB.all("users")[0] || { id: null, name: "Guest", role: "Admin" };
  },
  set(id) { localStorage.setItem("monami-user", id); },
  isAdmin() { return (this.current.role || "") === "Admin"; },
  /* Section access: "none", "view" or "edit". Admins have Edit everywhere and are the only ones who can delete.
     Dashboard is open to every user; Data Uploads is Admin only. */
  access(section) {
    if (this.isAdmin()) return "edit";
    if (section === "dashboard") return "view";
    if (!SECTIONS.some(s => s.key === section)) return "none";
    const a = (this.current.access || {})[section];
    return ACCESS_LEVELS.includes(a) ? (a === "edit" && section === "users" ? "view" : a) : "none";
  },
  can(section) { return this.access(section) !== "none"; },
  canEdit(section) { return this.access(section) === "edit"; },
  canDelete() { return this.isAdmin(); },
  signOut() { sessionStorage.removeItem("monami-recovery"); return DB.backend.client.auth.signOut(); },
  /* Signed in by an emailed link but no password chosen yet (new user), or came from a reset-password email. */
  get needsPassword() { return SHARED && !!DB.backend.session && (sessionStorage.getItem("monami-recovery") === "1" || !DB.backend.session.user?.user_metadata?.password_set); },
};
const ROLES = ["Admin", "Asset Manager", "Property Manager", "Leasing Rep", "Accounting", "Viewer"];
/* Sections an admin sets None / View / Edit on for each user. Mon Ami Users editing stays Admin only,
   so a user can't change their own access. */
const ACCESS_LEVELS = ["none", "view", "edit"];
const SECTIONS = [
  { key: "leasing", label: "Leasing & Sales" }, { key: "collections", label: "Collections" },
  { key: "funds", label: "Funds" }, { key: "entities", label: "Entities" }, { key: "properties", label: "Properties" }, { key: "tenants", label: "Tenants" },
  { key: "knowledge", label: "Knowledge Center" }, { key: "users", label: "Mon Ami Users", noEdit: true },
];
/* Which section a preview / full view belongs to. */
const KIND_SECTION = { fund: "funds", entity: "entities", property: "properties", tenant: "tenants", space: "leasing", user: "users" };
