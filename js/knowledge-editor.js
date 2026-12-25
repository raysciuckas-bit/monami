/* =====================================================================
   Knowledge Center edit screen: step numbering and tables.
   A small bar under the edit buttons shows the options for whatever the
   cursor is in: steps or a table.
   ===================================================================== */
const kcBox = () => document.getElementById("kc-write");
const kcEl = n => n?.nodeType === 1 ? n : n?.parentElement;
const kcCursor = () => { const r = kcRange(); return r ? kcEl(r.startContainer) : null; };
/* Changes the page without losing the cursor. */
function kcKeep(change) {
  const s = getSelection(), at = s.rangeCount ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
  change();
  if (at && kcBox().contains(at[0]) && kcBox().contains(at[2])) try { s.setBaseAndExtent(...at); } catch { /* moved text: the browser picks the spot */ }
  kcBar();
}
function kcCaretIn(el) { getSelection().collapse(el, 0); kcBox().focus(); kcBar(); }

/* ---------------- Steps ----------------
   A list marked data-cont carries on from the list before it, whatever paragraphs, pictures or
   boxes sit between them. Its start number is worked out again whenever the text changes.  */
let KC_LISTS = new WeakMap();   // numbered lists already seen -> their first step
const kcSteps = () => [...kcBox().querySelectorAll("ol")].filter(o => !o.parentElement.closest("li") && !o.getAttribute("type") && !o.closest("td,th"));
function kcRenumber(fresh) {   // fresh: lists that just appeared carry on by themselves
  let prev = null;
  kcSteps().forEach(o => {
    const first = o.querySelector(":scope > li"), isNew = KC_LISTS.get(o) !== first;
    if (fresh && isNew && prev && !o.dataset.restart && !kcHeadingBetween(prev, o)) o.dataset.cont = "1";
    KC_LISTS.set(o, first);
    if (!prev && o.dataset.cont) { delete o.dataset.cont; o.removeAttribute("start"); }
    if (o.dataset.cont) o.start = prev.start + prev.querySelectorAll(":scope > li").length;
    prev = o;
  });
}
function kcHeadingBetween(a, b) {
  return [...kcBox().querySelectorAll("h2,h3")].some(h => a.compareDocumentPosition(h) & 4 && h.compareDocumentPosition(b) & 4);
}
/* The browser puts new lists inside the paragraph they came from, and leaves a step turned back
   into text loose beside them. Lists move out to the page and loose text becomes a paragraph. */
function kcWrapLoose() {
  const inline = n => n && (n.nodeType === 3 ? n.data.trim() : /^(B|STRONG|I|EM|U|A|SPAN|IMG)$/.test(n.tagName));
  kcKeep(() => {
    kcBox().querySelectorAll(":scope > p").forEach(p => { if (p.querySelector(":scope > ol, :scope > ul")) p.replaceWith(...p.childNodes); });
    for (let n = kcBox().firstChild; n; n = n.nextSibling) {
      if (!inline(n)) continue;
      const p = document.createElement("p"); n.before(p);
      while (inline(p.nextSibling)) p.append(p.nextSibling);
      if (p.nextSibling?.nodeName === "BR") p.nextSibling.remove();
      n = p;
    }
  });
}
const kcCursorSteps = () => { let li = null; for (let e = kcCursor()?.closest("li"); e && kcBox().contains(e); e = e.parentElement.closest("li")) li = e; const ol = li?.parentElement; return ol?.tagName === "OL" && kcSteps().includes(ol) ? { li, ol } : null; };
/* The step with the cursor becomes 1; the ones after it follow. */
function kcRestart() {
  const at = kcCursorSteps(); if (!at) return;
  kcKeep(() => {
    let ol = at.ol;
    if (at.li.previousElementSibling) {
      const rest = document.createElement("ol"); let n = at.li;
      while (n) { const next = n.nextSibling; rest.append(n); n = next; }
      ol.after(rest); ol = rest;
    }
    delete ol.dataset.cont; ol.removeAttribute("start"); ol.dataset.restart = "1"; kcRenumber();
  });
}
function kcContinue() {
  const at = kcCursorSteps(); if (!at) return;
  if (kcSteps()[0] === at.ol) return toast("There are no steps before this one");
  kcKeep(() => { delete at.ol.dataset.restart; at.ol.dataset.cont = "1"; kcRenumber(); });
}
/* Tab makes a step a sub-step of the one above; Shift+Tab brings it back. */
function kcIndent(back) {
  const li = kcCursor()?.closest("li"); if (!li || !kcBox().contains(li)) return;
  const list = li.parentElement, up = list.parentElement?.closest("li");
  kcKeep(() => {
    if (!back) {
      const prev = li.previousElementSibling; if (prev?.tagName !== "LI") return;
      let sub = prev.lastElementChild; if (!sub || !/^[OU]L$/.test(sub.tagName)) prev.append(sub = document.createElement(list.tagName));
      sub.append(li);
    } else if (up && kcBox().contains(up)) {
      const rest = []; for (let n = li.nextElementSibling; n; n = n.nextElementSibling) rest.push(n);
      if (rest.length) { let sub = li.lastElementChild; if (!sub || !/^[OU]L$/.test(sub.tagName)) li.append(sub = document.createElement(list.tagName)); sub.append(...rest); }
      up.after(li); if (!list.children.length) list.remove();
    }
    kcRenumber();
  });
}

/* ---------------- Tables ----------------
   Tables from Word can have merged cells, so rows and columns are worked out on a grid
   where a merged cell fills every place it covers.                                    */
function kcGrid(table) {
  const g = [...table.rows].map(() => []);
  [...table.rows].forEach((tr, r) => { let c = 0; [...tr.cells].forEach(cell => { while (g[r][c]) c++; for (let y = 0; y < cell.rowSpan && g[r + y]; y++) for (let x = 0; x < cell.colSpan; x++) g[r + y][c + x] = cell; c += cell.colSpan; }); });
  return g;
}
const kcCols = g => Math.max(...g.map(r => r.length));
function kcCell() {
  const cell = kcCursor()?.closest("td,th"); if (!cell || !kcBox().contains(cell)) return null;
  const table = cell.closest("table"), g = kcGrid(table), r = cell.parentElement.rowIndex;
  return { cell, table, g, r, c: g[r].indexOf(cell) };
}
const kcNewCell = tag => { const c = document.createElement(tag); c.innerHTML = "<br>"; return c; };
const kcSetSpan = (cell, k, n) => n > 1 ? cell.setAttribute(k, n) : cell.removeAttribute(k);
function kcInsertTable() {
  const n = (id, max) => Math.min(max, Math.max(1, parseInt(document.getElementById(id).value, 10) || 1)), rows = n("kc-t-rows", 50), cols = n("kc-t-cols", 10), head = document.getElementById("kc-t-head").checked;
  const table = document.createElement("table"), body = table.createTBody();
  for (let r = 0; r < rows; r++) { const tr = body.insertRow(); for (let c = 0; c < cols; c++) tr.append(kcNewCell(head && !r ? "th" : "td")); }
  const box = kcBox(), at = KC_AT && box.contains(KC_AT.commonAncestorContainer) ? kcEl(KC_AT.endContainer) : null;
  // In a step the table goes inside the step; otherwise it goes after the paragraph with the cursor.
  const outer = at?.closest("table"), li = !outer && at?.closest("li");
  if (outer && box.contains(outer)) outer.after(table);
  else if (li && box.contains(li)) { const sub = [...li.children].find(x => /^[OU]L$/.test(x.tagName)); sub ? sub.before(table) : li.append(table); }
  else {
    const home = at?.closest("[data-callout]") || box; let block = at && at !== home ? at : null;
    while (block && block.parentElement !== home) block = block.parentElement;
    block ? block.after(table) : box.append(table);
    if (block?.tagName === "P" && !block.textContent.trim() && !block.querySelector("img")) block.remove();
  }
  KC_BAR = ""; kcTail(); kcCaretIn(table.rows[0].cells[0]);
}
function kcRow(below) {
  const t = kcCell(); if (!t) return;
  const at = below ? t.r + t.cell.rowSpan : t.r, cols = kcCols(t.g), tr = document.createElement("tr"), grown = new Set();
  kcKeep(() => {
    for (let c = 0; c < cols; c++) {
      const above = t.g[at - 1]?.[c], here = t.g[at]?.[c];
      if (above && above === here) { if (!grown.has(above)) { grown.add(above); above.rowSpan++; } }
      else tr.append(kcNewCell("td"));
    }
    const ref = t.table.rows[at]; ref ? ref.before(tr) : t.table.rows[t.table.rows.length - 1].after(tr);
  });
  if (tr.cells.length) kcCaretIn(tr.cells[Math.min(t.c, tr.cells.length - 1)]);
}
function kcCol(right) {
  const t = kcCell(); if (!t) return;
  const cols = kcCols(t.g); if (cols >= 20) return toast("A table can have up to 20 columns");
  const at = right ? t.c + t.cell.colSpan : t.c, w = kcWidths(t.table), grown = new Set(); let mine = null;
  kcKeep(() => {
    t.g.forEach((row, r) => {
      const left = row[at - 1], here = row[at];
      if (left && left === here) { if (!grown.has(left)) { grown.add(left); left.colSpan++; } return; }
      const cell = kcNewCell(t.table.rows[r].cells[0]?.tagName === "TH" && [...t.table.rows[r].cells].every(x => x.tagName === "TH") ? "th" : "td");
      if (r === t.r) mine = cell;
      // Before the next cell that starts in this row, or at the end of it.
      let ref = null; for (let c = at; c < row.length && !ref; c++) if (row[c]?.parentElement === t.table.rows[r]) ref = row[c];
      ref ? ref.before(cell) : t.table.rows[r].append(cell);
    });
    if (w) { w.splice(at, 0, 100 / (cols + 1)); kcSetWidths(t.table, w); }
  });
  if (mine) kcCaretIn(mine);
}
function kcDelRow() {
  const t = kcCell(); if (!t) return;
  if (t.table.rows.length === 1) return kcDelTable();
  const row = t.table.rows[t.r], done = new Set();
  t.g[t.r].forEach((cell, c) => {
    if (!cell || done.has(cell)) return; done.add(cell);
    if (cell.rowSpan < 2) return;
    kcSetSpan(cell, "rowspan", cell.rowSpan - 1);
    if (cell.parentElement !== row) return;
    const below = t.table.rows[t.r + 1]; let ref = null;   // a merged cell that starts here moves down a row
    for (let x = c + cell.colSpan; x < t.g[t.r + 1].length && !ref; x++) if (t.g[t.r + 1][x]?.parentElement === below) ref = t.g[t.r + 1][x];
    ref ? ref.before(cell) : below.append(cell);
  });
  row.remove(); kcCaretIn(kcGrid(t.table)[Math.min(t.r, t.table.rows.length - 1)].find(Boolean));
}
function kcDelCol() {
  const t = kcCell(); if (!t) return;
  const cols = kcCols(t.g); if (cols === 1) return kcDelTable();
  const w = kcWidths(t.table), done = new Set();
  t.g.forEach(row => { const cell = row[t.c]; if (!cell || done.has(cell)) return; done.add(cell); cell.colSpan > 1 ? kcSetSpan(cell, "colspan", cell.colSpan - 1) : cell.remove(); });
  [...t.table.rows].forEach(tr => { if (!tr.cells.length) tr.remove(); });
  if (w) { w.splice(t.c, 1); kcSetWidths(t.table, w); }
  const g = kcGrid(t.table); kcCaretIn((g[Math.min(t.r, g.length - 1)] || []).filter(Boolean)[Math.min(t.c, cols - 2)] || t.table.rows[0].cells[0]);
}
function kcDelTable() {
  const t = kcCell(); if (!t || (t.table.textContent.trim() && !confirm("Delete this table and everything in it?"))) return;
  const p = document.createElement("p"); p.innerHTML = "<br>"; t.table.replaceWith(p); kcCaretIn(p);
}
function kcHeadRow() {
  const t = kcCell(); if (!t) return;
  const cells = [...t.table.rows[0].cells], tag = cells.every(c => c.tagName === "TH") ? "td" : "th";
  kcKeep(() => cells.forEach(c => { const n = document.createElement(tag); ["colspan", "rowspan"].forEach(k => c.hasAttribute(k) && n.setAttribute(k, c.getAttribute(k))); n.append(...c.childNodes); c.replaceWith(n); }));
}
/* Column widths are kept as percentages, so a table always fits the page. */
function kcWidths(table) {
  const w = [...table.querySelectorAll(":scope > colgroup > col")].map(c => parseFloat(c.style.width));
  return w.length === kcCols(kcGrid(table)) && w.every(x => x > 0) ? w : null;
}
function kcSetWidths(table, w) {
  const sum = w.reduce((a, b) => a + b, 0); table.querySelector(":scope > colgroup")?.remove();
  const g = document.createElement("colgroup"); w.forEach(x => { const c = document.createElement("col"); c.style.width = (x / sum * 100).toFixed(2) + "%"; g.append(c); }); table.prepend(g);
}
function kcMeasure(table) {   // widths on screen now, in pixels
  const g = kcGrid(table), n = kcCols(g), box = table.getBoundingClientRect(), edge = Array(n + 1).fill(null); edge[0] = box.left; edge[n] = box.right;
  g.forEach(row => row.forEach((cell, c) => { if (cell && row[c - 1] !== cell) edge[c] ??= cell.getBoundingClientRect().left; }));
  for (let c = 1; c < n; c++) if (edge[c] == null) { let e = c; while (edge[e] == null) e++; edge[c] = edge[c - 1] + (edge[e] - edge[c - 1]) / (e - c + 1); }
  return edge.slice(1).map((x, i) => x - edge[i]);
}
/* The line between two columns under the mouse: {table, col to its left}. */
function kcEdge(e) {
  const cell = e.target.closest?.("td,th"); if (!cell || !kcBox().contains(cell)) return null;
  const b = cell.getBoundingClientRect(), table = cell.closest("table"), row = kcGrid(table)[cell.parentElement.rowIndex], c = row.indexOf(cell);
  if (b.right - e.clientX < 6 && c + cell.colSpan < row.length) return { table, col: c + cell.colSpan - 1 };
  if (e.clientX - b.left < 6 && c > 0) return { table, col: c - 1 };
  return null;
}
function kcDragColumn(e) {
  const at = kcEdge(e); if (!at || e.button) return;
  e.preventDefault(); const w = kcMeasure(at.table), x0 = e.clientX, a = w[at.col], b = w[at.col + 1], min = Math.min(40, a, b);
  const move = m => { const d = Math.max(min - a, Math.min(b - min, m.clientX - x0)); const now = [...w]; now[at.col] = a + d; now[at.col + 1] = b - d; kcSetWidths(at.table, now); };
  const up = () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); };
  document.addEventListener("mousemove", move); document.addEventListener("mouseup", up);
}
/* Tab moves through the cells and adds a row after the last one. */
function kcTabCell(back) {
  const t = kcCell(), cells = [...t.table.querySelectorAll("td,th")].filter(c => c.closest("table") === t.table), next = cells[cells.indexOf(t.cell) + (back ? -1 : 1)];
  if (next) kcCaretIn(next); else if (!back) { kcRow(true); const last = t.table.rows[t.table.rows.length - 1]; if (last.cells[0]) kcCaretIn(last.cells[0]); }
}

/* ---------------- The options bar ---------------- */
let KC_BAR = "";   // "insert" while choosing the size of a new table
function kcAskTable() { KC_AT = kcRange()?.cloneRange() || null; KC_BAR = KC_BAR === "insert" ? "" : "insert"; kcBar(); document.getElementById("kc-t-rows")?.select(); }
function kcBar() {
  const bar = document.getElementById("kc-bar"); if (!bar) return;
  const cell = KC_BAR ? null : kcCursor()?.closest("td,th"), kind = KC_BAR || (cell && kcBox().contains(cell) ? "table" : kcCursorSteps() ? "steps" : "");
  if (bar.dataset.kind === kind) return;
  const b = (label, fn, title = "") => `<button type="button" title="${title}" onclick="${fn}">${label}</button>`;
  bar.dataset.kind = kind; bar.hidden = !kind;
  bar.innerHTML = kind === "insert" ? `<b>New table</b><label>Rows <input id="kc-t-rows" type="number" min="1" max="50" value="3"></label><label>Columns <input id="kc-t-cols" type="number" min="1" max="10" value="3"></label><label><input id="kc-t-head" type="checkbox" checked> Header row</label>${b("Insert table", "kcInsertTable()")}${b("Cancel", "KC_BAR='';kcBar()")}`
    : kind === "table" ? `<b>Table</b>${b("+ Row above", "kcRow()")}${b("+ Row below", "kcRow(true)")}${b("+ Column left", "kcCol()")}${b("+ Column right", "kcCol(true)")}<span class="kc-sep"></span>${b("Delete row", "kcDelRow()")}${b("Delete column", "kcDelCol()")}${b("Delete table", "kcDelTable()")}<span class="kc-sep"></span>${b("Header row", "kcHeadRow()", "Turn the header look of the first row on or off")}<span class="hint">Drag a line between columns to change their width</span>`
    : kind === "steps" ? `<b>Steps</b>${b("Continue numbering", "kcContinue()", "Carry on from the steps above")}${b("Restart at 1", "kcRestart()", "Start again at 1 from this step")}<span class="hint">Tab makes a sub-step, Shift+Tab brings it back</span>` : "";
}
document.addEventListener("selectionchange", () => { if (kcBox() && kcRange()) { if (KC_BAR && document.activeElement === kcBox()) KC_BAR = ""; kcBar(); } });

/* Called once when the edit screen opens. */
function kcEditorReady() {
  const box = kcBox(); KC_LISTS = new WeakMap(); KC_BAR = ""; kcRenumber();
  box.addEventListener("input", e => kcRenumber(/^(insertOrderedList|insertParagraph|formatOutdent)$/.test(e.inputType)));
  box.addEventListener("mousemove", e => { if (!e.buttons) box.classList.toggle("col-edge", !!kcEdge(e)); });
  box.addEventListener("mousedown", kcDragColumn);
  box.addEventListener("keydown", e => {
    if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
    const li = kcCursor()?.closest("li"), cell = kcCursor()?.closest("td,th");
    if (cell && box.contains(cell) && !(li && cell.contains(li))) { e.preventDefault(); kcTabCell(e.shiftKey); }
    else if (li && box.contains(li)) { e.preventDefault(); kcIndent(e.shiftKey); }
  });
  document.getElementById("kc-bar").addEventListener("keydown", e => { if (e.key === "Enter" && KC_BAR && e.target.tagName === "INPUT") { e.preventDefault(); kcInsertTable(); } });
}
