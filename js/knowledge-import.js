/* =====================================================================
   Knowledge Center: turns an uploaded Word (.docx) or PDF file into text
   for the edit screen. Returns {html, images:[{id, blob}], notes:[...]}.
   The readers are only downloaded the first time someone uploads a file.
   ===================================================================== */
const KC_MAMMOTH = "https://cdn.jsdelivr.net/npm/mammoth@1.13.1/mammoth.browser.min.js";
const KC_PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";

function kcLoadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error("The file reader couldn't be downloaded")); }; document.head.appendChild(s); });
}
async function kcReadWord(file) {
  if (!window.mammoth) await kcLoadScript(KC_MAMMOTH);
  const images = []; let skipped = 0;
  const out = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
    convertImage: mammoth.images.imgElement(async img => {
      if (!/^image\/(png|jpe?g|gif|webp)$/i.test(img.contentType)) { skipped++; return { src: "" }; }   // e.g. Windows metafiles, which browsers can't show
      const id = uid("img"); images.push({ id, blob: new Blob([await img.readAsArrayBuffer()], { type: img.contentType }) });
      return { src: "", "data-file": id };
    }),
  });
  return { html: await kcWordSteps(file, out.value), images, notes: skipped ? [`${plural(skipped, "picture", "pictures")} couldn't be brought in. The original file is attached.`] : [] };
}

/* Word can carry a numbered list on after a paragraph or picture, which the reader above drops.
   Each list item is matched to its paragraph in the file; the same list number means it carries on. */
async function kcWordSteps(file, html) {
  try {
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const xml = new DOMParser().parseFromString(await (await JSZip.loadAsync(file)).file("word/document.xml").async("string"), "application/xml");
    const val = (p, k) => p.getElementsByTagNameNS(W, k)[0]?.getAttributeNS(W, "val");
    const nums = [...xml.getElementsByTagNameNS(W, "p")].map(p => { const n = p.getElementsByTagNameNS(W, "numPr")[0]; return n && { id: val(n, "numId"), level: val(n, "ilvl") || "0" }; }).filter(n => n && n.id !== "0" && n.id && n.level === "0").map(n => n.id);
    const doc = new DOMParser().parseFromString(html, "text/html"), items = [...doc.querySelectorAll("li")].filter(li => !li.parentElement.closest("li"));
    if (items.length !== nums.length) return html;   // can't be matched up safely, so leave the lists as they came
    let prev = null;
    items.forEach((li, i) => {
      const ol = li.parentElement; if (ol.tagName !== "OL" || ol.closest("td,th") || li.previousElementSibling) return;
      if (prev && prev.id === nums[i]) { ol.setAttribute("data-cont", "1"); ol.setAttribute("start", prev.next); }
      prev = { id: nums[i], next: (parseInt(ol.getAttribute("start"), 10) || 1) + ol.children.length };
    });
    return doc.body.innerHTML;
  } catch (e) { console.warn("Step numbering not read from the Word file", e); return html; }
}

/* A PDF has no headings, lists or paragraphs, only text at positions on a page.
   They are worked out here from text size, bold fonts, indents and line spacing. */
async function kcReadPdf(file) {
  const lib = await import(KC_PDFJS + "pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = KC_PDFJS + "pdf.worker.min.mjs";
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = []; let pictures = false;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), ops = await page.getOperatorList(), text = await page.getTextContent();
    if (ops.fnArray.some(f => f === lib.OPS.paintImageXObject || f === lib.OPS.paintInlineImageXObject)) pictures = true;
    const isBold = f => { try { return /bold|black|heavy/i.test(page.commonObjs.get(f).name || ""); } catch { return false; } };
    pages.push(kcPdfLines(text.items, isBold, page.view));
    page.cleanup();
  }
  await doc.destroy();
  const html = kcPdfHtml(kcDropRepeats(pages));
  if (kcText(html).length < 20) return { html: "", images: [], notes: ["This PDF looks like a scan, so there is no text to edit. Readers will see the PDF itself. You can also type the steps here."] };
  return { html, images: [], notes: ["Check the headings and steps below: a PDF doesn't store them, so they are worked out from its layout. Tables come in as plain lines" + (pictures ? ", and pictures aren't brought in" : "") + ". The original file is attached."] };
}
/* Joins the pieces of text that share a baseline into lines. */
function kcPdfLines(items, isBold, view) {
  const lines = []; let cur = null;
  for (const it of items) {
    if (!it.str || !it.str.trim()) { if (cur && it.str) cur.text += " "; continue; }
    const [, , c, d, x, y] = it.transform, size = Math.hypot(c, d) || it.height || 10, bold = isBold(it.fontName);
    if (!cur || Math.abs(y - cur.y) > size * .5 || x < cur.x - 1) { cur = { x, y, size, right: x, text: "", bold: true, first: null, edge: y < view[1] + (view[3] - view[1]) * .1 || y > view[3] - (view[3] - view[1]) * .1 }; lines.push(cur); }
    else {
      if (cur.next == null) cur.next = x;   // where the text starts after a list marker
      if (x - cur.right > size * .15 && !/\s$/.test(cur.text)) cur.text += " ";
    }
    cur.text += it.str; cur.right = x + it.width; cur.size = Math.max(cur.size, size); cur.bold = cur.bold && bold;
  }
  return lines.map(l => ({ ...l, text: l.text.replace(/\s+/g, " ").trim() })).filter(l => l.text);
}
/* Removes headers, footers and page numbers: the same line near the edge of most pages. */
function kcDropRepeats(pages) {
  if (pages.length < 2) return pages;
  const key = l => l.text.replace(/\d+/g, "#"), seen = new Map();
  pages.forEach(p => new Set(p.filter(l => l.edge).map(key)).forEach(k => seen.set(k, (seen.get(k) || 0) + 1)));
  const min = Math.max(2, Math.ceil(pages.length * .6));
  return pages.map(p => p.filter(l => !(l.edge && seen.get(key(l)) >= min)));
}
function kcPdfHtml(pages) {
  const lines = pages.flatMap((p, i) => p.map(l => ({ ...l, page: i }))); if (!lines.length) return "";
  const mode = (list, weight) => { const m = new Map(); list.forEach((v, i) => m.set(v, (m.get(v) || 0) + weight(i))); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const body = mode(lines.map(l => Math.round(l.size * 2) / 2), i => lines[i].text.length);
  const gaps = lines.slice(1).map((l, i) => l.page === lines[i].page ? Math.round(lines[i].y - l.y) : 0).filter(g => g > 0 && g < body * 2.2);
  const gap = Math.min(mode(gaps, () => 1) || body * 1.3, body * 2);
  const right = Math.max(...lines.map(l => l.right)), width = right - Math.min(...lines.map(l => l.x));
  const blocks = []; let prev = null;
  for (const l of lines) {
    const last = blocks[blocks.length - 1], samePage = prev && prev.page === l.page, dy = samePage ? prev.y - l.y : 0;
    const near = samePage ? dy > 0 && dy <= gap * 1.35 + (l.size - body) : !!prev && !/[.:;!?]$/.test(prev.text) && /^[a-z(]/.test(l.text);
    const level = l.text.length > 150 ? null : l.size >= body * 1.35 ? "h2" : l.size >= body * 1.12 || (l.bold && l.text.length < 90 && !/[.,;]$/.test(l.text)) ? "h3" : null;
    const m = level ? null : l.text.match(/^(?:(\d{1,3})[.)]|\(?([a-z])[.)]|([\u2022\u25cf\u25cb\u25aa\u25a0\u25e6\u2023\u00b7\u2013\uf0a7\uf0b7\uf0d8o-]))\s+(.+)$/);
    if (level) { if (last?.tag === level && near && last.size === l.size) last.text += " " + l.text; else blocks.push({ tag: level, text: l.text, size: l.size }); }
    else if (m) blocks.push({ tag: "li", list: m[3] ? "ul" : m[2] ? "a" : "ol", num: m[1] ? +m[1] : m[2] ? m[2].charCodeAt(0) - 96 : 0, text: m[4], x: l.x, page: l.page });
    else if (last?.tag === "li" && near && (!samePage || l.x > last.x + 3)) last.text += " " + l.text;
    // A line that stops well short of the margin ends its paragraph.
    else if (last?.tag === "p" && near && prev.right > right - width * .25) last.text += " " + l.text;
    else blocks.push({ tag: "p", text: l.text });
    prev = l;
  }
  let html = "";
  for (let i = 0; i < blocks.length;) {
    if (blocks[i].tag !== "li") { html += `<${blocks[i].tag}>${esc(blocks[i].text)}</${blocks[i].tag}>`; i++; continue; }
    let j = i; while (j < blocks.length && blocks[j].tag === "li") j++;
    html += kcPdfList(blocks.slice(i, j)); i = j;
  }
  return html;
}
/* Items indented further than the first one become a list inside the item above them. */
function kcPdfList(items) {
  let html = "";
  for (let i = 0; i < items.length;) {
    const top = items[i], open = top.list === "ul" ? "<ul>" : `<ol${top.list === "a" ? ` type="a"` : ""}${top.num > 1 ? ` start="${top.num}"` : ""}>`;
    html += open; let first = true;
    while (i < items.length && (first || (items[i].list === top.list && (top.list === "ul" || items[i].num > 1)))) {
      let j = i + 1; while (j < items.length && items[j].x > top.x + 5) j++;
      html += `<li>${esc(items[i].text)}${j > i + 1 ? kcPdfList(items.slice(i + 1, j)) : ""}</li>`; i = j; first = false;
    }
    html += top.list === "ul" ? "</ul>" : "</ol>";
  }
  return html;
}
