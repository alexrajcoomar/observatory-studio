/* Reading what somebody pastes from a sheet. Gives rows and, in words, everything that was left out or
   taken in a way the reader should know about. It never guesses silently. */
(function (root) {
  "use strict";
  const S = typeof module !== "undefined" && module.exports ? require("./sums.js") : root.Sums;
  const quote = s => "\u201c" + (s.length > 40 ? s.slice(0, 38) + "\u2026" : s) + "\u201d";

  /* one line of comma separated text, with quotes */
  function commas(line) {
    const out = []; let cur = "", inside = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inside) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inside = false; } else cur += c; }
      else if (c === '"') inside = true;
      else if (c === ",") { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }
  /* "Cost of goods, (3,600)" or "Volume 5.2": the longest readable figure at the end of the line */
  function loose(line) {
    for (let i = 0; i < line.length; i++) {
      if (i && !/[\s,;:|]/.test(line[i - 1])) continue;
      const tail = line.slice(i).trim();
      if (!/\d|^[^\w]*[-\u2013\u2014]\s*$/.test(tail)) continue;
      const f = S.readFigure(tail);
      if (f.v != null) return [line.slice(0, i).replace(/[\s,;:|]+$/, ""), tail];
    }
    return [line];
  }
  function cellsOf(text) {
    const lines = text.replace(/\r\n?/g, "\n").split("\n"), tabs = lines.some(l => l.includes("\t")), quoted = !tabs && lines.some(l => /(^|,)\s*"/.test(l));
    return lines.map(l => (tabs ? l.split("\t") : quoted ? commas(l) : l.trim() ? loose(l) : [""]).map(c => c.replace(/^"([\s\S]*)"$/, "$1").replace(/\s+/g, " ").trim()));
  }
  const looksYear = c => /^(FY\s*)?(19|20)\d\d$/i.test(c);
  const GENERIC = /^(|items?|lines?|names?|labels?|descriptions?|steps?|accounts?|categor(y|ies)|movements?|\W*(m|mn|k|bn|000s?|millions?|thousands?)\W*)$/i;
  function unitIn(s) {
    if (/(^|[^\d,.])'?0{3}s?\b|\bthousands?\b|[$\u00a3\u20ac]\s?k\b/i.test(s)) return 3;
    if (/\bmillions?\b|\bmn\b|[$\u00a3\u20ac]\s?m\b/i.test(s)) return 6;
    if (/\bbillions?\b|[$\u00a3\u20ac]\s?bn\b/i.test(s)) return 9;
    return null;
  }

  /* unit: what the figures are in when nothing in the paste says so */
  function read(text, unit) {
    const said = [], rows = []; let lineNo = 0, places = 0, percent = 0, unitFound = null, many = false, decimalComma = null, head = null, currency = null;
    const isFig = c => c !== "" && S.readFigure(c).v != null, table = cellsOf(text);
    /* the names stand in the column with the most words; the leftmost when it is a tie */
    const words = []; table.forEach(cells => { if (cells.length > 1) cells.forEach((c, i) => { words[i] = (words[i] || 0) + (c && !isFig(c) ? 1 : 0); }); });
    const column = words.length ? words.indexOf(Math.max(...words)) : -1;
    table.forEach(cells => {
      lineNo++;
      if (!cells.some(Boolean)) return;
      const at = cells.length > 1 ? column : isFig(cells[0]) ? -1 : 0, name = at < 0 ? "" : cells[at] || "";
      const after = cells.map((c, i) => i).filter(i => i > at && isFig(cells[i])), before = cells.map((c, i) => i).filter(i => i < at && isFig(cells[i]));
      const firstRow = !rows.length && head == null;
      const figs = after.length ? after : before;
      if (firstRow && (!figs.length || (figs.every(i => looksYear(cells[i])) && GENERIC.test(name)))) {
        /* a heading row, unless it is a line whose figure could not be read */
        const second = cells.find((c, i) => i > at && c);
        head = cells.filter(Boolean).join(" ");
        unitFound = unitIn(head);
        said.push(second || figs.length || GENERIC.test(name) || unitFound != null ? `The heading row, ${quote(head)}, was left out.` : `Line ${lineNo}, ${quote(name)}, has no figure, so it was read as a heading and left out.`);
        return;
      }
      if (!figs.length) {
        const bad = cells.find((c, i) => i > at && c);
        said.push(bad ? `Line ${lineNo}, ${quote(name)}: ${quote(bad)} is not a figure I can read, so the line was left out.` : `Line ${lineNo}, ${quote(name)}, has no figure, so it was left out.`);
        return;
      }
      const stray = cells.slice(at + 1, figs[0]).find(c => c && !/^[$\u00a3\u20ac\u00a5]$/.test(c));
      if (after.length && stray) said.push(`Line ${lineNo}: ${quote(stray)} was passed over and ${cells[figs[0]]} taken as the figure.`);
      if (figs.length > 1) many = true;
      const cell = cells[figs[0]], f = S.readFigure(cell);
      if (f.note === "comma" && decimalComma == null) decimalComma = cell;
      if (f.percent) percent++;
      const c = /[$\u00a3\u20ac\u00a5\u20b9]/.exec(cells.join(" ")); if (c && !currency) currency = c[0];
      places = Math.max(places, Math.min(3, f.places || 0));
      rows.push({ n: name || "Line " + lineNo, v: f.v, times: f.times, line: lineNo });
      if (!name) said.push(`Line ${lineNo} has a figure and no name.`);
    });
    const u = unitFound != null ? unitFound : unit;
    rows.forEach(r => { if (r.times != null) r.v = S.plain(S.exact(r.v, r.times), u); });
    if (rows.some(r => r.times != null)) places = Math.max(places, ...rows.map(r => Math.min(3, (r.v.split(".")[1] || "").length)));
    if (unitFound != null) said.push(`The heading says the figures are in ${({ 3: "thousands", 6: "millions", 9: "billions" })[unitFound]}.`);
    if (many) said.push("Some lines hold more than one figure. The first one after the name was used.");
    if (decimalComma) said.push(`${decimalComma} was read with the comma as the decimal point.`);
    if (rows.length > 2) subtotals(rows, u, said);
    return { rows, said, places, unit: u, percent: percent > 0 && percent === rows.length, currency, enough: rows.length >= 2 };
  }

  /* A line is a subtotal when its name says so, or when it equals the running figure above it and the whole
     adds up better for it. Either way the reader is told. */
  function subtotals(rows, unit, said) {
    const val = r => S.exact(r.v, unit), end = rows.length - 1;
    const named = r => /\bsub-?\s?totals?\b|^totals?\b/i.test(r.n);
    const walk = take => { let at = val(rows[0]); const hits = []; for (let i = 1; i < end; i++) { const v = val(rows[i]); if (named(rows[i])) at = v; else if (i > 1 && v === at && v !== 0n && take) hits.push(i); else at += v; } return { hits, miss: S.abs(val(rows[end]) - at) }; };
    const withThem = walk(true), without = walk(false), hits = withThem.miss < without.miss ? withThem.hits : [];
    rows.forEach((r, i) => { if (i && i < end && (named(r) || hits.includes(i))) { r.sub = true; if (hits.includes(i)) said.push(`${quote(r.n)} equals the lines above it, so it was taken as a subtotal.`); else said.push(`${quote(r.n)} was taken as a subtotal and is checked against the lines above it.`); } });
  }
  const Read = { read, quote };
  if (typeof module !== "undefined" && module.exports) module.exports = Read; else root.Read = Read;
})(typeof window === "undefined" ? globalThis : window);
