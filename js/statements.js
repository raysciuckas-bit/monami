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
    delete this.cache[propertyId];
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
    this.cache = {};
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
/* Months loaded only as ledger accounts (a trial balance, or a package loaded before the statement
   tables existed) are laid out as a Balance Sheet and Income Statement, so every property uses the same tabs. */
function withLedgerMonths(id, d) {
  const out = { balance: [...(d.balance || [])], income: [...(d.income || [])], monthly: d.monthly || [] };
  const hasB = new Set(out.balance.map(r => r.period)), hasI = new Set(out.income.map(r => r.period));
  FIN.periods("property", [id]).forEach(period => {
    const { grp, totals: T } = FIN.summarize(FIN.rows("property", [id], period)); let n = 0;
    const row = (account, name, line_type, v) => ({ period, account, name, line_type, sort: String(n++).padStart(4, "0"), ...v });
    const sections = (list, val) => list.flatMap(([cls, sign, total, extra = []]) => { const g = grp(cls); return g.length + extra.length ? [row("", cls === "Other Expenses" ? "INTEREST & OTHER" : cls.toUpperCase(), "header", {}), ...g.map(l => row(l.account, l.name, "line", val(l, sign))), ...extra.map(e => row(...e)), row("", ...total)] : []; });
    if (!hasB.has(period) && ["Assets", "Liabilities", "Equity"].some(c => grp(c).length)) {
      const amt = v => ({ amount: v });
      out.balance.push(...sections([["Assets", 1, ["TOTAL ASSETS", "total", amt(T.assets)]], ["Liabilities", -1, ["TOTAL LIABILITIES", "total", amt(T.liabilities)]],
        ["Equity", -1, ["TOTAL CAPITAL", "total", amt(T.equity + T.netYTD)], [["", "Current Earnings", "line", amt(T.netYTD)]]]], (l, s) => amt(s * l.ending)),
        row("", "TOTAL LIABILITIES AND CAPITAL", "total", amt(T.liabilities + T.equity + T.netYTD)));
    }
    if (!hasI.has(period) && ["Income", "Operating Expenses", "Other Expenses"].some(c => grp(c).length)) {
      const pct = (v, of) => of ? v / of * 100 : 0, amt = (m, y) => ({ month_amount: m, month_pct: pct(m, T.incomeMTD), ytd_amount: y, ytd_pct: pct(y, T.incomeYTD) });
      out.income.push(...sections([["Income", -1, ["TOTAL INCOME", "total", amt(T.incomeMTD, T.incomeYTD)]], ["Operating Expenses", 1, ["TOTAL OPERATING EXPENSES", "total", amt(T.opexMTD, T.opexYTD)]],
        ["Other Expenses", 1, ["TOTAL INTEREST & OTHER", "total", amt(T.otherMTD, T.otherYTD)]]], (l, s) => amt(s * l.period, s * l.ending)),
        row("", "NET INCOME", "total", amt(T.netMTD, T.netYTD)));
    }
  });
  return out;
}
function propertyFinancialsTab(id) {
  const d = STMT.view(id), admin = AUTH.isAdmin(), s = state.stmt || {};
  const upload = admin ? `<label class="btn gold">+ Add month<input type="file" accept=".xlsx,.xls,.xlsm" style="display:none" onchange="addStatementMonth(this.files)"></label>` : "";
  const setup = STMT.missing && admin ? `<div class="notice bad mb">The statement tables aren't in the database yet. Run <b>supabase/property_statements.sql</b> in the Supabase SQL Editor, then reload this page.</div>` : "";
  if (!d.balance && !STMT.missing && !d.error) return `<div class="empty">Loading statements…</div>`;
  if (d.error && !d.balance) return `<div class="notice bad">Couldn't load the statements: ${esc(d.error)}</div>`;
  const data = withLedgerMonths(id, d);
  if (!(data.balance.length + data.income.length + data.monthly.length)) return `${setup}<div class="empty">No financial statements yet.${admin ? ` Add this property's Yardi financial package to load its Balance Sheet, Income Statement and Trailing 12.<div style="margin-top:14px">${upload}</div>` : ""}</div>`;
  const tab = STMT_TABLES[s.tab] ? s.tab : "balance", totals = !!s.totals, rows = data[tab], months = stmtMonths(rows);
  const nav = `<div class="seg">${[["balance", "Balance Sheet"], ["income", "Income Statement"], ["monthly", "Trailing 12 Months"]].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" onclick="setStmt('tab','${k}')">${l}</button>`).join("")}</div>`;
  const detail = `<div class="seg">${[[false, "Detail"], [true, "Totals only"]].map(([k, l]) => `<button class="${totals === k ? "on" : ""}" onclick="setStmt('totals',${k})">${l}</button>`).join("")}</div>`;
  const bar = picker => `${setup}<div class="toolbar">${nav}${picker}<div class="page-actions">${detail}${upload}</div></div>`;
  const book = rows.find(r => r.book)?.book, basis = book ? ` · ${esc(book)} basis` : "";
  if (!months.length) return bar("") + `<div class="empty">${{ balance: "Balance Sheet", income: "Income Statement", monthly: "Trailing 12" }[tab]} not loaded yet.${admin ? " Use + Add month to load this property's Yardi financial package." : ""}</div>`;

  if (tab === "monthly") {
    const years = [...new Set(months.map(m => m.slice(0, 4)))].reverse();
    const views = [["12", "Last 12 months"], ...years.map(y => [y, `Calendar year ${y}`]), ...(months.length > 12 ? [["all", `All ${months.length} months`]] : [])];
    const view = views.some(v => v[0] === s.range) ? s.range : "12";
    const show = view === "12" ? months.slice(-12) : view === "all" ? months : months.filter(m => m.startsWith(view));
    const lines = pivotMonths(rows, show), span = show.length > 1 ? `${fmtPeriod(show[0])} to ${fmtPeriod(show[show.length - 1])}` : fmtPeriod(show[0]);
    return bar(select(views, view, "setStmt('range',this.value)")) + stmtCards(lines, r => r.total, `${show.length} month${show.length > 1 ? "s" : ""}`)
      + card(`${view === "12" ? "Trailing 12 Months" : "Monthly Statement"} · ${span}`, stmtTable([...show.map(m => fmtPeriod(m).replace(" ", "<br>")), "Total"], lines, r => show.map(m => acctCell(r.v[m] || 0)).join("") + acctCell(r.total, "tot"), totals, "wide"),
        `<span class="hint">${months.length} month${months.length > 1 ? "s" : ""} on file${basis}</span>`);
  }
  const month = months.includes(s.month) ? s.month : months[months.length - 1];
  const picker = select([...months].reverse().map(m => [m, fmtPeriod(m)]), month, "setStmt('month',this.value)");
  const lines = rows.filter(r => r.period === month).sort((a, b) => (a.sort || a.account).localeCompare(b.sort || b.account)), hint = `<span class="hint">${esc(book || "")}${book ? " basis" : ""}</span>`;
  if (tab === "balance") return bar(picker) + card(`Balance Sheet · ${fmtPeriod(month)}`, stmtTable(["Balance"], lines, r => acctCell(r.amount), totals), hint);
  const pct = v => `<td class="r hint">${v == null || v === "" ? "" : (+v).toFixed(1) + "%"}</td>`;
  return bar(picker) + stmtCards(lines, r => +r.ytd_amount || 0, "Year to date")
    + card(`Income Statement · ${fmtPeriod(month)}`, stmtTable([fmtPeriod(month), "%", "Year to date", "%"], lines, r => acctCell(r.month_amount) + pct(r.month_pct) + acctCell(r.ytd_amount) + pct(r.ytd_pct), totals), hint);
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
