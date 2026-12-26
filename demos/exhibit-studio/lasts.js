/* Exhibit 3: how long the cash lasts. The arithmetic is in sums.js; this file draws it, words it and writes
   the workbook. Each month's closing cash is one ruled line, so the hatching can be counted. */
(function (root) {
  "use strict";
  const S = root.Sums, P = root.Plate, X = root.Exhibits = root.Exhibits || {}, n = P.n;
  const G = root.Given([
    ["cash", "Cash at the start", "money"], ["takings", "Takings in month 1", "money"], ["grow", "Their growth a month", "rate", -50, 100],
    ["margin", "Margin", "rate", -100, 100], ["costs", "Costs a month", "money"], ["from", "First month", "month"]]);
  const start = () => ({ sample: true, no: "Exhibit 3", head: null, sub: "A young company, month by month", src: "Source: made-up sample figures", cur: "$", out: 3, dec: 0, neg: "brackets",
    cash: "400", takings: "90", grow: "1", margin: "55", costs: "76", from: "2026-01", dCosts: "10", dTakings: "10", dMargin: "5", dGrow: "0.5", dCash: "20" });
  const f = (st, v) => S.show(S.near(v, 0), G.how(st)), sz = (st, v) => S.size(S.near(v, 0), G.how(st)), unit = st => [st.cur, P.UNIT[st.out]].filter(Boolean).join(" ");
  const months = k => k + (k === 1 ? " month" : " months"), day = (st, k) => root.Given.month(st.from, k - 1), points = s => +s === 1 ? "1 point" : +s === .5 ? "half a point" : s + " points";
  const WHAT = { costs: i => `Costs ${i.by}% lower`, takings: i => `Takings ${i.by}% higher`, margin: i => `Margin ${points(i.by)} better`, grow: i => `Growth ${points(i.by)} faster`, cash: i => `${i.by}% more cash at the start` };
  const buys = (i, base) => base.out == null ? "" : i.then.out == null ? (i.then.safe ? "does not run out" : "lasts all ten years") : i.more === 0 ? "no change" : i.more > 0 ? months(i.more) + " more" : months(-i.more) + " fewer";
  const SHORT = { costs: i => `a ${i.by}% cut in costs`, takings: i => `${i.by}% more takings`, margin: i => points(i.by) + " more margin", grow: i => points(i.by) + " more growth", cash: i => `${i.by}% more cash` };

  function heading(st) {
    const l = S.lasts(st), best = S.lastsBuys(st)[0];
    if (l.out == null) return l.safe ? (l.low === 0 ? "The cash does not run out; it never falls below where it starts" : `The cash does not run out; it is lowest in ${day(st, l.low)}, at ${f(st, l.end[l.low])}`) : `The cash lasts the ten years worked out, down to ${f(st, l.end[S.YEARS * 12])}`;
    const lead = l.months === 0 ? `Cash runs out in the first month, ${day(st, 1)}` : `Cash runs out in ${day(st, l.out)}`;
    if (best.more <= 0) return lead;
    return best.then.out == null ? `${lead}; with ${SHORT[best.key](best)} it ${best.then.safe ? "would not" : "lasts ten years"}` : `${lead}; ${SHORT[best.key](best)} buys ${months(best.more)}`;
  }
  /* how many months to draw: the whole story, but never so long that the first part is squeezed flat */
  function span(st) {
    const l = S.lasts(st), outs = [l].concat(S.lastsBuys(st).map(b => b.then)).map(t => t.out).filter(Boolean), one = l.out || Math.max(12, l.low);
    return Math.min(S.YEARS * 12, Math.ceil(Math.max(12, Math.min(3 * one, Math.max(one * 1.35, ...outs.map(o => o + 2)))) / 6) * 6);
  }
  function lay(st, hold) {
    const H = hold ? hold.H : span(st), end = S.lasts(st).end.slice(0, H + 1), lo = Math.min(0, ...end), hi = Math.max(0, ...end), room = (hi - lo) * .04 || 1;
    const geo = { H, end, lo: lo < 0 ? lo - room : 0, hi: hi + room };
    if (hold) { geo.lo = Math.min(hold.lo, lo); geo.hi = Math.max(hold.hi, hi); }
    return { geo, cut: 0 };
  }

  /* the line of cash, over a field of one ruled line a month */
  function field(out, hot, st, geo, o, I) {
    const z = o.z, l = S.lasts(st), tick = P.nice(geo.hi - geo.lo, o.ticks || 5), H = geo.H, end = geo.end;
    const y = P.ruler(out, st, { x0: o.x, x1: o.x + o.w, top: o.y, foot: o.y + o.h, lo: geo.lo, hi: geo.hi, tick, z, size: o.small, min: o.min }, I), x = k => o.x + k / H * o.w, gap = o.w / H;
    const fall = l.out == null ? H + 1 : l.out;
    let up = "", red = "", th = Math.min(gap * .52, 7 * z);
    for (let k = 0; k <= Math.min(H, end.length - 1); k++) {
      const v = end[k], a = Math.min(y(v), y(0)), b = Math.max(y(v), y(0)); if (b - a < .3) continue;
      const d = `M${n(x(k) - th / 2)} ${n(a)}H${n(x(k) + th / 2)}V${n(b)}H${n(x(k) - th / 2)}Z`;
      if (k < fall) up += d; else if (v < 0) red += `M${n(x(k))} ${n(a)}V${n(b)}`;
    }
    if (up) out.push(P.path("months", up, I.ink));
    if (red) out.push({ t: "path", k: "short", a: { d: red, fill: "none", stroke: I.red, "stroke-width": n(Math.min(2.2 * z, gap * .3)), "stroke-dasharray": `${n(9 * z)} ${n(5 * z)}` } });
    const way = (a, b) => { let d = ""; for (let k = a; k <= b && k < end.length; k++) d += (d ? "L" : "M") + n(x(k)) + " " + n(y(end[k])); return d; };
    out.push({ t: "path", k: "way", a: { d: way(0, Math.min(H, fall)), fill: "none", stroke: I.ink, "stroke-width": n(5 * z), "stroke-linejoin": "round" } });
    if (fall < H) out.push({ t: "path", k: "way2", a: { d: way(fall, H), fill: "none", stroke: I.red, "stroke-width": n(3 * z), "stroke-linejoin": "round", "stroke-dasharray": `${n(11 * z)} ${n(6 * z)}` } });
    out.push(P.line("nil", o.x - 22 * z, y(0), o.x + o.w, y(0), I.ink, 2.4 * z));
    if (l.out != null && l.out <= H) {
      const xo = x(l.out), s = `Runs out in ${day(st, l.out)}`, w1 = P.wide(s, o.size, 600), right = xo + 14 * z + w1 <= o.x + o.w, up = o.above || 0, tx = up ? Math.max(o.x + w1 / 2 - 40, Math.min(o.x + o.w - w1 / 2, xo)) : right ? xo + 14 * z : xo - 14 * z, at = up ? "middle" : right ? "start" : "end", ty = up ? o.y - up : o.y + o.size;
      out.push(P.line("outline", xo, o.y - (up ? up - 6 : 0), xo, y(0), I.red, 2.2 * z), P.text("out", tx, ty, s, o.size, I.red, { at, weight: 600, halo: I.paper, haloed: 7 * z }), ...(up ? [] : [P.text("out2", tx, ty + o.size * 1.25, "Month " + l.out, o.size * .85, I.red, { at, halo: I.paper, haloed: 7 * z })]));
    }
    hot.push({ k: "b-cash", kind: "bar", id: "cash", point: true, x: x(0) - o.grip / 2, y: y(end[0]) - o.grip / 2, w: o.grip, h: o.grip, cap: y(end[0]), up: true, label: "Cash at the start" });
    const hold = Math.max(1, Math.min(H, Math.round(Math.min(l.out || H, H) * .5)));
    hot.push({ k: "b-costs", kind: "bar", id: "costs", at: hold, point: true, x: x(hold) - o.grip / 2, y: y(end[hold]) - o.grip / 2, w: o.grip, h: o.grip, cap: y(end[hold]), up: true, label: "Costs a month, by pulling the line" });
    return { x, y, per: o.h / (geo.hi - geo.lo) };
  }
  /* months along the bottom, black and open by turns, with their names */
  function calendar(out, st, H, o, I) {
    const z = o.z, by = [1, 2, 3, 6, 12, 24].find(b => o.w / H * b > o.size * 4.2) || 24, x = k => o.x + k / H * o.w;
    for (let k = 0; k <= H; k += by) {
      if (k + by / 2 <= H && k + by <= H + by / 2) out.push(P.box("cal" + k, x(k), o.y, x(Math.min(H, k + by / 2)) - x(k), 7 * z, I.soft));
      if (k) { const [m, yr] = day(st, k).split(" "), s = by >= 12 ? m.slice(0, 3) + " " + yr : m.slice(0, 3) + (k === by || m === "January" || +root.Given.month(st.from, k - 1 - by).split(" ")[1] !== +yr ? " " + yr : ""); out.push(P.text("cn" + k, x(k), o.y + 7 * z + o.size * 1.15, s, o.size, I.soft, { at: k === H ? "end" : "middle" })); }
    }
    out.push({ t: "rect", k: "cal", a: { x: n(o.x), y: n(o.y), width: n(o.w), height: n(7 * z), fill: "none", stroke: I.soft, "stroke-width": n(1.2 * z) } });
  }
  /* what one change would buy, on the same months */
  function changes(out, st, H, o, I) {
    const l = S.lasts(st), list = S.lastsBuys(st), z = o.z, x = k => o.x + k / H * o.w, whole = S.YEARS * 12;
    out.push(P.text("ct", o.left, o.y, l.out == null ? "What one change would do" : "What one change would buy", o.size * .95, I.soft, { italic: true }));
    /* the months, counted along the head of the list, and where the cash ends as things stand */
    const now = Math.min(H, l.out == null ? whole : l.out), ms = o.size * .84, my = o.stack ? o.y + o.size * 1.7 : o.y, given = l.out == null ? "" : `month ${now}, as given`, nx = Math.max(x(0) + P.wide(given, ms, 600) / 2, x(now));
    if (given) out.push(P.text("cm", nx, my, given, ms, I.ink, { at: "middle", weight: 600 }));
    /* the end first, then the rest where there is room for them */
    const by = [6, 12, 24, 60].find(b => o.w / H * b > ms * 4) || 60, taken = given ? [[nx - P.wide(given, ms, 600) / 2, nx + P.wide(given, ms, 600) / 2]] : [], top = Math.floor(H / by) * by;
    for (let k = top; k >= 0; k -= by) {
      const s = k + (k === top ? " months" : ""), w = P.wide(s, ms), end = x(k) + w / 2 > o.right, a = end ? x(k) - w : x(k) - w / 2;
      if (taken.some(([p, q]) => a < q + ms && a + w > p - ms)) continue;
      taken.push([a, a + w]); out.push(P.text("cm" + k, x(k), my, s, ms, I.soft, { at: end ? "end" : "middle" }));
    }
    let y = my + o.size * .5; out.push(P.line("c0", o.left, y, o.right, y, I.ink, o.size / 16));
    list.forEach(i => {
      y += o.row; const c = o.stack ? y - o.row * .27 : y - o.row / 2, h = o.bar / 2, k = "c-" + i.key, had = now, has = Math.min(H, i.then.out == null ? whole : i.then.out), a = x(Math.min(had, has)), b = x(Math.max(had, has));
      out.push(P.text(k + "n", o.left, o.stack ? y - o.row * .62 : c + o.size * .33, WHAT[i.key](i), o.size, I.ink));
      /* what there is already is one plain rule; only the months gained or lost have weight */
      if (a - x(0) > 1) out.push(P.line(k + "w", x(0), c, a, c, I.ink, 1.8 * z), P.line(k + "wt", a, c - h, a, c + h, I.ink, 1.8 * z));
      /* the heavy line says where it ends; a change with no end is drawn as a point, going on past the plate */
      const endless = i.more > 0 && i.then.out == null, tip = 14 * z;
      if (endless && b - a > tip * 2) out.push(P.path(k + "s-cut", P.cut(a, c - h, b - tip, c + h, { rise: true, to: "right", gap: P.CUT.better.gap * z, thin: P.CUT.better.thin * z, thick: P.CUT.better.thick * z }), I.ink),
        { t: "path", k: k + "s-edge", a: { d: `M${n(b - tip)} ${n(c - h)}H${n(a)}V${n(c + h)}H${n(b - tip)}L${n(b)} ${n(c)}Z`, fill: "none", stroke: I.ink, "stroke-width": n(1.4 * z) } });
      else if (b - a > 1) out.push(...P.step(k + "s", a, c - h, b, c + h, i.more > 0, i.more > 0 ? "right" : "left", i.more > 0 ? "better" : "worse", I.ink, z).filter(nd => i.then.out != null || i.more <= 0 || !nd.k.endsWith("-cap")));
      const s = buys(i, l) || (i.then.out == null ? "does not run out" : "runs out in month " + i.then.out);
      out.push(P.text(k + "t", o.stack ? o.right : x(0) - 34, o.stack ? y - o.row * .62 : c + o.size * .33, s, o.size, I.ink, { at: "end" }), P.line(k + "r", o.left, y, o.right, y, I.faint, o.size / 22));
    });
    return y;
  }
  /* what stands at the foot */
  /* three figures that add as printed: more decimals until they do */
  function month1(st, l) {
    const v = [+st.takings * +st.margin / 100, +st.costs, l.net[0]].map(x => S.near(x, 0)); let places = st.dec;
    while (places < st.dec + 4 && S.rounded(v[0], 0, places) - S.rounded(v[1], 0, places) !== S.rounded(v[2], 0, places)) places++;
    const p = v.map(b => S.show(b, { unit: 0, places, minus: st.neg === "minus" }));
    return `The first month brings in ${p[0]} and spends ${p[1]}: ${p[2]}.`;
  }
  function foot(st) {
    const l = S.lasts(st), low = l.end[l.low], recovers = l.out != null && l.net[l.net.length - 1] >= 0 && l.low < S.YEARS * 12;
    const first = month1(st, l);
    if (l.out == null) return [first, l.low ? `Lowest at ${f(st, low)}, in ${day(st, l.low)}.` : ""];
    return [first, recovers ? `Another ${sz(st, -low)} at the start would see it through to ${day(st, l.low + 1)}, when it turns.` : ""];
  }
  const share = st => "A month\u2019s cash is takings times margin, less costs.";

  function wide(st, o) {
    const I = o.inks, laid = o.laid || lay(st), geo = o.geo || laid.geo, out = [], hot = [], L = 96, R = 1824;
    if (I.paper) out.push(P.box("paper", 0, 0, 1920, 1080, I.paper));
    const head = st.head == null ? heading(st) : st.head, sy = P.headWide(st, out, hot, head, unit(st), I), top = sy + 74, X0 = 640, W = R - X0, low = 704, base = low - 92;
    G.draw(out, hot, st, { x: L, y: top, w: 400, size: 22, row: Math.min(50, (low - top - 60) / 6) }, I);
    const p = field(out, hot, st, geo, { x: X0, min: 510, w: W, y: top - 6, h: base - top + 6, z: .95, size: 25, small: 20, grip: 44 }, I);
    calendar(out, st, geo.H, { x: X0, w: W, y: base, z: .95, size: 20 }, I);
    changes(out, st, geo.H, { left: L, right: R, x: X0, w: W, y: low, row: 43, bar: 22, size: 22, z: .75 }, I);
    out.push(P.line("foot", L, 968, R, 968, I.hair, 1.2));
    const [a, b] = foot(st), red = S.lasts(st).out != null;
    out.push(P.text("v1", L, 1004, a, 29, I.ink)); if (b) out.push(P.text("v2", R, 1004, b, 29, red ? I.red : I.ink, { at: "end", italic: red }));
    P.sourceWide(st, out, hot, share(st), I);
    return { w: 1920, h: 1080, nodes: out, hot, laid, head, scale: { perUnit: p.per, across: false } };
  }
  function tall(st, o) {
    const I = o.inks, W = o.width, L = 16, room = W - 32, laid = o.laid || lay(st), geo = o.geo || laid.geo, out = [], hot = [], head = st.head == null ? heading(st) : st.head;
    let y = P.headTall(st, out, hot, head, unit(st), W, I) + 40;
    y = G.draw(out, hot, st, { x: L, y, w: room, size: 15.5, row: 38 }, I) + 54;
    const x0 = L + 44, w = room - 44, p = field(out, hot, st, geo, { x: x0, min: 3, w, y, h: 210, z: .62, size: 15, small: 13, grip: 44, ticks: 4, above: 14 }, I); y += 210;
    calendar(out, st, geo.H, { x: x0, w, y, z: .62, size: 13 }, I); y += 58;
    y = changes(out, st, geo.H, { left: L, right: W - L, x: x0, w, y, row: 58, bar: 17, size: 15.5, z: .6, stack: true }, I) + 34;
    foot(st).filter(Boolean).forEach((s, i) => { const red = i && S.lasts(st).out != null, l = P.wrap(s, room, 16.5, { italic: red }); out.push(...P.block("v" + i, L, y, l, 16.5, 22, red ? I.red : I.ink, { italic: red })); y += l.length * 22 + 4; });
    y += 4; const l = P.wrap(share(st), room, 14.5); out.push(...P.block("note", L, y, l, 14.5, 19, I.soft)); y += l.length * 19 + 6;
    y = P.sourceTall(st, out, hot, y, W, I); out.unshift(P.box("paper", 0, 0, W, y, I.paper));
    return { w: W, h: Math.round(y), nodes: out, hot, laid, head, scale: { perUnit: p.per, across: false } };
  }

  /* ------------------------------------------------------------ the workbook: ten years of months, as given and with each change */
  function book(st) {
    const T = (v, s) => ({ v, s }), pct = v => S.plain(S.exact(v, 0) / 100n, 0), rows = [], put = r => rows.push(r), l = S.lasts(st), head = st.head == null ? heading(st) : st.head, list = S.lastsBuys(st), whole = S.YEARS * 12;
    const cols = ["costs", "takings", "margin", "grow", "cash"].map(k => list.find(i => i.key === k)), first = 18, last = first + whole, at = "BCDEFG";
    put([T(head, "title")]); put([T([st.sub, unit(st)].filter(Boolean).join(", "), "soft")]); put([]);
    put([T("", "head"), T("As given", "headnum")].concat(cols.map(i => T(WHAT[i.key]({ by: "" + i.by }), "headnum"))));
    put([T("Changed by"), null].concat(cols.map(i => ({ n: pct(i.by), s: "inpct" }))));
    [["cash", "Cash at the start"], ["takings", "Takings in month 1"], ["grow", "Their growth a month"], ["margin", "Margin"], ["costs", "Costs a month"]].forEach(([key, label], r) => {
      const money = key === "cash" || key === "takings" || key === "costs", row = 6 + r, val = v => money ? v : pct(v);
      put([T(label), { n: val(st[key]), s: money ? "in" : "inpct" }].concat(cols.map((i, c) => { const cl = at[c + 1]; return { f: i.key !== key ? `$B${row}` : money ? `$B${row}*(1${key === "costs" ? "-" : "+"}${cl}$5)` : `$B${row}+${cl}$5`, n: val(i.key === key ? i.to : st[key]), s: money ? "calc" : "calcpct" }; })));
    });
    put([]);
    const all = [l].concat(cols.map(i => i.then)), range = c => `${at[c]}${first + 1}:${at[c]}${last}`, never = `not in ${whole} months`;
    put([T("Month it runs out", "says")].concat(all.map((t, c) => { const fx = `IF(COUNTIF(${range(c)},"<-0.000000001")=0,"${never}",MATCH(TRUE,INDEX(${range(c)}<-0.000000001,0),0))`; return t.out == null ? { f: fx, n: never, text: true, s: "says" } : { f: fx, n: t.out, s: "count" }; })));
    put([T("Months more than as given"), null].concat(cols.map((i, c) => { const cl = at[c + 1], fx = `IF(ISNUMBER(${cl}12),${cl}12-1,${whole})-IF(ISNUMBER($B12),$B12-1,${whole})`; return { f: fx, n: i.more, s: "count" }; })));
    put([T("Lowest closing cash")].concat(all.map((t, c) => ({ f: `MIN(${at[c]}${first}:${at[c]}${last})`, n: t.end[t.low], s: "calc" })))); put([]);
    put([T("Closing cash, month by month", "says")]); put([T("Month", "head"), T("As given", "headnum")].concat(cols.map(i => T(WHAT[i.key](i), "headnum"))));
    for (let k = 0; k <= whole; k++) { const i = first + k; put([{ n: String(k), s: "count" }].concat(all.map((t, c) => ({ f: k ? `${at[c]}${i - 1}+${at[c]}$7*(1+${at[c]}$8)^($A${i}-1)*${at[c]}$9-${at[c]}$10` : at[c] + "6", n: t.end[k], s: "calc" })))); }
    return { head, places: st.dec, sheets: [{ name: "Cash", cols: [30, 16, 20, 22, 24, 24, 26], rows }] };
  }

  const nudge = (st, h, by) => G.nudge(st, h.key || h.id, h.id === "costs" ? -by : by);
  X.lasts = {
    title: "How long the cash lasts", short: "Cash", samples: [["The sample again", start]], start, empty: null, lay, wide, tall, book, scaleOf: g => ({ H: g.H, lo: g.lo, hi: g.hi }),
    get: (st, h) => h.field === "given" ? G.get(st, h.key) : h.field === "head" ? (st.head == null ? heading(st) : st.head) : st[h.field],
    set(st, h, text) {
      if (h.field === "given") return G.set(st, h.key, text);
      text = text.replace(/\s+/g, " ").trim();
      if (h.field === "head") st.head = text && text !== heading(st) ? text : null; else st[h.field] = text;
      return "";
    },
    canMove: () => true, nudge, speak: (st, h) => G.say(st, h.key || h.id), now: (st, h) => +st[h.id],
    /* the start of the line is the cash; anywhere else on it, pulling up or down changes what is spent a month */
    grab(st, h) {
      const was = S.exact(st[h.id], 0), one = 10n ** BigInt(S.KEEP - st.dec), per = h.id === "costs" ? -1 / h.at : 1;
      return { was: { id: h.id }, move(by, grain) {
        const units = Math.abs(grain * per) * Math.pow(10, st.dec), snap = 10n ** BigInt(Math.max(0, Math.floor(Math.log10(Math.max(units, 1)))));
        const step = BigInt(Math.round(by * per * Math.pow(10, st.dec) / Number(snap))) * snap;
        st[h.id] = S.plain(step === 0n ? was : (S.rounded(was, 0, st.dec) + step) * one, 0);
      } };
    },
    verdict: st => heading(st) + ".",
    tell(st) { const out = [["", "Pull the line at either ring, type over a figure in the table, or drag the figure sideways."]]; if (st.head != null) out.push(["do", "suggest", "Suggest a heading"]); return out; },
    act(st, what) { if (what === "suggest") st.head = null; return {}; },
    settings: [["out", "The figures are in", "pick", [[0, "single units"], [3, "thousands"], [6, "millions"], [9, "billions"]]], ["cur", "Money sign", "text"], ["dec", "Decimals", "one", [[0, "0"], [1, "1"], [2, "2"]]], ["neg", "A fall is printed", "one", [["brackets", "(3.6)"], ["minus", "\u22123.6"]]],
      ["ink", "The ink", "one", [["gold", "ink and gold"], ["black", "ink only"]]],
      ["dCosts", "Costs lower by", "figure", "per cent"], ["dTakings", "Takings higher by", "figure", "per cent"], ["dMargin", "Margin better by", "figure", "points"], ["dGrow", "Growth faster by", "figure", "points"], ["dCash", "More cash by", "figure", "per cent"]],
    value: (st, k) => (k === "ink" ? (st.ink === "black" ? "black" : "gold") : st[k]),
    choose(st, k, v) { if (/^d[A-Z]/.test(k)) return root.Given.amount(st, k, v, this.settings.find(s => s[0] === k)[1]); st[k] = v; return ""; },
    about: ["Each month the takings, times the margin, come in and the costs go out. What is left is added to the cash. Takings then grow by the rate given.", "The cash is out in the first month that would end below nil. From there the line is drawn in the second ink, because nothing pays for those months.",
      "Each change under the line is made on its own, with everything else as given. Ten years are worked out, month by month.", "Timing inside a month, tax, interest and money owed either way are left out. A plan for a real company needs them."]
  };
})(window);
