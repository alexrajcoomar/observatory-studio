/* Exhibit 2: what it is worth, and what moves it. One function in sums.js gives every value on the plate;
   this file draws them, words them and writes the workbook. */
(function (root) {
  "use strict";
  const S = root.Sums, P = root.Plate, X = root.Exhibits = root.Exhibits || {}, n = P.n;
  const refuse = x => S.worth(x).why === "rate" ? `A discount rate of ${+x.rate}% is not above growth for ever of ${+x.ever}%. The sum would have no end, so there is no value to give. Nothing was changed.` : S.worth(x).why ? "No value can be worked out from that. Nothing was changed." : "";
  const G = root.Given([
    ["cash", "Cash flow next year", "money"], ["grow", "Growth a year", "rate", -50, 100], ["years", "For how many years", "count", 1, 20],
    ["ever", "Growth after that", "rate", -50, 50], ["rate", "Discount rate", "rate", -50, 200], ["debt", "Net debt", "money"]], refuse);
  const start = () => ({ sample: true, no: "Exhibit 2", head: null, sub: "A small distributor, valued on the cash it makes", src: "Source: made-up sample figures", cur: "$", out: 6, dec: 1, neg: "brackets",
    cash: "24", grow: "6", years: "7", ever: "2", rate: "9", debt: "40", dRate: "1", dEver: "0.5", dGrow: "1", dCash: "10", dYears: "1" });
  const f = (st, v) => S.show(S.near(v, 0), G.how(st)), sz = (st, v) => S.size(S.near(v, 0), G.how(st));
  const NAME = { rate: "discount rate", ever: "growth after that", grow: "growth a year", cash: "cash flow", years: "number of years" };
  const points = s => +s === 1 ? "1 point" : +s === .5 ? "half a point" : s + " points";
  const either = i => (i.key === "cash" ? i.by + "%" : i.key === "years" ? (+i.by === 1 ? "1 year" : i.by + " years") : points(i.by));
  function heading(st) {
    const w = S.worth(st), top = S.worthRank(st)[0], base = w.value;
    const lead = base < 0 ? `Worth ${sz(st, base)} less than its debt` : `Worth ${f(st, base)}`;
    if (!top.swing) return lead;
    return `${lead}; the ${NAME[top.key]} moves it most`;
  }

  /* ------------------------------------------------------------ the parts of the plate */
  /* Year by year, each year's cash in today's money, climbing to the whole. */
  function stairs(out, st, w, o, I) {
    const years = w.today.length, z = o.z, items = [];
    let at = 0; w.today.forEach((v, i) => { items.push({ id: "y" + i, name: String(i + 1), a: at, b: at + v, v, thin: true }); at += v; });
    items.push({ id: "after", name: years === 1 ? "After year 1" : "After year " + years, a: at, b: w.whole, v: w.afterToday });
    items.push({ id: "whole", name: "Whole business", a: 0, b: w.whole, v: w.whole, total: true });
    items.push({ id: "debt", name: w.debt < 0 ? "Net cash" : "Net debt", a: w.whole, b: w.value, v: -w.debt });
    items.push({ id: "value", name: "Worth to owners", a: 0, b: w.value, v: w.value, total: true });
    if (o.brief) { items[years].name = "After " + years; items[years + 1].name = "The whole"; items[years + 3].name = "For owners"; }
    const levels = items.flatMap(i => [i.a, i.b]), lo = Math.min(0, ...levels), hi = Math.max(0, ...levels, lo + 1e-6), tick = P.nice(hi - lo, o.ticks || 4);
    const y = P.ruler(out, st, { x0: o.x, x1: o.x + o.w, top: o.y, foot: o.y + o.h, lo, hi, tick, z, size: o.small, min: o.min }, I);
    const big = Math.min(o.w * .155, 190 * z), pitch = Math.min(big, (o.w - 4 * big) / years), slack = (o.w - 4 * big - pitch * years) / 2;
    let x = o.x + Math.max(0, slack) * .4; const room = o.w - (x - o.x) - pitch * years, wideOne = room / 4;
    items.forEach(i => { i.p = i.thin ? pitch : wideOne; i.cx = x + i.p / 2; i.bw = Math.min(i.p * (i.thin ? .7 : .62), 120 * z); x += i.p; });
    items.forEach((i, k) => { if (k) out.push(P.line("sj" + i.id, items[k - 1].cx + items[k - 1].bw / 2, y(items[k - 1].b), i.cx - i.bw / 2, y(items[k - 1].b), I.ink, 1.4 * z)); });
    const shows = Math.max(...w.today.map(v => P.wide(f(st, v), o.amount * .8))) < pitch - 4 * z;
    items.forEach(i => {
      const x0 = i.cx - i.bw / 2, x1 = i.cx + i.bw / 2, y0 = Math.min(y(i.a), y(i.b)), y1 = Math.max(y(i.a), y(i.b)), k = "s-" + i.id;
      if (i.total) out.push(...P.solid(k, x0, y0, x1, y1, I, { to: i.b >= 0 ? "top" : "bottom", scale: z }));
      else out.push(...P.step(k, x0, y0, x1, y1, i.v >= 0, i.v >= 0 ? "top" : "bottom", i.v >= 0 ? "better" : "worse", I.ink, i.thin ? z * Math.min(1, i.bw / 60 / z + .3) : z));
      const last = i.id === "value", amount = i.thin ? o.amount * .8 : o.amount, s = f(st, i.v), size = Math.min(amount, amount * (i.p - 6 * z) / P.wide(s, amount, i.total ? 600 : 400)), ly = y0 - (last && w.agrees ? 24 : 13) * z;
      if (!i.thin || shows) out.push(P.text("sa-" + i.id, i.cx, ly, s, size, last && w.agrees ? I.gold : I.ink, { at: "middle", weight: i.total ? 600 : undefined, halo: I.paper, haloed: 6 * z }));
      if (last && w.agrees) { const lw = P.wide(s, size, 600) / 2 + 3 * z; [7, 11.5].forEach((d, q) => out.push(P.line("sd" + q, i.cx - lw, ly + d * z, i.cx + lw, ly + d * z, I.gold, 1.7 * z, P.RULED))); }
      if (i.thin) { if (years < 13 || pitch > 26 || (i.name - 1) % 2 === 0) out.push(P.text("sn-" + i.id, i.cx, o.y + o.h + o.name * 1.35, i.name, Math.min(o.name, pitch * .75), I.ink, { at: "middle" })); }
      else { const nm = P.fit(i.name, i.p - 8 * z, [o.name, o.name * .9, o.name * .8], 3); out.push(...P.block("sn-" + i.id + "-", i.cx, o.y + o.h + o.name * 1.35, nm.lines, nm.size, nm.size * 1.15, I.ink, { at: "middle" })); }
    });
    out.push(P.line("snil", o.x - 22 * z, y(0), o.x + o.w, y(0), I.ink, 2.4 * z));
    out.push(P.text("syear", items[0].cx - items[0].p / 2, o.y + o.h + o.name * (o.brief ? 3.8 : 2.6), years === 1 ? "Year, in today\u2019s money" : "Years, in today\u2019s money", o.name * .84, I.soft, { italic: true }));
  }
  /* The value at other rates. Behind each figure a flat tone, deeper the higher the value. */
  function grid(out, hot, st, o, I) {
    const g = S.worthGrid(st), s = o.size, first = o.first, cw = (o.w - first) / 5, all = g.cells.flat().filter(c => !c.why).map(c => c.value), least = Math.min(...all), far = Math.max(Math.max(...all) - least, 1e-9);
    const pc = v => S.show(S.exact(v, 0), { unit: 0, places: Math.max(1, (v.split(".")[1] || "").length), minus: st.neg === "minus" }) + "%";
    out.push(P.text("gt", o.x, o.y, "Worth at other rates", s * .95, I.soft, { italic: true }), P.text("gt2", o.x + o.w, o.y, "Growth after that", s * .84, I.soft, { at: "end" }));
    let y = o.y + s * .5; out.push(P.line("g0", o.x, y, o.x + o.w, y, I.ink, s / 16));
    y += o.row; out.push(P.text("gr", o.x, y - o.row * .32, o.first > 130 ? "Discount rate" : "Rate", s * .84, I.soft));
    g.evers.forEach((e, c) => out.push(P.text("ge" + c, o.x + first + cw * (c + 1) - s * .4, y - o.row * .32, pc(e), s * .9, c === 2 ? I.ink : I.soft, { at: "end", weight: c === 2 ? 600 : undefined })));
    out.push(P.line("g1", o.x, y, o.x + o.w, y, I.hair, s / 22));
    const figures = g.cells.flat().map(c => c.why ? "none" : f(st, c.value)), fs = Math.min(s * 1.05, s * 1.05 * (cw - s * .6) / Math.max(...figures.map(t => P.wide(t, s * 1.05, 600))));
    let none = false;
    g.cells.forEach((row, r) => {
      const y0 = y; y += o.row; const by = y - o.row * .36;
      out.push(P.text("gd" + r, o.x, by, pc(g.rates[r]), s * .9, r === 2 ? I.ink : I.soft, { weight: r === 2 ? 600 : undefined }));
      row.forEach((c, q) => {
        const x1 = o.x + first + cw * (q + 1) - s * .4, base = r === 2 && q === 2, k = "gc" + r + q;
        if (c.why) { none = true; return out.push(P.text(k, x1, by, "none", s * .84, I.soft, { at: "end", italic: true })); }
        out.push(P.text(k, x1, by, f(st, c.value), fs, I.ink, { at: "end", weight: base ? 600 : undefined }));
        /* one flat tone, in five steps from the lowest value to the highest; nothing is ruled behind a figure */
        const part = Math.ceil((c.value - least) / far * 5) / 5;
        if (part > 0) out.unshift({ t: "rect", k: k + "l", a: { x: n(o.x + first + cw * q), y: n(y0), width: n(cw), height: n(o.row), fill: I.faint, "fill-opacity": n(part * .9) } });
        if (base) out.push({ t: "rect", k: "gbase", a: { x: n(o.x + first + cw * q + s * .1), y: n(y0 + s * .08), width: n(cw - s * .2), height: n(o.row - s * .16), fill: "none", stroke: I.gold, "stroke-width": n(s / 11) } });
        else hot.push({ k: "p-" + r + q, kind: "press", x: o.x + first + cw * q, y: y0, w: cw, h: o.row, label: `Take ${pc(g.rates[r])} and ${pc(g.evers[q])}: worth ${f(st, c.value)}`, put: { rate: g.rates[r], ever: g.evers[q] } });
      });
    });
    return { y, none };
  }
  /* What moves it most: each thing moved on its own, the widest first. */
  function ranks(out, st, w, o, I) {
    const list = S.worthRank(st), s = o.size, fs = s * 1.02, lo = Math.min(...list.map(i => i.low)), hi = Math.max(...list.map(i => i.high)), side = Math.max(...list.flatMap(i => [f(st, i.low), f(st, i.high)]).map(t => P.wide(t, fs))) + s * (o.tall < 1.1 ? 1.2 : .7);
    const x0 = o.x + o.first + side, x1 = o.x + o.w - side, x = v => hi - lo < 1e-9 ? (x0 + x1) / 2 : x0 + (v - lo) / (hi - lo) * (x1 - x0), mid = x(w.value), z = o.z;
    out.push(P.text("rt", o.x, o.y, "What moves it most", s * .95, I.soft, { italic: true }));
    if (o.tall < 1.1) out.push(P.text("rby", o.x + o.first, o.y, "each way by", s * .84, I.soft, { at: "end" }));
    let y = o.y + s * .5; out.push(P.line("r0", o.x, y, o.x + o.w, y, I.ink, s / 16));
    const top = y; let refused = false;
    list.forEach((i, r) => {
      y += o.row * o.tall; const c = y - o.row * o.tall / 2, h = o.bar / 2, k = "r-" + i.key, two = o.tall > 1.1;
      const lab = NAME[i.key][0].toUpperCase() + NAME[i.key].slice(1);
      out.push(P.text(k + "n", o.x, two ? c - s * .1 : c + s * .33, lab, s, I.ink), two ? P.text(k + "b", o.x, c + s * .95, either(i) + " each way", s * .82, I.soft) : P.text(k + "b", o.x + o.first, c + s * .33, either(i), s * .82, I.soft, { at: "end" }));
      if (i.low < w.value) out.push(...P.step(k + "l", x(i.low), c - h, mid, c + h, false, "left", "worse", I.ink, z));
      if (i.high > w.value) out.push(...P.step(k + "h", mid, c - h, x(i.high), c + h, true, "right", "better", I.ink, z));
      out.push(P.text(k + "lo", x(i.low) - s * .45, c + s * .35, f(st, i.low), fs, I.ink, { at: "end", halo: I.paper }));
      if (i.atLo == null || i.atHi == null) { refused = true; out.push(P.text(k + "hi", x(i.high) + s * .45, c + s * .35, "no value", s * .84, I.soft, { italic: true })); }
      else out.push(P.text(k + "hi", x(i.high) + s * .45, c + s * .35, f(st, i.high), fs, I.ink, { halo: I.paper }));
      out.push(P.line(k + "r", o.x, y, o.x + o.w, y, I.faint, s / 22));
    });
    out.push(P.line("rmid", mid, top, mid, y, I.ink, 1.8 * z), P.text("rv", mid, o.y, f(st, w.value), s * .95, I.ink, { at: "middle", weight: 600, halo: I.paper }));
    return { y, refused };
  }
  const share = w => w.whole > 0 && w.early > 0 && w.afterToday > 0 ? `${Math.round(w.afterToday / w.whole * 100)}% of the whole business lies after year ${w.today.length}.` : "";
  const parts = (st, w) => [f(st, w.early), f(st, w.afterToday), w.debt < 0 ? f(st, -w.debt) : f(st, w.debt)];
  function equation(st, w) {
    const [a, b, d] = parts(st, w); return `${a} + ${b} ${w.debt < 0 ? "+" : "\u2212"} ${d} = `;
  }
  function rounding(st, w) {
    const r = v => S.rounded(S.near(v, 0), 0, st.dec), a = r(w.early) + r(w.afterToday) - r(w.debt), yrs = w.today.reduce((t, v) => t + r(v), 0n);
    return a !== r(w.value) || r(w.early) + r(w.afterToday) !== r(w.whole) || yrs !== r(w.early) ? "Printed sums may differ in the last digit." : "";
  }
  const unit = st => [st.cur, P.UNIT[st.out]].filter(Boolean).join(" ");

  function wide(st, o) {
    const I = o.inks, out = [], hot = [], w = S.worth(st), L = 96, R = 1824;
    const head = st.head == null ? heading(st) : st.head, sy = P.headWide(st, out, hot, head, unit(st), I), top = sy + 74, low = 672;
    G.draw(out, hot, st, { x: L, y: top, w: 350, size: 22, row: Math.min(50, (low - top - 60) / 6) }, I);
    stairs(out, st, w, { x: 590, min: 460, w: R - 590, y: top + 26, h: low - top - 136, z: .92, amount: 29, name: 22, small: 20 }, I);
    const g = grid(out, hot, st, { x: L, y: low, w: 800, first: 152, size: 22, row: 43 }, I);
    const r = ranks(out, st, w, { x: 980, y: low, w: R - 980, first: 330, size: 22, row: 51.4, tall: 1, bar: 25, z: .8 }, I);
    out.push(P.line("foot", L, 968, R, 968, I.hair, 1.2));
    const eq = equation(st, w), v = f(st, w.value), x = L + P.wide(eq, 32), e = x + P.wide(v, 32, 600);
    out.push(P.text("v1", L, 1006, eq, 32, I.ink), P.text("v2", x, 1006, v, 32, I.ink, { weight: 600 }));
    if (w.agrees) out.push(P.line("v-d1", x, 1012, e, 1012, I.gold, 1.5, P.RULED), P.line("v-d2", x, 1016, e, 1016, I.gold, 1.5, P.RULED), P.text("v3", e + 18, 1006, "Worked out two ways, and they agree.", 27, I.ink, { italic: true }));
    const sh = share(w); if (sh) out.push(P.text("share", R, 1006, sh, 22, I.soft, { at: "end" }));
    P.sourceWide(st, out, hot, ["Cash is taken to arrive at the end of each year.", g.none || r.refused ? "No value where the rate is not above growth." : "", rounding(st, w)].filter(Boolean).join(" "), I);
    if (I.paper) out.unshift(P.box("paper", 0, 0, 1920, 1080, I.paper));
    return { w: 1920, h: 1080, nodes: out, hot, laid: o.laid, head };
  }
  function tall(st, o) {
    const I = o.inks, W = o.width, L = 16, room = W - 32, out = [], hot = [], w = S.worth(st), head = st.head == null ? heading(st) : st.head;
    let y = P.headTall(st, out, hot, head, unit(st), W, I) + 40;
    y = G.draw(out, hot, st, { x: L, y, w: room, size: 15.5, row: 38 }, I) + 34;
    stairs(out, st, w, { x: L + 44, min: 3, w: room - 44, y: y + 14, h: 210, z: .62, amount: 16, name: 13.5, small: 13, ticks: 4, brief: true }, I);
    y += 14 + 210 + 86;
    const r = ranks(out, st, w, { x: L, y, w: room, first: W > 560 ? 190 : 118, size: 15, row: 34, tall: 1.4, bar: 20, z: .62 }, I); y = r.y + 40;
    const g = grid(out, hot, st, { x: L, y, w: room, first: 48, size: 14.5, row: 36 }, I); y = g.y + 34;
    const eq = equation(st, w), v = f(st, w.value), size = Math.min(18, 18 * room / P.wide(eq + v, 18, 600)), x = L + P.wide(eq, size), e = x + P.wide(v, size, 600);
    out.push(P.text("v1", L, y, eq, size, I.ink), P.text("v2", x, y, v, size, I.ink, { weight: 600 }));
    if (w.agrees) { out.push(P.line("v-d1", x, y + 4, e, y + 4, I.gold, 1, P.RULED), P.line("v-d2", x, y + 6.6, e, y + 6.6, I.gold, 1, P.RULED)); y += 26; out.push(P.text("v3", L, y, "Worked out two ways, and they agree.", 16, I.ink, { italic: true })); }
    y += 28;
    [share(w), "Cash is taken to arrive at the end of each year.", g.none || r.refused ? "There is no value where the discount rate is not above growth." : "", rounding(st, w)].filter(Boolean).forEach((s, i) => { const l = P.wrap(s, room, 14.5); out.push(...P.block("note" + i, L, y, l, 14.5, 19, I.soft)); y += 19 * l.length + 4; });
    y = P.sourceTall(st, out, hot, y + 4, W, I); out.unshift(P.box("paper", 0, 0, W, y, I.paper));
    return { w: W, h: Math.round(y), nodes: out, hot, laid: o.laid, head };
  }

  /* ------------------------------------------------------------ the workbook */
  function book(st) {
    const rows = [], put = r => rows.push(r), T = (v, s) => ({ v, s }), pct = v => S.plain(S.exact(v, 0) / 100n, 0), w = S.worth(st), head = st.head == null ? heading(st) : st.head;
    const N = (v, s) => ({ n: v, s }), F = (fx, v, s) => ({ f: fx, n: v, s: s || "calc" });
    put([T(head, "title")]); put([T([st.sub, unit(st)].filter(Boolean).join(", "), "soft")]); put([]);
    put([T("Taken as given", "head"), T("", "head")]);
    put([T("Cash flow next year"), N(st.cash, "in")]); put([T("Growth a year"), N(pct(st.grow), "inpct")]); put([T("For how many years, 1 to 40"), N(st.years, "incount")]);
    put([T("Growth after that"), N(pct(st.ever), "inpct")]); put([T("Discount rate"), N(pct(st.rate), "inpct")]); put([T("Net debt"), N(st.debt, "in")]); put([]);
    /* rows 12 to 20: the answer, and the same by one formula */
    const one = (c, g, y, t, r, d) => `${c}*IF(ABS(${r}-${g})<0.000000000001,${y}/(1+${r}),(1-((1+${g})/(1+${r}))^${y})/(${r}-${g}))+${c}*(1+${g})^(${y}-1)*(1+${t})/(${r}-${t})/(1+${r})^${y}-${d}`;
    const early = w.early, a = "$B$5", b = "$B$6", c = "$B$7", d = "$B$8", e = "$B$9", h = "$B$10", first = 24, last = first + 39;
    put([T("What it is worth", "head"), T("", "head")]);
    put([F('IF($B$7=1,"Year 1, in today\u2019s money","Years 1 to "&$B$7&", in today\u2019s money")', +st.years === 1 ? "Year 1, in today\u2019s money" : `Years 1 to ${st.years}, in today\u2019s money`, "text"), F(`SUM(D${first}:D${last})`, early)]); rows[rows.length - 1][0].text = true;
    put([T("After that, in today\u2019s money"), F(`INDEX(B${first}:B${last},B7)*(1+B8)/(B9-B8)/(1+B9)^B7`, w.afterToday)]);
    put([T("The whole business"), F("B13+B14", w.whole)]); put([T("Less net debt"), F("-B10", -w.debt || 0)]);
    put([T("Worth to its owners", "totaltext"), F("B15+B16", w.value, "total")]);
    put([T("The same by one formula"), F(one("B5", "B6", "B7", "B8", "B9", "B10"), w.value)]);
    put([T("Difference"), F("ROUND(B17-B18,6)", 0)]);
    put([T("Check", "says"), { f: 'IF(ROUND(B9-B8,10)<=0,"No value: the discount rate must be above growth after that",IF(OR(B7<1,B7>40,B7<>INT(B7)),"Give a whole number of years, 1 to 40",IF(B19=0,"Both ways agree","The two ways differ")))', n: "Both ways agree", text: true, s: "says" }]); put([]);
    put([T("Year by year", "says")]); put([T("Year", "head"), T("Cash flow", "headnum"), T("Divide by", "headnum"), T("In today\u2019s money", "headnum")]);
    for (let k = 1; k <= 40; k++) { const i = first + k - 1, live = k <= w.today.length; put([N(String(k), "count"), F(`IF(A${i}<=${c},${a}*(1+${b})^(A${i}-1),0)`, live ? w.flows[k - 1] : 0), F(`(1+${e})^A${i}`, Math.pow(1 + +st.rate / 100, k)), F(`B${i}/C${i}`, live ? w.today[k - 1] : 0)]); }
    /* the grid and the ranking on their own sheet, each cell a formula */
    const g = S.worthGrid(st), V = "Value!", all = v => V + v, q = [], Q = r => q.push(r), step = [-2, -1, 0, 1, 2];
    Q([T("Worth at other rates", "title")]); Q([T("Discount rates apart by"), N(pct(st.dRate), "inpct")]); Q([T("Growth after that apart by"), N(pct(st.dEver), "inpct")]); Q([]);
    Q([T("Discount rate, down. Growth after that, across.", "soft")]);
    Q([T("", "head")].concat(step.map((s, i) => ({ f: `${all(d)}+(${s})*$B$3`, n: pct(g.evers[i]), s: "calcpct" }))));
    step.forEach((s, r) => Q([{ f: `${all(e)}+(${s})*$B$2`, n: pct(g.rates[r]), s: "calcpct" }].concat(step.map((_, k) => { const cl = "BCDEF"[k], i = 7 + r, cell = g.cells[r][k], fx = `IF(ROUND($A${i}-${cl}$6,10)<=0,"none",${one(all(a), all(b), all(c), cl + "$6", "$A" + i, all(h))})`; return cell.why ? { f: fx, n: "none", text: true, s: "text" } : F(fx, cell.value, r === 2 && k === 2 ? "base" : "calc"); }))));
    Q([]); Q([T("What moves it most", "title")]); Q([T("One thing moved at a time", "head"), T("Cash flow", "headnum"), T("Growth", "headnum"), T("Years", "headnum"), T("After that", "headnum"), T("Discount rate", "headnum"), T("Worth", "headnum"), T("Moved by", "headnum")]);
    const cols = ["cash", "grow", "years", "ever", "rate"], src = { cash: a, grow: b, years: c, ever: d, rate: e };
    [["rate", "Discount rate", st.dRate], ["ever", "Growth after that", st.dEver], ["grow", "Growth a year", st.dGrow], ["cash", "Cash flow", st.dCash], ["years", "Number of years", st.dYears]].forEach(([key, name, by]) => {
      const it = S.worthRank(st).find(i => i.key === key), byCell = key === "years" ? N(by, "incount") : N(pct(by), "inpct");
      [[-1, it.lo, it.atLo, "less"], [1, it.hi, it.atHi, "more"]].forEach(([sg, val, at, word]) => {
        const i = q.length + 1, mv = sg < 0 ? "H" + i : "$H" + (i - 1), line = [T(`${name}, ${word}`)];
        cols.forEach(cn => { const base = all(src[cn]), fx = cn !== key ? base : cn === "cash" ? `${base}*(1${sg < 0 ? "-" : "+"}${mv})` : cn === "years" ? (sg < 0 ? `MAX(1,${base}-${mv})` : `${base}+${mv}`) : `${base}${sg < 0 ? "-" : "+"}${mv}`; const vv = cn === key ? val : st[cn]; line.push({ f: fx, n: cn === "cash" || cn === "years" ? vv : pct(vv), s: cn === "cash" ? "calc" : cn === "years" ? "count" : "calcpct" }); });
        const fx = `IF(ROUND(F${i}-E${i},10)<=0,"none",${one("B" + i, "C" + i, "D" + i, "E" + i, "F" + i, all(h))})`;
        line.push(at == null ? { f: fx, n: "none", text: true, s: "text" } : F(fx, at)); if (sg < 0) line.push(byCell); Q(line);
      });
    });
    return { head, places: st.dec, sheets: [{ name: "Value", cols: [44, 16, 14, 18], rows }, { name: "What moves it", cols: [34, 14, 14, 14, 14, 14, 14, 12], rows: q }] };
  }

  X.worth = {
    title: "What it is worth", short: "Worth", samples: [["The sample again", start]], start, empty: null, lay: () => ({ geo: {} }), wide, tall, book,
    get: (st, h) => h.field === "given" ? G.get(st, h.key) : h.field === "head" ? (st.head == null ? heading(st) : st.head) : st[h.field],
    set(st, h, text) {
      if (h.field === "given") return G.set(st, h.key, text);
      text = text.replace(/\s+/g, " ").trim();
      if (h.field === "head") st.head = text && text !== heading(st) ? text : null; else st[h.field] = text;
      return "";
    },
    canMove: () => false, nudge: (st, h, by) => G.nudge(st, h.key, by), speak: (st, h) => h.key ? G.say(st, h.key) : "", now: () => 0,
    press(st, h) { Object.assign(st, h.put); },
    verdict: st => { const w = S.worth(st); return `Worth ${f(st, w.value)} ${unit(st)}. ${share(w)}`; },
    tell(st) { const out = [["", "Type over a figure in the table, or drag it sideways. Press a value in the grid to take its rates."]]; if (st.head != null) out.push(["do", "suggest", "Suggest a heading"]); return out; },
    act(st, what) { if (what === "suggest") st.head = null; return {}; },
    settings: [["out", "The figures are in", "pick", [[0, "single units"], [3, "thousands"], [6, "millions"], [9, "billions"]]], ["cur", "Money sign", "text"], ["dec", "Decimals", "one", [[0, "0"], [1, "1"], [2, "2"]]], ["neg", "A fall is printed", "one", [["brackets", "(3.6)"], ["minus", "\u22123.6"]]],
      ["ink", "The ink", "one", [["gold", "ink and gold"], ["black", "ink only"]]],
      ["dRate", "Discount rate moved by", "figure", "points"], ["dEver", "Growth after that by", "figure", "points"], ["dGrow", "Growth a year by", "figure", "points"], ["dCash", "Cash flow by", "figure", "per cent"], ["dYears", "Years by", "figure", "years"]],
    value: (st, k) => (k === "ink" ? (st.ink === "black" ? "black" : "gold") : st[k]),
    choose(st, k, v) { if (k === "dYears" && !/^[1-9]\d?$/.test(v.trim())) return "Years by: write a whole number of years. Nothing was changed."; if (/^d[A-Z]/.test(k)) return root.Given.amount(st, k, v, this.settings.find(s => s[0] === k)[1]); st[k] = v; return ""; },
    about: ["Each year\u2019s cash is divided by one plus the discount rate, once for every year it is away. That is its worth in today\u2019s money.", "What comes after the last year is taken to grow at one steady rate for ever. Its worth is the next year\u2019s cash divided by the discount rate less that growth, brought back to today in the same way.",
      "The grid and the ranking call the same sum again with other figures. The whole is also worked out by a single formula, and the double rule is drawn only when the two agree.", "A value is only as good as the figures taken as given. This is arithmetic, not advice."]
  };
})(window);
