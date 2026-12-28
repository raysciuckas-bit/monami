/* =====================================================================
   Property financial statements: Balance Sheet, Income Statement and
   month-by-month (Trailing 12), shown in the Financials tab of a property.
   Stored in their own SQL tables (supabase/property_statements.sql), loaded
   when the tab is opened. Months are only ever added or refreshed: adding a
   month never removes older ones.
   ===================================================================== */
const STMT_TABLES = { balance: "property_balance_sheet", income: "property_income_statement", monthly: "property_monthly_statement" };

const STMT = {
  cache: {},          // propertyId -> {at, loading, error, balance, income, monthly}
  missing: false,     // true when supabase/property_statements.sql hasn't been run yet
  isMissing: e => ["PGRST205", "PGRST202", "42P01"].includes(e?.code),

  /* ---------- Storage ---------- */
  _local(mode, fn) { const tx = DB.backend._db.transaction("tables", mode); return new Promise((res, rej) => { const r = fn(tx.objectStore("tables")); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async _select(kind, propertyId) {
    const out = [], c = DB.backend.client;
    for (let from = 0; ; from += 1000) {
      let q = c.from(STMT_TABLES[kind]).select("*"); if (propertyId) q = q.eq("property_id", propertyId);
      const { data, error } = await q.order("property_id").order("period").order("account").range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) return out;
    }
  },
  async fetch(propertyId) {
    if (!SHARED) return (await this._local("readonly", s => s.get("statements:" + propertyId))) || { balance: [], income: [], monthly: [] };
    const [balance, income, monthly] = await Promise.all(["balance", "income", "monthly"].map(k => this._select(k, propertyId)));
    return { balance, income, monthly };
  },
  /* Returns what's in memory and refreshes it in the background when it's missing or older than 5 minutes. */
  view(propertyId) {
    const c = this.cache[propertyId] ||= { at: 0 };
    if (!c.loading && Date.now() - c.at > 300000) {
      c.loading = true;
      this.fetch(propertyId).then(d => { Object.assign(c, d, { error: null }); this.missing = false; }, e => { console.warn(e); if (this.isMissing(e)) this.missing = true; else c.error = e.message || String(e); })
        .finally(() => { c.at = Date.now(); c.loading = false; if (state.full?.kind === "property" && state.full.id === propertyId && !state.modal) render(); });
    }
    return c;
  },
  /* The accounts of many properties at once, for entity and fund roll-ups. Only non-zero accounts are read, plus one
     total per month (3990 / 9090) that shows the month is on file even when every account is zero. */
  roll: {},
  async _selectMany(kind, ids) {
    const c = DB.backend.client, amt = kind === "income" ? ["month_amount", "ytd_amount"] : ["amount"], mark = kind === "balance" ? "3990-00" : "9090-00";
    const page = from => c.from(STMT_TABLES[kind]).select("property_id,period,account,name,line_type,book," + amt.join(","), from ? {} : { count: "exact" }).in("property_id", ids)
      .or(`account.eq.${mark},and(line_type.eq.line,or(${amt.map(a => a + ".neq.0").join(",")}))`).order("property_id").order("period").order("account").range(from, from + 999);
    const first = await page(0); if (first.error) throw first.error;
    const rest = []; for (let from = 1000; from < first.count; from += 1000) rest.push(from);
    const out = [...first.data];
    for (let i = 0; i < rest.length; i += 6) (await Promise.all(rest.slice(i, i + 6).map(page))).forEach(r => { if (r.error) throw r.error; out.push(...r.data); });
    return out;
  },
  async fetchMany(ids) {
    const out = { balance: [], income: [], monthly: [] }; if (!ids.length) return out;
    if (!SHARED) { for (const id of ids) { const d = await this.fetch(id); for (const k in out) out[k].push(...d[k]); } return out; }
    for (let i = 0; i < ids.length; i += 100) { const part = ids.slice(i, i + 100), r = await Promise.all(Object.keys(out).map(k => this._selectMany(k, part))); Object.keys(out).forEach((k, n) => { for (const x of r[n]) out[k].push(x); }); }
    return out;
  },
  viewMany(ids) {
    const key = [...ids].sort().join("|"), c = this.roll[key] ||= { at: 0 };
    if (!c.loading && Date.now() - c.at > 300000) {
      c.loading = true;
      this.fetchMany(ids).then(d => { Object.assign(c, d, { error: null }); this.missing = false; }, e => { console.warn(e); if (this.isMissing(e)) this.missing = true; else c.error = e.message || String(e); })
        .finally(() => { c.at = Date.now(); c.loading = false; if (["fund", "entity"].includes(state.full?.kind) && !state.modal) render(); });
    }
    return c;
  },
  /* Saves one property's rows. Only the months present in the rows are replaced. */
  async write(propertyId, book, source, rows) {
    if (SHARED) {
      const { error } = await DB.backend.client.rpc("save_property_statements", { p_property_id: propertyId, p_book: book, p_source: source, p_balance: rows.balance, p_income: rows.income, p_monthly: rows.monthly });
      if (error) throw error;
    } else {
      const cur = await this.fetch(propertyId);
      for (const k in STMT_TABLES) { const months = new Set(rows[k].map(r => r.period)); cur[k] = [...cur[k].filter(r => !months.has(r.period)), ...rows[k].map(r => ({ ...r, property_id: propertyId, book, source }))]; }
      await this._local("readwrite", s => s.put(cur, "statements:" + propertyId));
    }
    delete this.cache[propertyId]; this.roll = {};
  },

  /* ---------- Import ----------
     The file's own month is always saved. Its Trailing 12 also covers earlier months: the ones
     not on file yet are added, and the ones on file are kept unless refresh is on.          */
  async save(propertyId, st, source, refresh) {
    const cur = await this.fetch(propertyId);
    const books = [...new Set([...cur.balance, ...cur.income, ...cur.monthly].map(r => r.book).filter(Boolean))];
    if (st.book && books.length && !books.includes(st.book)) throw new Error(`${source} uses the ${st.book} basis, but the statements on file for this property are ${books.join(", ")}. Mixing them would make the months hard to compare, so nothing was saved for it.`);
    const onFile = new Set(cur.monthly.map(r => r.period)), inFile = [...new Set(st.monthly.map(r => r.period))].sort();
    const added = inFile.filter(m => !onFile.has(m)), take = new Set(refresh ? inFile : inFile.filter(m => !onFile.has(m) || m === st.period));
    const old = new Map(cur.monthly.map(r => [r.period + "|" + r.account, +r.amount || 0]));
    const now = new Map(st.monthly.map(r => [r.period + "|" + r.account, +r.amount || 0]));
    const changed = new Set();
    for (const [a, b] of [[old, now], [now, old]]) for (const [k, v] of a) { const m = k.split("|")[0]; if (onFile.has(m) && inFile.includes(m) && Math.abs(v - (b.get(k) || 0)) > .004) changed.add(m); }
    await this.write(propertyId, st.book, source, { balance: st.balance, income: st.income, monthly: st.monthly.filter(r => take.has(r.period)) });
    return { added, kept: [...changed].filter(m => !take.has(m)).sort(), updated: [...changed].filter(m => take.has(m)).sort(), total: new Set([...onFile, ...inFile]).size };
  },

  /* ---------- Backup, restore and clear (Data Uploads) ---------- */
  async exportAll() {
    if (SHARED) { try { return { balance: await this._select("balance"), income: await this._select("income"), monthly: await this._select("monthly") }; } catch (e) { if (this.isMissing(e)) return null; throw e; } }
    const out = { balance: [], income: [], monthly: [] };
    for (const k of await this._local("readonly", s => s.getAllKeys())) if (String(k).startsWith("statements:")) { const d = await this._local("readonly", s => s.get(k)); for (const t in out) out[t].push(...d[t]); }
    return out;
  },
  async clearAll() {
    if (SHARED) { for (const t of Object.values(STMT_TABLES)) { const { error } = await DB.backend.client.from(t).delete().neq("property_id", ""); if (error && !this.isMissing(error)) throw error; } }
    else for (const k of await this._local("readonly", s => s.getAllKeys())) if (String(k).startsWith("statements:")) await this._local("readwrite", s => s.delete(k));
    this.cache = {}; this.roll = {};
  },
  async restore(d) {
    await this.clearAll();
    // Saved per property and source file, so each month keeps the file it came from.
    const groups = new Map();
    for (const k in STMT_TABLES) (d[k] || []).forEach(r => { const g = JSON.stringify([r.property_id, r.book, r.source]); if (!groups.has(g)) groups.set(g, { balance: [], income: [], monthly: [] }); groups.get(g)[k].push(r); });
    for (const [g, rows] of groups) { const [id, book, source] = JSON.parse(g); await this.write(id, book, source, rows); }
  },
};

/* ---------- Reading Yardi statements ----------
   Recognized by their column headings, not the tab name: "Current Balance" is a balance
   sheet, "Period to Date" an income statement, and a row of months the 12-month statement. */
const STMT_MONTH = /^([a-z]{3})[a-z]* (\d{4})$/i;
const stmtMonthKey = s => { const m = String(s).trim().match(STMT_MONTH); return m && MONTHS[m[1].toLowerCase()] ? `${m[2]}-${MONTHS[m[1].toLowerCase()]}` : null; };
function statementSheet(rows) {
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const cells = rows[i].map(c => clean.str(c)), low = cells.map(norm);
    if (low.includes("current balance")) return { kind: "balance", head: i, cells: low };
    if (low.includes("period to date") && low.includes("year to date")) return { kind: "income", head: i, cells: low };
    if (cells.some(stmtMonthKey) && low.includes("total")) return { kind: "monthly", head: i, cells };
  }
  return null;
}
function parseStatementSheets(sheets) {
  const out = { title: null, period: null, book: null, balance: [], income: [], monthly: [] };
  sheets.forEach(sh => {
    const s = statementSheet(sh.rows); if (!s || out[s.kind].length) return;
    const top = sh.rows.slice(0, s.head).map(r => r.map(clean.str).join(" ").trim()), text = top.join("  ");
    // "Period = Nov 2026" or "Period = Dec 2025-Nov 2026": the statement's own month is the last one.
    const months = ((text.match(/period\s*=\s*([a-z]{3,9} \d{4}(?:\s*-\s*[a-z]{3,9} \d{4})?)/i) || [])[1] || "").split("-").map(stmtMonthKey).filter(Boolean);
    const period = months[months.length - 1] || null;
    out.title ||= top[0]; out.book ||= (text.match(/book\s*=\s*(\w+)/i) || [])[1] || null;
    if (!out.period || (period && period > out.period)) out.period = period;
    const lines = sh.rows.slice(s.head + 1).filter(r => /^\d{4}-\d{2}$/.test(clean.str(r[0]))).map(r => {
      const name = clean.str(r[1]), has = r.slice(2).some(c => c !== "" && c != null);
      return { r, base: { account: clean.str(r[0]), name, line_type: !has ? "header" : /^(total\b|net income)/i.test(name) ? "total" : "line" } };
    });
    if (s.kind === "balance") { const c = s.cells.indexOf("current balance"); out.balance = lines.map(({ r, base }) => ({ period, ...base, amount: clean.num(r[c]) })); }
    else if (s.kind === "income") {
      const m = s.cells.indexOf("period to date"), y = s.cells.indexOf("year to date");
      out.income = lines.map(({ r, base }) => ({ period, ...base, month_amount: clean.num(r[m]), month_pct: clean.num(r[m + 1]), ytd_amount: clean.num(r[y]), ytd_pct: clean.num(r[y + 1]) }));
    } else s.cells.forEach((h, c) => { const p = stmtMonthKey(h); if (p) lines.forEach(({ r, base }) => out.monthly.push({ period: p, ...base, amount: clean.num(r[c]) })); });
  });
  if (!out.balance.length && !out.income.length && !out.monthly.length) return null;
  // No 12-month tab: the income statement's month column still adds that month.
  if (!out.monthly.length) out.monthly = out.income.map(({ period, account, name, line_type, month_amount }) => ({ period, account, name, line_type, amount: month_amount }));
  return out;
}
const statementList = st => [st.balance.length && "Balance Sheet", st.income.length && "Income Statement", st.monthly.length && `Trailing 12 (${new Set(st.monthly.map(r => r.period)).size} months)`].filter(Boolean).join(", ");
/* Saves the statements of one upload and says what happened, in plain words. */
async function commitStatements(propertyId, t, source, refresh) {
  try {
    const r = await STMT.save(propertyId, t.statements, source, refresh), months = l => l.map(fmtPeriod).join(", ");
    return { text: `Statements saved for ${fmtPeriod(t.statements.period)}: ${statementList(t.statements)}. ${r.added.length ? `${r.added.length} month${r.added.length > 1 ? "s" : ""} added` : "No new months"}, ${r.total} on file.`,
      warn: r.kept.length ? `Yardi's numbers changed for ${months(r.kept)}. The months on file were kept. To use the new numbers, upload the file again with "Refresh earlier months" checked.` : r.updated.length ? `Updated with new numbers: ${months(r.updated)}.` : null };
  } catch (e) {
    if (!STMT.isMissing(e)) throw new Error(e.message || String(e));
    return { missing: true, warn: "The Balance Sheet, Income Statement and Trailing 12 were not saved, because their database tables don't exist yet. Run supabase/property_statements.sql in Supabase, then upload again." };
  }
}

/* ---------- Financials tab ---------- */
const acctNum = v => v == null || v === "" ? "" : Math.abs(+v) < .5 ? "–" : +v < 0 ? `(${Math.abs(Math.round(+v)).toLocaleString()})` : Math.round(+v).toLocaleString();
const acctCell = (v, cls = "") => `<td class="r ${cls} ${+v < 0 ? "neg" : ""}" title="${v == null || v === "" ? "" : (+v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}">${acctNum(v)}</td>`;
const stmtMonths = rows => [...new Set(rows.map(r => r.period))].sort();
function setStmt(k, v) { state.stmt = { ...(state.stmt || {}), [k]: v }; render(); }

/* Income, operating expenses and NOI use the same account ranges as the rest of the app (see FIN.cls). */
function stmtCards(rows, value, note) {
  const sum = c => rows.reduce((s, r) => s + (r.line_type === "line" && FIN.cls(r.account) === c ? value(r) : 0), 0);
  const inc = sum("Income"), opx = sum("Operating Expenses"), oth = sum("Other Expenses"), net = inc - opx - oth;
  return `<div class="grid-4 mb">${statCard("Income", money(inc), note)}${statCard("Operating Expenses", money(opx), note)}
    ${statCard("NOI", money(inc - opx), note, null, inc - opx < 0)}${statCard("Net Income", money(net), "After interest and other: " + money(oth), null, net < 0)}</div>`;
}
function stmtTable(head, rows, cells, totalsOnly, cls = "") {
  const shown = totalsOnly ? rows.filter(r => r.line_type === "total") : rows, cols = head.length + 2;
  return `<div class="data-table fin-table stmt ${cls}"><table><thead><tr><th class="acct">Acct</th><th class="nm">Account</th>${head.map(h => `<th class="r">${h}</th>`).join("")}</tr></thead><tbody>
    ${shown.map(r => r.line_type === "header" ? `<tr class="sub"><td class="acct">${esc(r.account)}</td><td class="nm">${esc(r.name)}</td><td colspan="${cols - 2}"></td></tr>`
      : `<tr class="${r.line_type === "total" ? "total" : ""}"><td class="acct">${esc(r.account)}</td><td class="nm">${esc(r.name)}</td>${cells(r)}</tr>`).join("")}</tbody></table></div>`;
}
/* Months side by side: one row per account, dropping accounts and sections with nothing in the months shown. */
function pivotMonths(rows, months) {
  const by = new Map(), want = new Set(months);
  [...rows].sort((a, b) => a.period.localeCompare(b.period)).forEach(r => {
    if (!want.has(r.period)) return;
    const x = by.get(r.account) || { v: {} }; x.account = r.account; x.name = r.name;
    if (r.line_type !== "header" || !x.line_type) x.line_type = r.line_type;
    x.v[r.period] = +r.amount || 0; by.set(r.account, x);
  });
  const all = [...by.values()].sort((a, b) => a.account.localeCompare(b.account));
  all.forEach(x => { x.total = months.reduce((s, m) => s + (x.v[m] || 0), 0); x.on = x.line_type === "line" && months.some(m => Math.abs(x.v[m] || 0) > .004); });
  let open = false;   // is there a shown account since the last section header?
  all.forEach(x => { if (x.line_type === "header") open = false; else if (x.line_type === "line") open ||= x.on; else x.on = open || /^net income/i.test(x.name) || months.some(m => Math.abs(x.v[m] || 0) > .004); });
  all.forEach((x, i) => { if (x.line_type !== "header") return; for (let j = i + 1; j < all.length; j++) { if (all[j].line_type === "line" && all[j].on) { x.on = true; return; } if (all[j].line_type === "total" && !all[j].on) return; } });
  return all.filter(x => x.on);
}
/* Yardi's statement layout: each section runs from its header to its total. Used to lay out months that
   were loaded only as ledger accounts, and roll-ups of several properties. */
const STMT_SECTIONS = {
  balance: [["1000-00", "ASSETS", "1999-00", "TOTAL ASSETS"], ["1000-01", "BANK ACCOUNTS", "1049-00", "TOTAL BANK ACCOUNTS"], ["1050-00", "CURRENT ASSETS", "1099-00", "TOTAL CURRENT ASSETS"], ["1100-00", "CASH", "1190-00", "TOTAL CASH"],
    ["1200-00", "ACCOUNTS RECEIVABLE", "1500-00", "TOTAL ACCOUNTS RECEIVABLE"], ["1501-00", "FIXED ASSETS", "1700-00", "TOTAL FIXED ASSETS"], ["1700-01", "LOAN TO/FROM INTER LLC", "1989-00", "TOTAL LOAN TO/FROM INTER LLC"],
    ["2000-00", "LIABILITIES AND CAPITAL", "3990-00", "TOTAL LIABILITIES AND CAPITAL"], ["2005-00", "LIABILITIES", "2990-00", "TOTAL LIABILITIES"], ["2009-00", "CURRENT LIABILITIES", "2499-00", "TOTAL CURRENT LIABILITIES"],
    ["2510-00", "LONG TERM LIABILITIES", "2600-00", "TOTAL LONG TERM LIABILITIES"], ["3000-00", "CAPITAL", "3890-00", "TOTAL CAPITAL"]],
  income: [["4000-00", "RESIDENTIAL RENTAL INCOME", "4060-00", "TOTAL RESIDENTIAL RENTAL INCOME"], ["4100-00", "COMMERCIAL RENTAL INCOME", "4120-00", "TOTAL COMMERCIAL RENTAL INCOME"], ["4200-00", "COMMERCIAL EXPENSE RECOVERIES", "4250-00", "TOTAL COMMERCIAL EXPENSE RECOVERIES"],
    ["4300-00", "UTILITY EXPENSE RECOVERIES", "4335-00", "TOTAL UTILITY EXPENSE RECOVERIES"], ["4400-00", "OTHER INCOME/FEES", "4520-00", "TOTAL OTHER INCOME/FEES"], ["4700-00", "CASH BASIS ADJUSTMENTS", "4750-00", "TOTAL CASH BASIS ADJUSTMENTS"], ["4000-00", null, "4800-00", "TOTAL INCOME"],
    ["5000-00", "UTILITIES", "5050-00", "TOTAL UTILITIES"], ["5100-00", "REPAIRS & MAINTENANCE", "5250-00", "TOTAL REPAIRS & MAINTENANCE"], ["5300-00", "GROUNDS & PARKING R&M", "5360-00", "TOTAL GROUNDS & PARKING R&M"], ["5400-00", "SECURITY/LIFE/SAFETY", "5450-00", "TOTAL SECURITY/LIFE/SAFETY"],
    ["5500-00", "INSURANCE", "5550-00", "TOTAL INSURANCE"], ["5600-00", "REAL ESTATE TAX", "5650-00", "TOTAL REAL ESTATE TAX"], ["5700-00", "ASSOCIATION FEES", "5750-00", "TOTAL ASSOCIATION FEES"], ["5800-00", "PAYROLL", "5865-00", "TOTAL PAYROLL"],
    ["6000-00", "ADVERTISING AND MARKETING", "6065-00", "TOTAL ADVERTISING AND MARKETING"], ["6100-00", "ADMINISTRATIVE EXPENSES", "6195-00", "TOTAL ADMINISTRATIVE EXPENSES"], ["6200-00", "MANAGEMENT & ASSET MANAGEMENT FEES", "6250-00", "TOTAL MANAGEMENT & ASSET MANAGEMENT FEES"],
    ["6300-00", "PROFESSIONAL & LEGAL FEES", "6360-00", "TOTAL PROFESSIONAL & LEGAL EXPENSES"], ["6400-00", "TRAVEL & ENTERTAINMENT", "6460-00", "TOTAL TRAVEL & ENTERTAINMENT"], ["6500-00", "NON-RECOVERABLE UTILITIES", "6550-00", "TOTAL NON-RECOVERABLE UTILITIES"],
    ["6600-00", "NON-RECOVERABLE R&M", "6750-00", "TOTAL NON-RECOVERABLE R&M"], ["6800-00", "NON-RECOVERABLE LANDSCAPE/SNOW/PARKING", "6860-00", "TOTAL NON-RECOVERABLE LANDSCAPE/SNOW/PARKING"], ["6900-00", "NON-RECOVERABLE SECURITY/LIFE SAFETY", "6950-00", "TOTAL NON-RECOVERABLE SECURITY/LIFE SAFETY"],
    ["7000-00", "RES UNIT TURN & AIRBNB COSTS", "7050-00", "TOTAL RES UNIT TURN & AIRBNB COSTS"], ["7100-00", "LOAN AND MORTGAGE COSTS", "7150-00", "TOTAL LOAN AND MORTGAGE COSTS"], ["7200-00", "INTEREST INCOME/EXPENSE", "7250-00", "TOTAL INTEREST INCOME/EXPENSE"],
    ["7300-00", "NON-OPERATING EXPENSES", "7380-00", "TOTAL NON-OPERATING EXPENSES"], ["8000-00", "ENTITY STATE & LOCAL TAXES", "8050-00", "TOTAL ENTITY STATE & LOCAL TAXES"], ["5000-00", null, "8990-00", "TOTAL EXPENSES"]],
};
const STMT_AMOUNTS = { balance: ["amount"], income: ["month_amount", "ytd_amount"], monthly: ["amount"] };
/* Adds up account rows (from one or many properties) month by month, then puts in Yardi's headers and totals. */
function layoutStatement(kind, lines) {
  const F = STMT_AMOUNTS[kind], byMonth = new Map(), out = [];
  lines.forEach(l => {
    if (!byMonth.has(l.period)) byMonth.set(l.period, new Map());
    if (l.line_type !== "line") return;   // marks the month as on file
    const m = byMonth.get(l.period), x = m.get(l.account) || { period: l.period, account: l.account, name: l.name, line_type: "line" };
    F.forEach(f => { x[f] = (x[f] || 0) + (+l[f] || 0); }); m.set(l.account, x);
  });
  byMonth.forEach((m, period) => {
    const accts = [...m.values()], sum = (from, to) => { const hit = accts.filter(a => a.account >= from && a.account <= to); return hit.length ? Object.fromEntries(F.map(f => [f, hit.reduce((s, a) => s + a[f], 0)])) : null; };
    const rows = [...accts];
    STMT_SECTIONS[kind === "balance" ? "balance" : "income"].forEach(([from, header, to, total]) => { const v = sum(from, to); if (!v) return; if (header) rows.push({ period, account: from, name: header, line_type: "header" }); rows.push({ period, account: to, name: total, line_type: "total", ...v }); });
    const zero = Object.fromEntries(F.map(f => [f, 0]));
    if (kind !== "balance") {
      const inc = sum("4000-00", "4999-99") || zero, exp = sum("5000-00", "9999-99") || zero;
      rows.push({ period, account: "9090-00", name: "NET INCOME", line_type: "total", ...Object.fromEntries(F.map(f => [f, inc[f] - exp[f]])) });
      if (kind === "income") rows.forEach(r => { if (r.line_type !== "header") { r.month_pct = inc.month_amount ? r.month_amount / inc.month_amount * 100 : 0; r.ytd_pct = inc.ytd_amount ? r.ytd_amount / inc.ytd_amount * 100 : 0; } });
    }
    rows.sort((a, b) => a.account.localeCompare(b.account)).forEach(r => out.push(r));
  });
  return out;
}
/* One property's month that was loaded only as ledger accounts (a trial balance, or a package loaded before the statement tables existed). */
function ledgerLines(id, period) {
  const { lines, totals } = FIN.summarize(FIN.rows("property", [id], period)), base = l => ({ property_id: id, period, account: l.account, name: l.name, line_type: "line" });
  const isBS = l => ["Assets", "Liabilities", "Equity"].includes(FIN.cls(l.account)), out = { balance: [], income: [] };
  lines.forEach(l => {
    const sign = /^[234]/.test(l.account) ? -1 : 1;
    if (isBS(l)) out.balance.push({ ...base(l), amount: sign * l.ending });
    else out.income.push({ ...base(l), month_amount: sign * l.period, ytd_amount: sign * l.ending });
  });
  // The upload left out Current Earnings. It is what makes the sheet balance; year-to-date net income isn't the
  // same number, because Yardi also carries earlier years there until they are closed.
  if (out.balance.length) out.balance.push({ ...base({ account: "3800-00", name: "Current Earnings" }), amount: totals.assets - totals.liabilities - totals.equity });
  return out;
}
/* Adds ledger-only months to the balance sheet and income statement rows of these properties. */
function addLedgerMonths(ids, d, each) {
  const have = Object.fromEntries(["balance", "income"].map(k => [k, new Set(d[k].map(r => r.property_id + "|" + r.period))]));
  ids.forEach(id => FIN.periods("property", [id]).forEach(period => {
    if (have.balance.has(id + "|" + period) && have.income.has(id + "|" + period)) return;
    const l = ledgerLines(id, period);
    ["balance", "income"].forEach(k => { if (l[k].length && !have[k].has(id + "|" + period)) each(k, l[k]); });
  }));
}

/* ---------- The three statements in tabs, for a property, an entity or a fund ----------
   opts: setup (notice above everything), action (button on the right), extra ({label, body}: a fourth tab),
   note(tab, months) (line above the statement), empty (what to do when a statement has nothing). */
function statementTabs(data, opts = {}) {
  const s = state.stmt || {}, tab = STMT_TABLES[s.tab] || (s.tab === "extra" && opts.extra) ? s.tab : "balance", totals = !!s.totals;
  const nav = `<div class="seg">${[["balance", "Balance Sheet"], ["income", "Income Statement"], ["monthly", "Trailing 12 Months"], ...(opts.extra ? [["extra", opts.extra.label]] : [])].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" onclick="setStmt('tab','${k}')">${l}</button>`).join("")}</div>`;
  const detail = tab === "extra" ? "" : `<div class="seg">${[[false, "Detail"], [true, "Totals only"]].map(([k, l]) => `<button class="${totals === k ? "on" : ""}" onclick="setStmt('totals',${k})">${l}</button>`).join("")}</div>`;
  const bar = picker => `${opts.setup || ""}<div class="toolbar">${nav}${picker}<div class="page-actions">${detail}${opts.action || ""}</div></div>`;
  const note = months => opts.note ? opts.note(tab, months) : "";
  const pick = (months, month) => select([...months].reverse().map(m => [m, fmtPeriod(m)]), month, "setStmt('month',this.value)");
  if (tab === "extra") {
    const months = stmtMonths([...data.balance, ...data.income]), month = months.includes(s.month) ? s.month : months[months.length - 1];
    return bar(months.length ? pick(months, month) : "") + opts.extra.body(month);
  }
  const rows = data[tab], months = stmtMonths(rows), books = [...new Set(rows.map(r => r.book).filter(Boolean))], book = data.book || books.join(", "), basis = book ? `${esc(book)} basis` : "";
  if (!months.length) return bar("") + `<div class="empty">${{ balance: "Balance Sheet", income: "Income Statement", monthly: "Trailing 12" }[tab]} not loaded yet.${opts.empty ? " " + opts.empty : ""}</div>`;

  if (tab === "monthly") {
    const years = [...new Set(months.map(m => m.slice(0, 4)))].reverse();
    const views = [["12", "Last 12 months"], ...years.map(y => [y, `Calendar year ${y}`]), ...(months.length > 12 ? [["all", `All ${months.length} months`]] : [])];
    const view = views.some(v => v[0] === s.range) ? s.range : "12";
    const show = view === "12" ? months.slice(-12) : view === "all" ? months : months.filter(m => m.startsWith(view));
    const lines = pivotMonths(rows, show), span = show.length > 1 ? `${fmtPeriod(show[0])} to ${fmtPeriod(show[show.length - 1])}` : fmtPeriod(show[0]);
    return bar(select(views, view, "setStmt('range',this.value)")) + note(show) + stmtCards(lines, r => r.total, `${show.length} month${show.length > 1 ? "s" : ""}`)
      + card(`${view === "12" ? "Trailing 12 Months" : "Monthly Statement"} · ${span}`, stmtTable([...show.map(m => fmtPeriod(m).replace(" ", "<br>")), "Total"], lines, r => show.map(m => acctCell(r.v[m] || 0)).join("") + acctCell(r.total, "tot"), totals, "wide"),
        `<span class="hint">${months.length} month${months.length > 1 ? "s" : ""} on file${basis ? " · " + basis : ""}</span>`);
  }
  const month = months.includes(s.month) ? s.month : months[months.length - 1], picker = pick(months, month);
  const lines = rows.filter(r => r.period === month).sort((a, b) => a.account.localeCompare(b.account)), hint = `<span class="hint">${basis}</span>`;
  if (tab === "balance") return bar(picker) + note([month]) + card(`Balance Sheet · ${fmtPeriod(month)}`, stmtTable(["Balance"], lines, r => acctCell(r.amount), totals), hint);
  const pct = v => `<td class="r hint">${v == null || v === "" ? "" : (+v).toFixed(1) + "%"}</td>`;
  return bar(picker) + note([month]) + stmtCards(lines, r => +r.ytd_amount || 0, "Year to date")
    + card(`Income Statement · ${fmtPeriod(month)}`, stmtTable([fmtPeriod(month), "%", "Year to date", "%"], lines, r => acctCell(r.month_amount) + pct(r.month_pct) + acctCell(r.ytd_amount) + pct(r.ytd_pct), totals), hint);
}
const stmtSetupNote = () => STMT.missing && AUTH.isAdmin() ? `<div class="notice bad mb">The statement tables aren't in the database yet. Run <b>supabase/property_statements.sql</b> in the Supabase SQL Editor, then reload this page.</div>` : "";
function propertyFinancialsTab(id) {
  const d = STMT.view(id), admin = AUTH.isAdmin();
  const upload = admin ? `<label class="btn gold">+ Add month<input type="file" accept=".xlsx,.xls,.xlsm" style="display:none" onchange="addStatementMonth(this.files)"></label>` : "";
  const setup = stmtSetupNote();
  if (!d.balance && !STMT.missing && !d.error) return `<div class="empty">Loading statements…</div>`;
  if (d.error && !d.balance) return `<div class="notice bad">Couldn't load the statements: ${esc(d.error)}</div>`;
  const data = { balance: [...(d.balance || [])], income: [...(d.income || [])], monthly: d.monthly || [] };
  addLedgerMonths([id], { balance: d.balance || [], income: d.income || [] }, (k, lines) => data[k].push(...layoutStatement(k, lines)));
  if (!(data.balance.length + data.income.length + data.monthly.length)) return `${setup}<div class="empty">No financial statements yet.${admin ? ` Add this property's Yardi financial package to load its Balance Sheet, Income Statement and Trailing 12.<div style="margin-top:14px">${upload}</div>` : ""}</div>`;
  return statementTabs(data, { setup, action: upload, empty: admin ? "Use + Add month to load this property's Yardi financial package." : "" });
}

/* ---------- Roll-up: property to entity to fund ----------
   Adds the statements of every property under an entity or fund. Each property counts once and in full: no
   ownership % is applied and balances between LLCs are not eliminated. */
function rollupFinancials(props, showEntity) {
  const ids = props.map(p => p.id), d = STMT.viewMany(ids);
  if (!props.length) return `<div class="empty">No properties here yet.</div>`;
  if (!d.balance && !STMT.missing && !d.error) return `<div class="empty">Loading statements…</div>`;
  if (d.error && !d.balance) return `<div class="notice bad">Couldn't load the statements: ${esc(d.error)}</div>`;
  const raw = { balance: [...(d.balance || [])], income: [...(d.income || [])], monthly: d.monthly || [] };
  addLedgerMonths(ids, { balance: raw.balance.slice(), income: raw.income.slice() }, (k, lines) => raw[k].push(...lines));
  if (!(raw.balance.length + raw.income.length + raw.monthly.length)) return `${stmtSetupNote()}<div class="empty">None of these ${num(props.length)} properties has financial statements yet. Load them on each property's Financials tab or on Data Uploads and they add up here.</div>`;
  const books = [...new Set([...raw.balance, ...raw.income, ...raw.monthly].map(r => r.book).filter(Boolean))];
  const data = { book: books.join(" and ") }; for (const k in STMT_AMOUNTS) data[k] = layoutStatement(k, raw[k]);
  const on = {}; for (const k in STMT_AMOUNTS) { on[k] = new Map(); raw[k].forEach(r => { if (!on[k].has(r.period)) on[k].set(r.period, new Set()); on[k].get(r.period).add(r.property_id); }); }
  const expected = props.filter(p => p.status !== "Sold" || Object.values(on).some(m => [...m.values()].some(x => x.has(p.id)))).length;
  const note = (tab, months) => {
    const n = months.map(m => on[tab].get(m)?.size || 0), lo = Math.min(...n), hi = Math.max(...n);
    const what = lo === hi ? `${hi} of ${expected} properties` : `between ${lo} and ${hi} of ${expected} properties, depending on the month`;
    return `<div class="notice ${lo === expected ? "ok" : ""} mb">Adds up ${what}${months.length === 1 ? ` with financials for ${fmtPeriod(months[0])}` : ""}. <span class="link" onclick="setStmt('tab','extra')">See each property</span>${books.length > 1 ? `<br><b>Some properties are on a Cash basis and others on Accrual, so these totals mix the two.</b>` : ""}</div>`;
  };
  return statementTabs(data, { setup: stmtSetupNote(), note, extra: { label: "By Property", body: month => rollupByProperty(props, raw, month, showEntity) }, empty: "Load the Yardi financial package on each property." });
}
function rollupByProperty(props, raw, month, showEntity) {
  const val = new Map(props.map(p => [p.id, { p, Income: 0, "Operating Expenses": 0, "Other Expenses": 0, Assets: 0 }]));
  raw.income.forEach(r => { if (r.period !== month) return; const x = val.get(r.property_id); x.hasI = true; if (r.line_type === "line") x[FIN.cls(r.account)] += +r.ytd_amount || 0; });
  raw.balance.forEach(r => { if (r.period !== month) return; const x = val.get(r.property_id); x.hasB = true; if (r.line_type === "line" && FIN.cls(r.account) === "Assets") x.Assets += +r.amount || 0; });
  const rows = [...val.values()].filter(x => x.hasI || x.hasB || x.p.status !== "Sold").map(x => ({ ...x, id: x.p.id, noi: x.Income - x["Operating Expenses"], net: x.Income - x["Operating Expenses"] - x["Other Expenses"] }))
    .sort((a, b) => (b.hasI || b.hasB ? 1 : 0) - (a.hasI || a.hasB ? 1 : 0) || a.p.name.localeCompare(b.p.name));
  const col = (h, has, f) => ({ h, cls: "r", r: x => x[has] ? `<span style="${f(x) < 0 ? "color:var(--bad)" : ""}">${money(f(x))}</span>` : "—", sum: rows.reduce((s, x) => s + (x[has] ? f(x) : 0), 0) });
  const nums = [col("Income YTD", "hasI", x => x.Income), col("Operating Expenses YTD", "hasI", x => x["Operating Expenses"]), col("NOI YTD", "hasI", x => x.noi), col("Interest & Other YTD", "hasI", x => x["Other Expenses"]), col("Net Income YTD", "hasI", x => x.net), col("Total Assets", "hasB", x => x.Assets)];
  const cols = [{ h: "Property", r: x => `<b>${esc(x.p.name)}</b><div class="hint">${esc(x.p.code || "")}</div>` }, ...(showEntity ? [{ h: "Entity", r: x => esc(REL.entityOf(x.p)?.name || "—") }] : []),
    { h: "Financials", r: x => x.hasI || x.hasB ? `<span class="badge b-ok">Loaded</span>` : `<span class="badge b-gray">Not loaded</span>` }, ...nums];
  return card(`By Property · ${fmtPeriod(month)}`, table(cols, rows, "property", x => x.id, { Property: "Total", ...Object.fromEntries(nums.map(c => [c.h, money(c.sum)])) }));
}
/* "+ Add month" on a property opens the normal upload check on Data Uploads. */
async function addStatementMonth(files) {
  if (!files?.length) return;
  const propertyId = state.full?.id;
  await handleUpload([...files]);
  if (!UP) return;   // the file couldn't be read; the message is already on screen
  UP.fromProperty = propertyId;
  setState({ page: "uploads", full: null, preview: null });
}
