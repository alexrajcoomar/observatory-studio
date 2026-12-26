/* The arithmetic of Exhibit Studio, apart from the page. No drawing here and nothing that needs a browser.

   Money is held as a whole number (BigInt) of the smallest part we keep: a millionth of a millionth of one
   dollar, pound or unit. Adding is therefore exact: 0.1 + 0.2 is 0.3, a sum that foots shows no false gap,
   and a real gap, however small, is never lost. Rounding happens once, when a figure is printed. */
(function (root) {
  "use strict";
  const KEEP = 12;                                   // decimals kept below one whole unit
  const ten = n => 10n ** BigInt(n);
  const abs = b => (b < 0n ? -b : b);

  /* ------------------------------------------------------------ reading a figure */
  /* A figure as somebody typed or pasted it. Gives {v: "-1234.5"} in plain digits, or {why: "..."}.
     Takes thousands separators, brackets or a trailing minus for negatives, currency and percent signs,
     a lone dash for nil (Excel's accounting format prints one) and k, m or bn after the digits. */
  function readFigure(text) {
    let s = String(text == null ? "" : text).replace(/[\u00a0\u2007\u2009\u202f]/g, " ").replace(/[\u2212\u2012\u2013\u2014]/g, "-").trim();
    const raw = s;
    if (!s) return { why: "empty" };
    let neg = false, times = 0, percent = false, note = "";
    if (/^\(.*\)$/.test(s.replace(/^[^\d(]*(?=\()/, "").replace(/\)\s*%?$/, ")"))) { neg = true; s = s.replace(/[()]/g, " "); }
    s = s.replace(/US\$|CA\$|C\$|A\$|\b(?:USD|CAD|GBP|EUR|AUD|INR|JPY|CHF)\b|[$\u00a3\u20ac\u00a5\u20b9]/gi, " ").trim();
    if (/%$/.test(s)) { percent = true; s = s.slice(0, -1).trim(); }
    if (/^[-+]/.test(s)) { if (s[0] === "-") neg = !neg; s = s.slice(1).trim(); if (!s) return { v: "0", nil: true }; }
    if (/-$/.test(s)) { neg = !neg; s = s.slice(0, -1).trim(); }
    if (!s && /-/.test(raw)) return { v: "0", nil: true };
    const big = /^(.*\d)\s*(k|m|mn|mm|bn|b)$/i.exec(s);
    if (big) { s = big[1]; times = { k: 3, m: 6, mn: 6, mm: 6, bn: 9, b: 9 }[big[2].toLowerCase()]; }
    if (/^\d{1,3}( \d{3})+([.,]\d+)?$/.test(s)) s = s.replace(/ /g, "");
    if (/^\d{1,3}('\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/'/g, "");
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s) || /^000+$/.test(s)) return { why: "words" };   // "$ 000" is a unit
    const dot = s.lastIndexOf("."), comma = s.lastIndexOf(",");
    if (dot >= 0 && comma >= 0) {                    // both: whichever comes last marks the decimals
      const [group, point] = dot > comma ? [",", "."] : [".", ","];
      const parts = s.split(point);
      if (parts.length !== 2 || !grouped(parts[0], group)) return { why: "grouping" };
      if (point === ",") note = "comma";
      s = parts[0].split(group).join("") + "." + parts[1];
    } else if (comma >= 0) {
      if (grouped(s, ",")) s = s.split(",").join("");
      else if (s.indexOf(",") === comma) { s = s.replace(",", "."); note = "comma"; }
      else return { why: "grouping" };
    } else if (dot >= 0 && s.indexOf(".") !== dot) {
      if (!grouped(s, ".")) return { why: "grouping" };
      s = s.split(".").join("");
    }
    let [whole, part = ""] = s.split(".");
    whole = whole.replace(/^0+(?=\d)/, "") || "0";
    if (whole.length > 18) return { why: "long" };
    const places = part.length;
    part = part.replace(/0+$/, "");
    const v = (neg && /[1-9]/.test(whole + part) ? "-" : "") + whole + (part ? "." + part : "");
    return { v, percent, times: times || undefined, note: note || undefined, places };
  }
  /* 1,234,567 and also 12,34,567 as it is written in India */
  const grouped = (s, mark) => new RegExp("^\\d{1,3}(\\" + mark + "\\d{2,3})*\\" + mark + "\\d{3}$").test(s);

  /* ------------------------------------------------------------ exact whole numbers */
  /* "5.2" said in millions (unit 6) becomes a whole number of the smallest part. */
  function exact(v, unit) {
    const neg = v[0] === "-", [w, p = ""] = (neg ? v.slice(1) : v).split(".");
    const room = KEEP + unit;
    let digits = p.length > room ? p.slice(0, room) : p.padEnd(room, "0");
    let b = BigInt(w + digits);
    if (p.length > room && p[room] >= "5") b += 1n;
    return neg ? -b : b;
  }
  /* and back again, every digit of it */
  function plain(b, unit) {
    const room = KEEP + unit, s = abs(b).toString().padStart(room + 1, "0");
    const part = s.slice(-room).replace(/0+$/, "");
    return (b < 0n ? "-" : "") + s.slice(0, -room) + (part ? "." + part : "");
  }
  /* The printed figure as a whole number of its last printed digit. Halves go away from nil, as ROUND does in Excel. */
  function rounded(b, unit, places) {
    const d = ten(KEEP + unit - places);
    const q = (abs(b) * 2n + d) / (d * 2n);
    return b < 0n ? -q : q;
  }
  const comma = w => w.replace(/\B(?=(\d{3})+$)/g, ",");
  function digits(q, places) {
    const s = abs(q).toString().padStart(places + 1, "0");
    return places ? comma(s.slice(0, -places)) + "." + s.slice(-places) : comma(s);
  }
  /* How a figure is printed. style: brackets or minus. plus: say + in front of an increase. */
  function show(b, how, plus) {
    const q = rounded(b, how.unit, how.places), s = digits(q, how.places);
    if (q === 0n) return s;
    if (q < 0n) return how.minus ? "\u2212" + s : "(" + s + ")";
    return (plus && how.minus ? "+" : "") + s;
  }
  /* The same without its sign, for sentences: "took back 3.6". A figure that is there but rounds to nothing
     is given more decimals until it can be seen. */
  function size(b, how) {
    let places = how.places;
    while (b !== 0n && rounded(b, how.unit, places) === 0n && places < KEEP + how.unit) places++;
    return digits(rounded(abs(b), how.unit, places), places);
  }

  /* ------------------------------------------------------------ the bridge */
  /* rows: the first is the opening figure, the last the closing one, everything between is a step or, with
     sub: true, a subtotal. A subtotal with no figure of its own is worked out; one that was given is checked
     like the closing figure. Wherever a given figure differs from the sum, the difference becomes an item of
     its own, marked gap. Nothing is corrected. */
  function bridge(rows, unit, follow) {
    const items = [];
    let at = exact(rows[0].v || "0", unit), up = 0n, down = 0n, from = at;
    const open = at, last = rows.length - 1, gaps = [];
    items.push({ kind: "open", id: rows[0].id, name: rows[0].n, amount: at, from: 0n, to: at });
    const meet = (row, kind, given) => {
      if (given !== at) {
        const gap = { kind: "gap", id: row.id + "-gap", name: "Not explained", amount: given - at, from: at, to: given, before: row.id };
        gaps.push(gap); items.push(gap);
      }
      const sum = at; at = given;
      items.push({ kind, id: row.id, name: row.n, amount: at, from: 0n, to: at, sum, since: from, ties: sum === given });
      from = at;
    };
    rows.slice(1, last).forEach(row => {
      if (row.sub) return meet(row, "sub", row.v == null ? at : exact(row.v, unit));
      const a = exact(row.v || "0", unit);
      if (a > 0n) up += a; else down -= a;
      items.push({ kind: "step", id: row.id, name: row.n, amount: a, from: at, to: at + a });
      at += a;
    });
    const end = rows[last];
    meet(end, "close", follow || end.v == null ? at : exact(end.v, unit));
    const gap = gaps.reduce((t, g) => t + g.amount, 0n);
    return { items, open, up, down, close: at, sum: open + up - down, gaps, gap, foots: gaps.length === 0, follow: !!follow };
  }

  /* Do the figures AS PRINTED add up? When they do not although the true ones do, the plate says so. */
  function printed(br, how) {
    const r = b => rounded(b, how.unit, how.places);
    let line = false, at = r(br.open), whole = true, sums = null;
    br.items.forEach(i => {
      if (i.kind === "open") return;
      if (i.kind === "step" || i.kind === "gap") {
        if (r(i.from) + r(i.amount) !== r(i.to)) line = true;
        at += r(i.amount);
      } else {
        if (at !== r(i.amount)) { whole = false; if (sums == null) sums = { adds: at, says: r(i.amount), name: i.name }; }
        at = r(i.amount);
      }
    });
    const short = r(br.open) + r(br.up) - r(br.down) + r(br.gap) === r(br.close);
    return { adds: whole && short, lines: !line, first: sums, short };
  }

  /* ------------------------------------------------------------ words made from the figures, and nothing else */
  const COMMON = new Set(("volume price prices mix cost costs wages salaries pay payroll rent rents marketing advertising freight tax taxes interest " +
    "depreciation amortisation amortization overheads overhead other energy materials labour labor sales revenue takings receipts payments " +
    "customers suppliers dividends dividend capital equipment stock inventory debtors creditors receivables payables insurance travel training " +
    "software research development staff hiring discounts currency exchange inflation productivity savings efficiency new additions releases used " +
    "profit loss net gross operating trading working loan loans borrowing repayments repayment provision provisions claims paid cash fuel power " +
    "maintenance repairs distribution delivery packaging returns refunds bonus bonuses unwinding utilised charged released added shares lower higher").split(" "));
  /* A name in the middle of a sentence. Only a plain word loses its capital: New York, FX and Q4 keep theirs. */
  function midway(name) {
    const w = name.trim().split(/\s+/), first = (w[0] || "").replace(/[^A-Za-z]/g, "");
    const rest = w.slice(1).every(x => x === x.toLowerCase());
    return rest && first === first[0] + first.slice(1).toLowerCase() && COMMON.has(first.toLowerCase()) ? w[0].toLowerCase() + name.trim().slice(w[0].length) : name.trim();
  }
  function heading(br, how) {
    const steps = br.items.filter(i => i.kind === "step" && i.amount !== 0n);
    const f = b => size(b, how), name = i => i.name.trim() || "One step";
    const best = list => { let m = 0n; list.forEach(i => { if (abs(i.amount) > m) m = abs(i.amount); }); return list.filter(i => abs(i.amount) === m); };
    const ups = best(steps.filter(i => i.amount > 0n)), downs = best(steps.filter(i => i.amount < 0n));
    const gap = br.gaps.length === 1 ? br.gap : null;
    if (!steps.length) {
      if (br.gaps.length) return f(br.gaps[0].amount) + " is not explained: there are no steps between the two figures";
      if (br.open === 0n) return "Type the opening figure, the steps and the closing figure";
      return "Nothing moved: " + show(br.open, how) + " at both ends";
    }
    const lead = !downs.length || (ups.length && ups[0].amount >= -downs[0].amount) ? ups : downs;
    const other = lead === ups ? downs : ups, rising = lead === ups;
    if (gap && abs(gap) > abs(lead[0].amount)) return f(gap) + " is not explained, more than any one step";
    let s;
    if (lead.length === 1) s = name(lead[0]) + (rising ? " added " : " took off ") + (steps.filter(i => (i.amount > 0n) === rising).length > 1 || other.length ? "most, " : "") + f(lead[0].amount);
    else if (lead.length === 2) s = name(lead[0]) + " and " + midway(name(lead[1])) + (rising ? " added " : " took off ") + "most, " + f(lead[0].amount) + " each";
    else s = ["", "", "", "Three", "Four", "Five", "Six"][lead.length] || String(lead.length);
    if (lead.length > 2) s += " steps " + (rising ? "added " : "took off ") + f(lead[0].amount) + " each";
    if (gap) return s + "; " + f(gap) + " is not explained";
    if (br.gaps.length > 1) return s + "; the sum fails in " + (["", "", "two", "three", "four"][br.gaps.length] || br.gaps.length) + " places";
    if (other.length === 1) s += "; " + midway(name(other[0])) + (rising ? " took back " : " added back ") + f(other[0].amount);
    else if (other.length === 2) s += "; " + midway(name(other[0])) + " and " + midway(name(other[1])) + (rising ? " took back " : " added back ") + f(other[0].amount) + " each";
    return s;
  }

  /* ------------------------------------------------------------ what it is worth */
  /* Everything on the second exhibit, the value, the grid and the ranking, comes from this one function.
     cash: next year's cash flow; grow: its growth a year, for `years` years; ever: growth after that;
     rate: the discount rate; debt: net debt. Rates are per cent. Cash arrives at the end of each year.
     Gives {why} in place of a value when there is none: at or below growth for ever the sum has no end. */
  function worth(x) {
    const cash = +x.cash, g = +x.grow / 100, r = +x.rate / 100, t = +x.ever / 100, years = Math.round(+x.years);
    if (![cash, g, r, t, +x.debt].every(Number.isFinite) || years < 1) return { why: "figures" };
    if (+x.rate <= +x.ever) return { why: "rate" };
    if (r <= -1 || g <= -1) return { why: "figures" };
    const flows = [], today = [];
    for (let k = 1; k <= years; k++) { const f = cash * Math.pow(1 + g, k - 1); flows.push(f); today.push(f / Math.pow(1 + r, k)); }
    const after = flows[years - 1] * (1 + t) / (r - t), afterToday = after / Math.pow(1 + r, years), early = today.reduce((a, b) => a + b, 0);
    /* the same sum by the formula for a growing run of payments, to hold against the adding up above */
    const q = (1 + g) / (1 + r), again = (Math.abs(r - g) < 1e-12 ? cash * years / (1 + r) : cash * (1 - Math.pow(q, years)) / (r - g)) + cash * Math.pow(q, years - 1) * (1 + t) / (1 + r) / (r - t);
    return { agrees: Math.abs(again - early - afterToday) <= 1e-9 * Math.max(1, Math.abs(again)), flows, today, early, after, afterToday, whole: early + afterToday, debt: +x.debt, value: early + afterToday - +x.debt };
  }
  const plus = (a, b) => plain(exact(a, 0) + exact(b, 0), 0);
  /* The value at each discount rate (down) and each growth for ever (across), two steps either side. */
  function worthGrid(x) {
    const at = [-2, -1, 0, 1, 2], by = (s, k) => plain(exact(s, 0) * BigInt(k), 0);
    const rates = at.map(k => plus(x.rate, by(x.dRate, k))), evers = at.map(k => plus(x.ever, by(x.dEver, k)));
    return { rates, evers, cells: rates.map(rate => evers.map(ever => worth(Object.assign({}, x, { rate, ever })))) };
  }
  /* Each thing moved on its own by the amount said, the widest first. */
  function worthRank(x) {
    const less = s => (s[0] === "-" ? s.slice(1) : "-" + s), base = worth(x).value;
    const share = (sign) => plain(exact(x.cash, 0) + (sign * exact(x.cash, 0) * exact(x.dCash, 0)) / 100n / ten(KEEP), 0);
    const one = (key, by, lo, hi) => { const a = worth(Object.assign({}, x, { [key]: lo })), b = worth(Object.assign({}, x, { [key]: hi })); return { key, by, lo, hi, atLo: a.why ? null : a.value, atHi: b.why ? null : b.value }; };
    const years = Math.round(+x.years), d = Math.round(+x.dYears);
    const list = [one("rate", x.dRate, plus(x.rate, less(x.dRate)), plus(x.rate, x.dRate)), one("ever", x.dEver, plus(x.ever, less(x.dEver)), plus(x.ever, x.dEver)), one("grow", x.dGrow, plus(x.grow, less(x.dGrow)), plus(x.grow, x.dGrow)),
      one("cash", x.dCash, share(-1n), share(1n)), one("years", x.dYears, String(Math.max(1, years - d)), String(years + d))];
    list.forEach(i => { const v = [i.atLo, i.atHi, base].filter(a => a != null); i.low = Math.min(...v); i.high = Math.max(...v); i.swing = i.high - i.low; });
    return list.sort((a, b) => b.swing - a.swing);
  }

  /* ------------------------------------------------------------ how long the cash lasts */
  const YEARS = 10;
  /* cash: at the start; takings: in the first month; grow: their growth a month; margin: what is left of each
     100 taken after what it costs to serve; costs: a month, whatever is taken. The cash is out in the first
     month that ends below nil. */
  function lasts(x) {
    const g = +x.grow / 100, m = +x.margin / 100, end = [+x.cash], net = [];
    let out = null, low = 0;
    for (let k = 1; k <= YEARS * 12; k++) {
      const n = +x.takings * Math.pow(1 + g, k - 1) * m - +x.costs;
      net.push(n); end.push(end[k - 1] + n);
      if (out == null && end[k] < -1e-9) out = k;
      if (end[k] < end[low]) low = k;
    }
    /* once a month pays for itself and what is taken is not shrinking, no later month can be worse */
    const safe = out == null && net[net.length - 1] >= 0 && g * +x.takings * m >= 0;
    return { end, net, out, months: out == null ? null : out - 1, low, safe };
  }
  const CHANGES = [["costs", -1n, "dCosts"], ["takings", 1n, "dTakings"], ["margin", 0n, "dMargin"], ["grow", 0n, "dGrow"], ["cash", 1n, "dCash"]];
  /* What each single change would buy, the most months first. */
  function lastsBuys(x) {
    const base = lasts(x), whole = YEARS * 12;
    return CHANGES.map(([key, sign, d]) => {
      const a = exact(x[key], 0), v = sign === 0n ? a + exact(x[d], 0) : a + sign * a * exact(x[d], 0) / 100n / ten(KEEP);
      const to = plain(v, 0), then = lasts(Object.assign({}, x, { [key]: to }));
      const had = base.months == null ? whole : base.months, has = then.months == null ? whole : then.months;
      return { key, by: x[d], to, then, more: has - had };
    }).sort((a, b) => b.more - a.more || (b.then.end[b.then.low] - a.then.end[a.then.low]));
  }
  /* a worked number, as a whole number of the smallest part, for printing with the same rounding as the rest */
  const near = (v, unit) => exact((Math.abs(v) < 1e21 ? v.toFixed(9) : "0").replace(/^-(?=0\.?0*$)/, ""), unit);

  const Sums = { worth, worthGrid, worthRank, lasts, lastsBuys, near, plus, YEARS, KEEP, readFigure, exact, plain, rounded, show, size, digits, bridge, printed, heading, midway, abs };
  if (typeof module !== "undefined" && module.exports) module.exports = Sums; else root.Sums = Sums;
})(typeof window === "undefined" ? globalThis : window);
