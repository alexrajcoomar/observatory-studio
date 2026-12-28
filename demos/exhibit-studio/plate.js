/* The drawing. A plate is a list of plain nodes {t: tag, k: key, a: attributes, c: children or text}.
   The same list is patched into the page, written out as an SVG file and turned into a PNG, so what is
   seen is what is taken away. Sizes are in plate units: 1920 by 1080 for the wide plate. */
(function (root) {
  "use strict";
  const S = root.Sums;

  /* ------------------------------------------------------------ inks and type */
  const INKS = {
    light: { page: "#f6f3ec", paper: "#fcfaf5", ink: "#17191c", soft: "#55524b", hair: "#aaa69c", faint: "#dfdbd1", red: "#8f2d1f", gold: "#8a5a18" },
    dark: { page: "#0b0d10", paper: "#11151b", ink: "#ece8df", soft: "#9aa3ad", hair: "#59606a", faint: "#262c34", red: "#e8a08f", gold: "#d4a853" }
  };
  /* Gold is what can be taken hold of, and the answer once it is proved. For a paper printed in one
     colour the gold is left out and the plate loses nothing but the colour. */
  const PLAIN = { light: { gold: "#17191c" }, dark: { gold: "#ece8df" } };
  const inksOf = (theme, ink) => Object.assign({}, INKS[theme], ink === "black" ? PLAIN[theme] : null);
  const SERIF = "'Source Serif 4','Source Serif Pro',Georgia,'Times New Roman',serif";
  const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  function wide(text, size, weight, italic) {
    const cap = Math.min(60, size);                  // the face is drawn anew for each size, up to 60
    pen.font = (italic && leans(text) ? "italic " : "") + (weight || 400) + " " + cap + "px " + SERIF;
    return pen.measureText(text).width * size / cap;
  }

  /* ------------------------------------------------------------ nodes */
  const n = v => String(Math.round(v * 100) / 100);
  const line = (k, x1, y1, x2, y2, ink, w, more) => ({ t: "path", k, a: Object.assign({ d: `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, fill: "none", stroke: ink, "stroke-width": w }, more) });
  const box = (k, x, y, w, h, ink) => ({ t: "rect", k, a: { x: n(x), y: n(y), width: n(Math.max(0, w)), height: n(Math.max(0, h)), fill: ink } });
  const path = (k, d, ink) => ({ t: "path", k, a: { d, fill: ink } });
  const leans = s => !/[\u00c0-\u024f]/.test(s);      // the italic we carry has no accented letters
  function text(k, x, y, s, size, ink, o) {
    o = o || {};
    const a = { x: n(x), y: n(y), "font-size": n(size), fill: ink, style: `font-variation-settings:"opsz" ${n(Math.max(8, Math.min(60, size)))}` };
    if (o.at) a["text-anchor"] = o.at;
    if (o.weight) a["font-weight"] = o.weight;
    if (o.italic && leans(s)) a["font-style"] = "italic";
    if (o.track) a["letter-spacing"] = n(o.track);
    if (o.halo) Object.assign(a, { stroke: o.halo, "stroke-width": o.haloed || 6, "stroke-linejoin": "round", "paint-order": "stroke" });
    return { t: "text", k, a, c: String(s) };
  }
  /* words over several lines */
  const block = (k, x, y, lines, size, lead, ink, o) => lines.map((s, i) => text(k + i, x, y + i * lead, s, size, ink, o));

  /* Break words into lines no wider than w. A word wider than that is broken itself, so nothing is cut off. */
  function wrap(s, w, size, o) {
    o = o || {};
    const fits = t => wide(t, size, o.weight, o.italic) <= w, out = [];
    let cur = "";
    String(s).trim().split(/\s+/).forEach(word => {
      if (cur && fits(cur + " " + word)) { cur += " " + word; return; }
      if (cur) { out.push(cur); cur = ""; }
      while (!fits(word) && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && !fits(word.slice(0, cut) + "-")) cut--;
        if (word.length - cut < 3 && cut > 4) cut = word.length - 3;
        out.push(word.slice(0, cut) + "-"); word = word.slice(cut);
      }
      cur = word;
    });
    if (cur) out.push(cur);
    return out.length ? out : [""];
  }
  /* The largest size at which the words take no more than so many lines. */
  function fit(s, w, sizes, max, o) {
    for (const size of sizes) { const l = wrap(s, w, size, o); if (l.length <= max && !(size > sizes[sizes.length - 1] && l.some(x => /[^\s]-$/.test(x) && !String(s).includes(x)))) return { size, lines: l }; }
    const size = sizes[sizes.length - 1];
    return { size, lines: wrap(s, w, size, o) };
  }

  /* ------------------------------------------------------------ the burin: ruled lines that swell */
  /* Lines across a box, each a thin four sided shape, thin where the step starts and thick where it arrives.
     rise: lines climb to the right. to: the side it arrives at, "top", "bottom", "right" or "left". */
  function cut(x0, y0, x1, y1, o) {
    if (x1 - x0 < .5 || y1 - y0 < .5) return "";
    const slope = o.slope || 1, lean = o.rise ? -slope : slope, step = o.gap * Math.sqrt(1 + slope * slope);
    const along = { top: (x, y) => (y1 - y) / (y1 - y0), bottom: (x, y) => (y - y0) / (y1 - y0), right: (x) => (x - x0) / (x1 - x0), left: (x) => (x1 - x) / (x1 - x0) }[o.to];
    const half = (x, y) => (o.thin + (o.thick - o.thin) * Math.max(0, Math.min(1, along(x, y)))) * Math.sqrt(1 + slope * slope) / 2;
    const drop = lean * (x1 - x0), lowest = y0 - Math.max(0, drop) - step, highest = y1 - Math.min(0, drop) + step;
    /* rule from a fixed corner so the lines stand still while the box grows */
    const anchor = o.level ? lean * x0 : o.to === "top" ? y1 : y0;      // level: lines run on from one box into the next
    let d = "";
    for (let c = anchor + Math.ceil((lowest - anchor) / step) * step; c <= highest; c += step) {
      const yb = c + drop, a = half(x0, c), b = half(x1, yb);
      let p = [[x0, c - a], [x1, yb - b], [x1, yb + b], [x0, c + a]];
      p = clip(clip(p, y0, 1), y1, -1);
      if (p.length > 2) d += "M" + p.map(q => n(q[0]) + " " + n(q[1])).join("L") + "Z";
    }
    return d;
  }
  /* keep the part of a shape below (side 1) or above (side -1) a level line */
  function clip(p, y, side) {
    const out = [], inside = q => (q[1] - y) * side >= 0;
    p.forEach((q, i) => {
      const r = p[(i + 1) % p.length];
      if (inside(q)) out.push(q);
      if (inside(q) !== inside(r)) { const t = (y - q[1]) / (r[1] - q[1]); out.push([q[0] + (r[0] - q[0]) * t, y]); }
    });
    return out;
  }
  const CUT = {
    plain: { gap: 9.5, thin: 1.1, thick: 5 },
    better: { gap: 9.5, thin: .9, thick: 3.6 },
    worse: { gap: 9.5, thin: 3, thick: 7.4 }
  };
  const tone = (amount, fall) => (fall === "good" || fall === "bad") && amount !== 0n ? ((amount > 0n) === (fall === "bad") ? "better" : "worse") : "plain";

  /* One step: its ruled lines, a hairline round it and the heavy line where it arrives. */
  function step(k, x0, y0, x1, y1, rise, to, way, ink, scale, hold) {
    const c = CUT[way], z = scale || 1, h = 1.4 * z, cap = 5 * z, out = [];
    const d = cut(x0, y0, x1, y1, { rise, to, gap: c.gap * z, thin: c.thin * z, thick: c.thick * z });
    if (d) out.push(path(k + "-cut", d, ink));
    out.push({ t: "rect", k: k + "-edge", a: { x: n(x0), y: n(y0), width: n(x1 - x0), height: n(Math.max(.01, y1 - y0)), fill: "none", stroke: ink, "stroke-width": n(h) } });
    const over = 7 * z;
    if (to === "top") out.push(box(k + "-cap", x0 - over, y0 - cap / 2, x1 - x0 + 2 * over, cap, hold || ink));
    if (to === "bottom") out.push(box(k + "-cap", x0 - over, y1 - cap / 2, x1 - x0 + 2 * over, cap, hold || ink));
    if (to === "right") out.push(box(k + "-cap", x1 - cap / 2, y0 - over, cap, y1 - y0 + 2 * over, hold || ink));
    if (to === "left") out.push(box(k + "-cap", x0 - cap / 2, y0 - over, cap, y1 - y0 + 2 * over, hold || ink));
    return out;
  }
  /* The gap: an open box with a broken edge and a wide lattice, in the second ink. */
  function open(k, x0, y0, x1, y1, ink, scale) {
    const z = scale || 1, o = { gap: 15 * z, thin: 1.3 * z, thick: 1.3 * z, to: "top" };
    return [
      path(k + "-a", cut(x0, y0, x1, y1, Object.assign({ rise: true }, o)) || "M0 0", ink),
      path(k + "-b", cut(x0, y0, x1, y1, Object.assign({ rise: false }, o)) || "M0 0", ink),
      { t: "rect", k: k + "-edge", a: { x: n(x0), y: n(y0), width: n(x1 - x0), height: n(Math.max(.01, y1 - y0)), fill: "none", stroke: ink, "stroke-width": n(3 * z), "stroke-dasharray": `${n(11 * z)} ${n(6 * z)}` } }
    ];
  }

  /* a rule that is drawn across when it is first earned; the page does the drawing, a file just has the line */
  const RULED = { class: "ruled", pathLength: 1 };

  /* ------------------------------------------------------------ the scale */
  function nice(span, about) {
    const raw = span / about, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  function range(levels, zero) {
    let lo = Math.min(...levels), hi = Math.max(...levels);
    const low = lo, span = hi - lo;
    let cutAt = 0;
    if (zero !== "zero" && low > 0 && span > 0 && span < .25 * hi) { const st = nice(span, 4); cutAt = Math.max(0, Math.floor((low - span * .45) / st) * st); }
    lo = Math.min(cutAt, lo); hi = Math.max(0, hi);
    if (hi === lo) hi = lo + 1;
    return { lo, hi, cut: cutAt };
  }

  /* ------------------------------------------------------------ the bridge, worked into places */
  const level = (b, unit) => Number(b) / Math.pow(10, S.KEEP + unit);
  const how = st => ({ unit: st.out, places: st.dec, minus: st.neg === "minus" });
  function lay(st, hold) {
    const br = S.bridge(st.rows, st.inn, st.follow), u = st.out, levels = [];
    br.items.forEach(i => { levels.push(level(i.to, u)); if (i.kind === "step" || i.kind === "gap") levels.push(level(i.from, u)); });
    const r = range(levels, st.zero), geo = { lo: r.lo, hi: r.hi, at: {} };
    if (hold) { geo.lo = Math.min(hold.lo, r.lo < hold.lo ? r.lo : hold.lo); geo.hi = Math.max(hold.hi, r.hi); r.cut = hold.cut; }
    const count = br.items.length;
    br.items.forEach((i, at) => {
      const total = i.kind !== "step" && i.kind !== "gap";
      geo.at[i.id] = { x: (at + .5) / count, w: 1 / count, from: total ? r.cut : level(i.from, u), to: level(i.to, u) };
    });
    return { br, geo, cut: r.cut, tick: nice(geo.hi - geo.lo, 5) };
  }
  /* the text of a scale mark: as few decimals as its spacing needs */
  function mark(v, tick, st) {
    const places = Math.max(0, Math.min(6, -Math.floor(Math.log10(tick) + 1e-9)));
    const s = Math.abs(v).toFixed(places).replace(/^\d+/, m => m.replace(/\B(?=(\d{3})+$)/g, ","));
    return Math.abs(v) < tick / 1e6 ? "0" : v < 0 ? (st.neg === "minus" ? "\u2212" + s : "(" + s + ")") : s;
  }
  const UNIT = { 0: "", 3: "thousands", 6: "millions", 9: "billions" };
  const said = st => st.pct ? "per cent" : [st.cur, UNIT[st.out]].filter(Boolean).join(" ");

  /* The sum in words and figures, for the foot of the plate. */
  function footing(st, br) {
    const f = checkText(st, br).fmt, parts = [f(br.open)];
    if (br.up !== 0n || br.down === 0n) parts.push(" + " + f(br.up));
    if (br.down !== 0n) parts.push(" \u2212 " + f(br.down));
    return parts.join("") + " = ";
  }
  /* one quiet line about rounding, or nothing */
  function rounding(st, br) {
    const p = S.printed(br, how(st)), d = q => { const s = S.digits(q, st.dec); return q < 0n ? (st.neg === "minus" ? "\u2212" + s : "(" + s + ")") : s; };
    if (p.adds && p.lines) return checkText(st, br).places > st.dec ? "The bars are rounded. The check uses the full amounts." : "";
    if (p.first) return `The figures are rounded: as printed they add to ${d(p.first.adds)}, not ${d(p.first.says)}. Unrounded, ${br.foots ? "they foot" : "the difference is the one shown"}.`;
    return "The figures are rounded, so a printed sum may differ in its last digit. Unrounded, " + (br.foots ? "they foot." : "the difference is the one shown.");
  }
  const suggested = st => S.heading(S.bridge(st.rows, st.inn, st.follow), how(st));

  /* ------------------------------------------------------------ what every plate has: a heading, a foot */
  /* One line if it can be had at a good size, else two of nearly equal length: no word left alone. */
  function headed(s, w, sizes, max, one) {
    const single = fit(s, w, sizes.filter(z => z >= one).concat(1), 1);
    if (single.size > 1) return single;
    const ht = fit(s, w, sizes, max); let lo = w * .5, hi = w;
    if (wide(ht.lines[ht.lines.length - 1], ht.size) > w * .45) return ht;
    for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (wrap(s, m, ht.size).length <= ht.lines.length && !wrap(s, m, ht.size).some((l, q) => /[^\s]-$/.test(l) && !ht.lines.includes(l))) hi = m; else lo = m; }
    return ht.lines.length > 1 ? { size: ht.size, lines: wrap(s, hi, ht.size) } : ht;
  }
  function headWide(st, out, hot, head, unit, I) {
    const L = 96, right = 1824, room = right - L, ht = headed(head, room, [62, 57, 52, 47, 42, 38], 2, 52), lead = ht.size * 1.16;
    out.push({ t: "rect", k: "frame", a: { x: 14, y: 14, width: 1892, height: 1052, fill: "none", stroke: I.hair, "stroke-width": 1.2 } });
    out.push(...block("head", L, 128, ht.lines, ht.size, lead, I.ink));
    hot.push({ k: "head", nk: "head", kind: "text", field: "head", x: L, y: 128 - ht.size, w: room, h: lead * ht.lines.length + 8, size: ht.size, lead, value: head, label: "Heading", many: true });
    out.push(text("no", L, 60, st.no.toUpperCase(), 19, I.soft, { track: 3 }));
    hot.push({ k: "no", nk: "no", kind: "text", field: "no", x: L, y: 38, w: 260, h: 30, size: 19, value: st.no, label: "Exhibit number" });
    const sy = 128 + lead * (ht.lines.length - 1) + 50, whole = st.sub + (unit ? (st.sub ? ", " : "") + unit : ""), size = Math.min(28, 28 * (right - L) / wide(whole, 28)), sw = wide(st.sub, size);
    out.push(text("sub", L, sy, st.sub, size, I.soft));
    if (unit) out.push(text("unit", L + sw, sy, (st.sub ? ", " : "") + unit, size, I.soft));
    hot.push({ k: "sub", nk: "sub", kind: "text", field: "sub", x: L, y: sy - 28, w: Math.max(sw + 8, 260), h: 38, size, value: st.sub, label: "What is measured" });
    return sy;
  }
  function sourceWide(st, out, hot, note, I) {
    const L = 96, right = 1824, size = 21, nw = note ? wide(note, size, 400, true) + 40 : 0, src = Math.min(size, size * (right - L - nw) / wide(st.src || " ", size, 400, true));
    out.push(text("src", L, 1042, st.src, src, I.soft, { italic: true }));
    hot.push({ k: "src", nk: "src", kind: "text", field: "src", x: L, y: 1020, w: Math.max(420, wide(st.src, src, 400, true) + 10), h: 32, size: src, italic: true, value: st.src, label: "Source" });
    if (note) out.push(text("rnd", right, 1042, note, size, I.soft, { at: "end", italic: true }));
  }
  function headTall(st, out, hot, head, unit, W, I) {
    const L = 16, room = W - 32, ht = headed(head, room, W > 560 ? [38, 34, 30] : [27, 25, 23], W > 560 ? 3 : 4, 25), lead = ht.size * 1.17;
    let y = 30;
    out.push(text("no", L, y, st.no.toUpperCase(), 13, I.soft, { track: 1.7 }));
    hot.push({ k: "no", nk: "no", kind: "text", field: "no", x: L, y: y - 20, w: 150, h: 30, size: 13, value: st.no, label: "Exhibit number" });
    y += lead + 6;
    out.push(...block("head", L, y, ht.lines, ht.size, lead, I.ink));
    hot.push({ k: "head", nk: "head", kind: "text", field: "head", x: L, y: y - ht.size, w: room, h: lead * ht.lines.length + 8, size: ht.size, lead, value: head, label: "Heading", many: true });
    y += lead * (ht.lines.length - 1) + 26;
    const both = wrap(st.sub + (unit ? (st.sub ? ", " : "") + unit : ""), room, 15.5);
    out.push(...block("sub", L, y, both, 15.5, 20, I.soft));
    hot.push({ k: "sub", nk: "sub", kind: "text", field: "sub", x: L, y: y - 18, w: room, h: 20 * both.length + 8, size: 15.5, lead: 20, value: st.sub, label: "What is measured", many: true });
    return y + 20 * (both.length - 1);
  }
  function sourceTall(st, out, hot, y, W, I) {
    const L = 16, room = W - 32, sl = wrap(st.src, room, 14.5, { italic: true });
    out.push(...block("src", L, y, sl, 14.5, 19, I.soft, { italic: true }));
    hot.push({ k: "src", nk: "src", kind: "text", field: "src", x: L, y: y - 18, w: room, h: 19 * sl.length + 12, size: 14.5, lead: 19, italic: true, value: st.src, label: "Source", many: true });
    return y + 19 * sl.length;
  }
  /* a ruled scale, black and open by turns, as on the edge of a measured plate */
  function ruler(out, st, o, I) {
    const z = o.z || 1, half = o.tick / 2, at = v => o.foot - (v - o.lo) / (o.hi - o.lo) * (o.foot - o.top), rx = o.x0 - 22 * z;
    /* long marks are set smaller rather than run off the plate */
    const says = i => mark(i * half, o.tick, st), ends = [Math.ceil(o.lo / half / 2) * 2, Math.floor(o.hi / half / 2) * 2].map(says), base = o.size || 21, fs = Math.min(base, base * (rx - 12 * z - (o.min == null ? 24 : o.min)) / Math.max(1, ...ends.map(s => wide(s, base))));
    for (let i = Math.ceil(o.lo / half - 1e-9); i * half <= o.hi + half * 1e-6; i++) {
      if (i % 2) continue;
      const v = i * half, y = at(v), y2 = Math.max(o.top, at(Math.min(v + half, o.hi)));
      out.push(line("tick" + i, rx, y, o.x1, y, I.faint, 1.2 * z));
      out.push(text("mark" + i, rx - 12 * z, y + 7 * z, says(i), fs, I.soft, { at: "end" }));
      if (y - y2 > 1) out.push(box("rule" + i, rx, y2, 7 * z, y - y2, I.soft));
    }
    out.push({ t: "rect", k: "rule", a: { x: n(rx), y: n(o.top), width: n(7 * z), height: n(o.foot - o.top), fill: "none", stroke: I.soft, "stroke-width": n(1.2 * z) } });
    return at;
  }

  /* ------------------------------------------------------------ the wide plate, 1920 by 1080 */
  function bridgeWide(st, o) {
    const I = o.inks, W = 1920, H = 1080, L = 96, R = 96, out = [], hot = [];
    const laid = o.laid || lay(st), br = laid.br, geo = o.geo || laid.geo;
    // Keep small residuals legible. Very long labels stay rounded on the bars.
    const printed = Math.max(st.dec, Math.min(3, checkText(st, br).places));
    if (printed !== st.dec) st = { ...st, dec: printed };
    const h = how(st), f = b => S.show(b, h, true);
    if (I.paper) out.push(box("paper", 0, 0, W, H, I.paper));

    const head = st.head == null ? S.heading(br, h) : st.head, sy = headWide(st, out, hot, head, said(st), I);

    /* the field */
    const X0 = L + 92, X1 = W - R, count = br.items.length, pitch = (X1 - X0) / count, bw = Math.min(pitch * .62, 132), pw = pitch - 14;
    const nameSize = pitch > 150 ? 26 : pitch > 120 ? 23 : 21, sizes = [nameSize, 21, 19, 17, 15.5].filter((z, q, l) => z <= nameSize && l.indexOf(z) === q);
    const names = br.items.map(i => fit(i.name, pw, sizes, 3, { italic: i.kind === "gap" }));
    const deep = Math.max(...names.map(m => m.lines.length * m.size * 1.16)), row = 928, under = row - (st.run ? 40 : 0) - deep + 14;
    const top = sy + 92, foot = under - 42, scale = v => foot - (v - geo.lo) / (geo.hi - geo.lo) * (foot - top);

    const tick = laid.tick;
    ruler(out, st, { x0: X0, x1: X1, top, foot, lo: geo.lo, hi: geo.hi, tick }, I);

    /* connecting hairlines, under the bars */
    br.items.forEach((i, at) => {
      if (!at) return;
      const p = br.items[at - 1], a = geo.at[p.id], b = geo.at[i.id];
      const xa = X0 + a.x * (X1 - X0) + bw / 2, xb = X0 + b.x * (X1 - X0) - bw / 2, y = scale(a.to);
      out.push(line("join-" + i.id, xa, y, xb, y, I.ink, 1.4));
    });

    /* the bars */
    let fs = 36; const words = [];
    br.items.forEach(i => { const w = wide(label(i, f, h), 100, i.kind === "step" ? 400 : 600); fs = Math.min(fs, (pitch - 12) / w * 100); });
    br.items.forEach((i, at) => {
      const g = geo.at[i.id], cx = X0 + g.x * (X1 - X0), x0 = cx - bw / 2, x1 = cx + bw / 2, a = scale(g.from), b = scale(g.to), y0 = Math.min(a, b), y1 = Math.max(a, b);
      const red = i.kind === "gap", total = !red && i.kind !== "step";
      if (total) out.push(...solid("bar-" + i.id, x0, y0, x1, y1, I, { broken: laid.cut > 0, to: b <= a ? "top" : "bottom", hold: held(i, st, I) }));
      else if (red) out.push(...open("bar-" + i.id, x0, y0, x1, y1, I.red));
      else out.push(...step("bar-" + i.id, x0, y0, x1, y1, i.amount >= 0n, b <= a ? "top" : "bottom", tone(i.amount, st.fall), I.ink, 1, I.gold));
      if (o.was && o.was.id === i.id) {
        const wy = scale(o.was.to);
        out.push(line("was", x0 - 22, wy, x1 + 22, wy, I.soft, 1.6, { "stroke-dasharray": "2 5" }));
      }
      const s = label(i, f, h), ruled = i.kind === "close" && br.foots && !br.follow && !root.Exhibits.bridge.reminder(st), ly = y0 - (ruled ? 26 : 16), lw = wide(s, fs, total || red ? 600 : 400);
      words.push(text("amt-" + i.id, cx, ly, s, fs, red ? I.red : ruled ? I.gold : I.ink, { at: "middle", weight: total || red ? 600 : undefined, halo: I.paper }));
      if (o.was && o.was.id === i.id) words.push(text("was-s", cx, ly - fs - 2, "was " + o.was.says, 21, I.soft, { at: "middle", italic: true, halo: I.paper }));
      if (ruled) words.push(line("dbl1", cx - lw / 2 - 3, ly + 8, cx + lw / 2 + 3, ly + 8, I.gold, 1.8, RULED), line("dbl2", cx - lw / 2 - 3, ly + 13, cx + lw / 2 + 3, ly + 13, I.gold, 1.8, RULED));
      const nm = names[at];
      out.push(...block("name-" + i.id + "-", cx, under, nm.lines, nm.size, nm.size * 1.16, red ? I.red : I.ink, { at: "middle", italic: red }));
      const id = i.id;
      if (!red) hot.push({ k: "n-" + id, nk: "name-" + id + "-", kind: "text", field: "name", id, x: cx - pw / 2, y: under - nm.size, w: pw, h: nm.size * 1.16 * Math.max(1, nm.lines.length) + 8, size: nm.size, lead: nm.size * 1.16, align: "center", value: i.name, label: "Name of " + i.name, many: true });
      hot.push({ k: "b-" + id, kind: "bar", id, item: i.kind, x: x0 - 10, y: y0, w: bw + 20, h: Math.max(4, y1 - y0), cap: b, up: b <= a, label: i.name });
      if (!red) hot.push({ k: "a-" + id, nk: "amt-" + id, kind: "text", field: "amount", id, x: cx - Math.max(lw / 2 + 14, 40), y: ly - fs * .95, w: Math.max(lw + 28, 80), h: fs * 1.3, size: fs, weight: total ? 600 : 400, align: "center", label: "Amount of " + i.name });
    });

    /* where the steps really end, carried on to the figure that does not agree with them */
    br.gaps.forEach(g => {
      const a = geo.at[g.id], b = geo.at[g.before], lev = scale(a.from), xa = X0 + a.x * (X1 - X0) + bw / 2, xb = X0 + b.x * (X1 - X0) + bw / 2 + 16;
      if (I.paper) out.push(line("reach-h" + g.id, xa, lev, xb, lev, I.paper, 5));
      out.push(line("reach-" + g.id, xa, lev, xb, lev, I.red, 1.8, { "stroke-dasharray": "3 5" }));
    });
    out.push(...words);

    /* nil, or the foot of a scale that starts higher */
    const y = scale(Math.max(geo.lo, laid.cut || 0));
    out.push(line("nil", X0 - 22, y, X1, y, laid.cut > 0 ? I.soft : I.ink, laid.cut > 0 ? 1.2 : 2.4));

    /* running totals under the names */
    if (st.run) {
      out.push(text("run", L, row, "Runs to", 20, I.soft, { italic: true }));
      br.items.forEach(i => {
        if (i.kind !== "step" && i.kind !== "gap") return;
        out.push(text("run-" + i.id, X0 + geo.at[i.id].x * (X1 - X0), row, S.show(i.to, h), Math.min(21, fs), i.kind === "gap" ? I.red : I.soft, { at: "middle" }));
      });
    }

    /* the foot: the sum, the key, the source */
    out.push(line("foot", L, 968, W - R, 968, I.hair, 1.2));
    out.push(...verdict(st, br, L, 1006, 32, W - L - R - keyWidth(st, br, 22) - 40, I));
    out.push(...key(st, br, W - R, 1005, 22, I));
    sourceWide(st, out, hot, rounding(st, br) || (laid.cut > 0 ? "The scale starts at " + mark(laid.cut, tick, st) + "." : ""), I);
    return { w: W, h: H, nodes: out, hot, laid, head, scale: { perUnit: (foot - top) / (geo.hi - geo.lo), across: false } };
  }
  /* a gap too small for the chosen decimals is still given in figures */
  function label(i, f, h) {
    if (i.kind === "gap" && S.rounded(i.amount, h.unit, h.places) === 0n) { const s = S.size(i.amount, h); return i.amount < 0n ? (h.minus ? "\u2212" + s : "(" + s + ")") : (h.minus ? "+" : "") + s; }
    return i.kind === "step" || i.kind === "gap" ? f(i.amount) : S.show(i.amount, h);
  }
  /* a total worked out from the lines above it cannot be pulled, so its heavy line is not gold */
  const held = (i, st, I) => (i.kind === "sub" && (st.rows.find(r => r.id === i.id) || {}).v == null ? I.ink : I.gold);
  /* Opening, closing and subtotal: an amount that stands, so its lines lie square to it, closing up toward
     the end where it arrives. */
  function solid(k, x0, y0, x1, y1, I, o) {
    const z = o.scale || 1, p = 8 * z, over = 7 * z, cap = 5 * z, out = [], up = o.to === "top" || o.to === "bottom";
    const len = up ? y1 - y0 : x1 - x0, back = o.to === "top" || o.to === "left";
    let d = "";
    for (let at = 0; at < len - .3; at += p) {
      const end = Math.min(len, at + p * (.5 + .42 * at / len)), a = back ? -at : at, b = back ? -end : end;
      const from = up ? (back ? y1 : y0) : (back ? x1 : x0);
      d += up ? `M${n(x0)} ${n(from + a)}H${n(x1)}V${n(from + b)}H${n(x0)}Z` : `M${n(from + a)} ${n(y0)}V${n(y1)}H${n(from + b)}V${n(y0)}Z`;
    }
    if (d) out.push(path(k + "-cut", d, I.ink));
    out.push({ t: "rect", k: k + "-edge", a: { x: n(x0), y: n(y0), width: n(x1 - x0), height: n(y1 - y0), fill: "none", stroke: I.ink, "stroke-width": n(2 * z) } });
    const e = { top: y0, bottom: y1, left: x0, right: x1 }[o.to] - cap / 2;
    out.push(up ? box(k + "-cap", x0 - over, e, x1 - x0 + 2 * over, cap, o.hold || I.ink) : box(k + "-cap", e, y0 - over, cap, y1 - y0 + 2 * over, o.hold || I.ink));
    /* the engraver's break, where a scale does not start at nil */
    if (o.broken && len > 50 * z) {
      const m = 34 * z, t = 9 * z, w = 13 * z, l = 7 * z, y = y1 - m, x = x0 + m;
      const e = up ? [`${n(x0 - l)} ${n(y + t)}L${n(x1 + l)} ${n(y - t)}`, `${n(x1 + l)} ${n(y - t + w)}L${n(x0 - l)} ${n(y + t + w)}`]
        : [`${n(x + t)} ${n(y0 - l)}L${n(x - t)} ${n(y1 + l)}`, `${n(x - t + w)} ${n(y1 + l)}L${n(x + t + w)} ${n(y0 - l)}`];
      if (I.paper) out.push(path(k + "-gap", `M${e[0]}L${e[1]}Z`, I.paper));
      out.push({ t: "path", k: k + "-lips", a: { d: `M${e[0]}M${e[1]}`, fill: "none", stroke: I.ink, "stroke-width": n(1.8 * z) } });
    }
    return out;
  }
  // Match the precision of the two amounts being compared, even on a one-decimal chart.
  function checkText(st, br) {
    const h = how(st), g = br.gaps[0];
    const amounts = [br.open,br.up,br.down,br.sum,br.close];
    if (g) amounts.push(g.from,g.to,g.amount);
    const extra = amounts.map(v => (S.plain(v,h.unit).split(".")[1] || "").length);
    const fmt = b => S.show(b, { ...h, places: Math.max(h.places,...extra) });
    return { fmt, places: Math.max(h.places,...extra), sub: g && st.rows.find(r => r.id === g.before)?.sub,
      reminder: root.Exhibits.bridge.reminder(st) };
  }
  function verdict(st, br, x, y, most, room, I) {
    const { fmt: f, sub, reminder } = checkText(st, br);
    const says = sub && br.gaps.length === 1 ? [["v1", `Subtotal · ${f(br.gaps[0].to)} reported, ${f(br.gaps[0].from)} calculated. Not explained · ${f(br.gaps[0].amount)}.`, I.red, {}]] : br.gaps.length > 1 ? [["v1", "The sum fails in " + (["", "", "two", "three", "four"][br.gaps.length] || br.gaps.length) + " places.", I.red, {}]]
      : [["v1", footing(st, br), I.ink, {}], ["v2", f(br.sum), I.ink, { weight: 600 }]].concat(br.follow ? [["v3", "The closing figure is worked out, not checked.", I.soft, { italic: true }, .5]]
        : br.foots ? [["v3", reminder || "The totals agree.", reminder ? I.red : I.ink, { italic: true }, .5]]
          : [["v3", `The closing figure given is ${f(br.close)}.`, I.ink, {}, .5], ["v4", `Not explained: ${f(br.gaps[0].amount)}.`, I.red, { italic: true }, .35]]);
    const long = z => says.reduce((t, [, s, , o, gap]) => t + (gap || 0) * z + wide(s, z, o.weight, o.italic), 0), size = Math.min(most, most * room / long(most)), out = [];
    let at = x;
    says.forEach(([k, s, ink, o, gap]) => {
      at += (gap || 0) * size; out.push(text(k, at, y, s, size, ink, o)); const w = wide(s, size, o.weight, o.italic);
      if (k === "v2" && br.foots && !br.follow && !root.Exhibits.bridge.reminder(st)) out.push(line("v-d1", at, y + 6, at + w, y + 6, I.gold, 1.5, RULED), line("v-d2", at, y + 10, at + w, y + 10, I.gold, 1.5, RULED));
      at += w;
    });
    return out;
  }
  function keyed(st, br) {
    const steps = br.items.filter(i => i.kind === "step" && i.amount !== 0n), out = [], words = { better: ", better", worse: ", worse", plain: "" };
    if (steps.some(i => i.amount < 0n)) out.push(["down", "Down" + words[tone(-1n, st.fall)]]);
    if (steps.some(i => i.amount > 0n)) out.push(["up", "Up" + words[tone(1n, st.fall)]]);
    return out;
  }
  const keyWidth = (st, br, size) => keyed(st, br).reduce((t, e) => t + wide(e[1], size) + size * (1.55 + .55 + 1.2), -size * 1.2);
  function key(st, br, right, y, size, I) {
    const w = size * 1.55, hgt = size * .92, z = size / 31, out = [];
    let x = right;
    keyed(st, br).forEach(([k, s]) => {
      x -= wide(s, size); out.push(text("key-" + k, x, y, s, size, I.soft));
      x -= w + size * .55; const y0 = y - hgt + size * .13, y1 = y + size * .13;
      const c = CUT[tone(k === "up" ? 1n : -1n, st.fall)];
      out.push(path("key-c" + k, cut(x, y0, x + w, y1, { rise: k === "up", to: k === "up" ? "top" : "bottom", gap: c.gap * z, thin: c.thin * z, thick: c.thick * z }), I.ink));
      out.push({ t: "rect", k: "key-e" + k, a: { x: n(x), y: n(y0), width: n(w), height: n(hgt), fill: "none", stroke: I.ink, "stroke-width": n(1.7 * z) } });
      x -= size * 1.2;
    });
    return out;
  }

  /* ------------------------------------------------------------ the same on its side, for a narrow page */
  function bridgeTall(st, o) {
    const I = o.inks, W = o.width, L = 16, R = 16, out = [], hot = [];
    const laid = o.laid || lay(st), br = laid.br, geo = o.geo || laid.geo;
    // Keep small residuals legible. Very long labels stay rounded on the bars.
    const printed = Math.max(st.dec, Math.min(3, checkText(st, br).places));
    if (printed !== st.dec) st = { ...st, dec: printed };
    const h = how(st), f = b => S.show(b, h, true);
    const room = W - L - R, bg = box("paper", 0, 0, W, 10, I.paper);
    out.push(bg);
    const head = st.head == null ? S.heading(br, h) : st.head;
    let y = headTall(st, out, hot, head, said(st), W, I) + 44;

    /* the scale along the top */
    /* the amounts have a column of their own, which no bar and no joining line enters */
    let as = 18;
    br.items.forEach(i => { const w = wide(label(i, f, h), as, 600); as = Math.min(as, as * room * .5 / w); });
    const column = Math.min(room * .34, Math.max(...br.items.map(i => wide(label(i, f, h), as, i.kind === "step" ? 400 : 600))) + 16);
    const X0 = L + 1, X1 = W - R - column, scale = v => X0 + (v - geo.lo) / (geo.hi - geo.lo) * (X1 - X0), ruleY = y, tick = nice(geo.hi - geo.lo, W > 560 ? 6 : 4), half = tick / 2, under = out.length;
    const marks = [];
    for (let i = Math.ceil(geo.lo / half - 1e-9); i * half <= geo.hi + half * 1e-6; i++) {
      const v = i * half, x = scale(v), x2 = Math.min(X1, scale(Math.min(v + half, geo.hi)));
      if (i % 2) continue;
      marks.push([i, x]);
      const s = mark(v, tick, st), half2 = wide(s, 13.5) / 2;
      out.push(text("mark" + i, Math.max(L + half2, Math.min(W - R - half2, x)), y - 8, s, 13.5, I.soft, { at: "middle" }));
      if (x2 - x > 1) out.push(box("rule" + i, x, y, x2 - x, 5, I.soft));
    }
    out.push({ t: "rect", k: "rule", a: { x: n(scale(geo.lo)), y: n(y), width: n(X1 - X0), height: 5, fill: "none", stroke: I.soft, "stroke-width": 1 } });
    y += 5;

    const bh = 24, z = .74, rows = [];
    br.items.forEach(i => {
      const red = i.kind === "gap", total = !red && i.kind !== "step", ruled = i.kind === "close" && br.foots && !br.follow && !root.Exhibits.bridge.reminder(st), s = label(i, f, h), aw = wide(s, as, total || red ? 600 : 400);
      const nm = fit(i.name, room - aw - 16, [17, 16, 15], 2, { italic: red }), base = y + 32, ny = base + (nm.lines.length - 1) * 20, by = ny + 11;
      rows.push({ i, nm, s, aw, base, ny, by, red, total, ruled });
      y = by + bh;
    });
    marks.filter(([i]) => i).forEach(([i, x]) => out.splice(under, 0, line("tick" + i, x, ruleY, x, y + 8, I.faint, 1)));
    rows.forEach((r, at) => {
      if (!at) return;
      const x = scale(geo.at[rows[at - 1].i.id].to);
      out.push(line("join-" + r.i.id, x, rows[at - 1].by + bh, x, r.by, I.ink, 1));
    });
    /* nil is ruled only where it falls inside the field; at the edge the bars already start from it */
    if (geo.lo < 0) out.splice(under, 0, line("nil", scale(0), ruleY, scale(0), y + 8, I.soft, 1.2));
    const words = [];
    rows.forEach(r => {
      const i = r.i, g = geo.at[i.id], a = scale(g.from), b = scale(g.to), x0 = Math.min(a, b), x1 = Math.max(a, b), y0 = r.by, y1 = r.by + bh, id = i.id;
      if (r.total) out.push(...solid("bar-" + id, x0, y0, x1, y1, I, { broken: laid.cut > 0, scale: z, to: b >= a ? "right" : "left", hold: held(i, st, I) }));
      else if (r.red) out.push(...open("bar-" + id, x0, y0, x1, y1, I.red, z * .8));
      else out.push(...step("bar-" + id, x0, y0, x1, y1, i.amount >= 0n, b >= a ? "right" : "left", tone(i.amount, st.fall), I.ink, z, I.gold));
      if (o.was && o.was.id === id) { const wx = scale(o.was.to); out.push(line("was", wx, y0 - 9, wx, y1 + 9, I.soft, 1.3, { "stroke-dasharray": "2 3" })); }
      words.push(...block("name-" + id + "-", L, r.base, r.nm.lines, r.nm.size, 20, r.red ? I.red : I.ink, { italic: r.red, halo: I.paper }));
      words.push(text("amt-" + id, W - R, r.ny, r.s, as, r.red ? I.red : r.ruled ? I.gold : I.ink, { at: "end", weight: r.total || r.red ? 600 : undefined, halo: I.paper }));
      if (o.was && o.was.id === id) words.push(text("was-s", W - R - r.aw - 10, r.ny, "was " + o.was.says, 14, I.soft, { at: "end", italic: true, halo: I.paper }));
      if (r.ruled) words.push(line("dbl1", W - R - r.aw, r.ny + 3.5, W - R, r.ny + 3.5, I.gold, 1, RULED), line("dbl2", W - R - r.aw, r.ny + 6, W - R, r.ny + 6, I.gold, 1, RULED));
      if (!r.red) hot.push({ k: "n-" + id, nk: "name-" + id + "-", kind: "text", field: "name", id, x: L, y: r.base - 20, w: room - r.aw - 40, h: 20 * r.nm.lines.length + 8, size: r.nm.size, lead: 20, value: i.name, label: "Name of " + i.name, many: true });
      if (!r.red) hot.push({ k: "a-" + id, nk: "amt-" + id, kind: "text", field: "amount", id, x: W - R - Math.max(r.aw + 14, 84), y: r.ny - 21, w: Math.max(r.aw + 14, 84), h: 30, size: as, weight: r.total ? 600 : 400, align: "right", label: "Amount of " + i.name });
      hot.push({ k: "b-" + id, kind: "bar", id, item: i.kind, x: x0 - Math.max(14, (44 - x1 + x0) / 2), y: y0 - 6, w: Math.max(44, x1 - x0 + 28), h: 44, cap: b, up: b >= a, label: i.name, across: true });
    });
    br.gaps.forEach(g => {
      const lev = scale(geo.at[g.id].from), a = rows.find(r => r.i.id === g.id), b = rows.find(r => r.i.id === g.before);
      if (I.paper) out.push(line("reach-h" + g.id, lev, b.by, lev, b.by + bh, I.paper, 3));
      out.push(line("reach-" + g.id, lev, a.by + bh, lev, b.by + bh + 8, I.red, 1.3, { "stroke-dasharray": "2 3.5" }));
    });
    out.push(...words);
    y += 30;

    /* the foot */
    out.push(line("foot", L, y, W - R, y, I.hair, 1)); y += 28;
    const say = (k, s, size, ink, op) => { const l = wrap(s, room, size, op); out.push(...block(k, L, y, l, size, size * 1.35, ink, op)); y += l.length * size * 1.35; };
    const check = checkText(st, br);
    if (check.sub && br.gaps.length === 1) say("v1", `Subtotal · ${check.fmt(br.gaps[0].to)} reported, ${check.fmt(br.gaps[0].from)} calculated. Not explained · ${check.fmt(br.gaps[0].amount)}.`, 18, I.red);
    else if (br.gaps.length > 1) say("v1", "The sum fails in " + (["", "", "two", "three", "four"][br.gaps.length] || br.gaps.length) + " places.", 18, I.red);
    else {
      const lhs = footing(st, br), sum = check.fmt(br.sum), size = Math.min(19, 19 * room / wide(lhs + sum, 19, 600)), x = L + wide(lhs, size);
      out.push(text("v1", L, y, lhs, size, I.ink), text("v2", x, y, sum, size, I.ink, { weight: 600 }));
      if (br.foots && !br.follow && !root.Exhibits.bridge.reminder(st)) { const e = x + wide(sum, size, 600); out.push(line("v-d1", x, y + 4, e, y + 4, I.gold, 1, RULED), line("v-d2", x, y + 6.6, e, y + 6.6, I.gold, 1, RULED)); }
      y += 27;
      if (br.follow) say("v3", "The closing figure is worked out, not checked.", 16, I.soft, { italic: true });
      else if (br.foots) say("v3", check.reminder || "The totals agree.", 17, check.reminder ? I.red : I.ink, { italic: true });
      else { say("v3", `The closing figure given is ${check.fmt(br.close)}.`, 17, I.ink); say("v4", `Not explained: ${check.fmt(br.gaps[0].amount)}.`, 17, I.red, { italic: true }); }
    }
    y += 8;
    const kx = keyWidth(st, br, 15); out.push(...key(st, br, Math.min(W - R, L + kx), y, 15, I)); if (kx) y += 26;
    const rn = rounding(st, br) || (laid.cut > 0 ? "The scale starts at " + mark(laid.cut, laid.tick, st) + "." : "");
    if (rn) say("rnd", rn, 14.5, I.soft, { italic: true });
    y = sourceTall(st, out, hot, y, W, I);
    bg.a.height = n(y);
    return { w: W, h: Math.round(y), nodes: out, hot, laid, head, scale: { perUnit: (X1 - X0) / (geo.hi - geo.lo), across: true } };
  }

  /* ------------------------------------------------------------ nodes to file, nodes to page */
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function write(node) {
    const a = Object.entries(node.a || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
    const c = node.c == null ? "" : typeof node.c === "string" ? esc(node.c) : node.c.map(write).join("");
    return c ? `<${node.t}${a}>${c}</${node.t}>` : `<${node.t}${a}/>`;
  }
  /* Change only what differs, so the drawing keeps up with a finger. */
  function patch(parent, nodes) {
    const had = parent._k || new Map(), has = new Map();
    let at = parent.firstChild;
    nodes.forEach(nd => {
      let e = had.get(nd.k);
      if (e && e.tagName !== nd.t) { if (at === e) at = at.nextSibling; e.remove(); had.delete(nd.k); e = null; }
      if (!e) { e = document.createElementNS("http://www.w3.org/2000/svg", nd.t); e._a = {}; }
      had.delete(nd.k); has.set(nd.k, e);
      for (const k in nd.a) { const v = String(nd.a[k]); if (e._a[k] !== v) { e.setAttribute(k, v); e._a[k] = v; } }
      for (const k in e._a) if (!(k in nd.a)) { e.removeAttribute(k); delete e._a[k]; }
      if (typeof nd.c === "string" && e._c !== nd.c) { e.textContent = nd.c; e._c = nd.c; }
      if (at === e) at = at.nextSibling; else parent.insertBefore(e, at);
    });
    had.forEach(e => e.remove());
    parent._k = has;
  }

  root.Plate = { inksOf, headWide, headTall, sourceWide, sourceTall, ruler, range, UNIT, INKS, SERIF, wide, fit, wrap, line, box, path, text, block, RULED, cut, step, open, solid, nice, mark, level, how, lay, said, tone, CUT, bridgeWide, bridgeTall, footing, label, suggested, rounding, write, patch, n };
})(window);
