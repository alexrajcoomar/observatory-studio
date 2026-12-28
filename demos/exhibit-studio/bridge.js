/* Exhibit 1, the bridge: its samples, what can be done to it, and the bench under the plate.
   The arithmetic is in sums.js and the drawing in plate.js. */
(function (root) {
  "use strict";
  const S = root.Sums, P = root.Plate, R = root.Read, X = root.Exhibits = root.Exhibits || {};
  let serial = 0;
  const id = () => "l" + (++serial).toString(36) + Math.random().toString(36).slice(2, 5);
  const rows = list => list.map(([n, v, sub]) => Object.assign({ id: id(), n, v: v == null ? null : String(v) }, sub ? { sub: true } : null));
  const base = { no: "Exhibit 1", head: null, cur: "$", inn: 6, out: 6, dec: 1, neg: "brackets", fall: "bad", zero: "auto", run: true, follow: false, pct: false, src: "Source: made-up sample figures" };
  const make = (o, list) => Object.assign({}, base, o, { rows: rows(list) });

  const SAMPLES = [
    ["Profit", () => make({ sample: true, sub: "Operating profit, 2025 to 2026" },
      [["2025", 9.6], ["Volume", 5.2], ["Price", 1.9], ["Cost of goods", -3.6], ["Wages", -1.4], ["Currency", .8], ["2026", 13.2]])],
    ["Costs", () => make({ sample: true, sub: "Running costs for the year, budget to actual", inn: 3, out: 3, dec: 0, fall: "good" },
      [["Budget", 4820], ["Energy", 365], ["Wages", 210], ["Freight", 140], ["Travel", -185], ["Agency staff", -290], ["Rent", -60], ["Actual", 5000]])],
    ["Cash", () => make({ sample: true, sub: "Cash at bank over the year", inn: 6, out: 6, dec: 1, fall: "neither" },
      [["Opening cash", 6.4], ["From trading", 8.3], ["Tax paid", -1.7], ["Before investment", null, 1], ["Equipment", -4.9], ["New loan", 3], ["Dividends", -2.2], ["Closing cash", 8.9]])],
    ["Provision", () => make({ sample: true, sub: "Provision for warranty claims, over the year", inn: 3, out: 3, dec: 0, fall: "neither" },
      [["At 1 January", 1240], ["New claims", 615], ["Claims paid", -480], ["Released unused", -155], ["Unwinding", 38], ["At 31 December", 1258]])]
  ];
  const EMPTY = () => make({ sub: "", src: "" }, [["Opening", 0], ["First step", 0], ["Closing", 0]]);

  const how = P.how, find = (st, k) => st.rows.find(r => r.id === k), place = (st, k) => st.rows.findIndex(r => r.id === k);
  const isEnd = (st, k) => { const i = place(st, k); return i === 0 || i === st.rows.length - 1; };
  /* the whole of a figure, in the unit the plate is printed in, for typing over */
  const whole = (st, b) => {
    const s = S.plain(S.abs(b), st.out), [w, p = ""] = s.split("."), t = w.replace(/\B(?=(\d{3})+$)/g, ",") + (p || st.dec ? "." + p.padEnd(st.dec, "0") : "");
    return b < 0n ? (st.neg === "minus" ? "\u2212" + t : "(" + t + ")") : t;
  };
  const amountOf = (st, k) => { const r = find(st, k), br = S.bridge(st.rows, st.inn, st.follow), i = br.items.find(x => x.id === k); return r && i ? i.amount : 0n; };
  const put = (st, k, b) => { const r = find(st, k); r.v = S.plain(b, st.inn); if (place(st, k) === st.rows.length - 1) st.follow = false; };

  X.bridge = {
    title: "The bridge", short: "Bridge", samples: SAMPLES, start: SAMPLES[0][1], empty: EMPTY,
    lay: P.lay,
    wide: P.bridgeWide, tall: P.bridgeTall,

    /* typing over what is printed */
    get(st, h) {
      if (h.field === "amount") return whole(st, amountOf(st, h.id));
      if (h.field === "name") return find(st, h.id).n;
      if (h.field === "head") return st.head == null ? P.suggested(st) : st.head;
      return st[h.field];
    },
    set(st, h, text) {
      if (h.field === "amount") {
        const f = S.readFigure(text);
        if (f.v == null) {
          if (f.why === "empty" && find(st, h.id).sub) { find(st, h.id).v = null; return ""; }
          return f.why === "empty" ? "An empty figure was left as it was." : `${R.quote(text)} is not a figure I can read, so nothing was changed.`;
        }
        put(st, h.id, S.exact(f.v, f.times == null ? st.out : f.times));
        return "";
      }
      text = text.replace(/\s+/g, " ").trim();
      if (h.field === "name") find(st, h.id).n = text;
      else if (h.field === "head") st.head = text && text !== P.suggested(st) ? text : null;
      else st[h.field] = text;
      return "";
    },

    /* taking hold of a bar */
    canMove: (st, h) => { const r = find(st, h.id); return !!r && !(r.sub && r.v == null); },
    grab(st, h) {
      const was = amountOf(st, h.id), one = 10n ** BigInt(S.KEEP + st.out - st.dec), i = S.bridge(st.rows, st.inn, st.follow).items.find(x => x.id === h.id);
      return {
        was: { id: h.id, to: P.level(i.to, st.out), says: S.show(was, how(st), i.kind === "step") },
        /* by: how far, in the unit of the plate. grain: how much one pixel is worth, so the figures stay round. */
        move(by, grain) {
          const units = grain * Math.pow(10, st.dec), snap = 10n ** BigInt(Math.max(0, Math.floor(Math.log10(Math.max(units, 1)))));
          const step = BigInt(Math.round(by * Math.pow(10, st.dec) / Number(snap))) * snap;
          if (step === 0n) return put(st, h.id, was);
          const to = S.rounded(was, st.out, st.dec) + step, even = (to < 0n ? to - snap / 2n : to + snap / 2n) / snap * snap;
          put(st, h.id, even * one);
        }
      };
    },
    nudge(st, h, by) {
      const one = 10n ** BigInt(S.KEEP + st.out - st.dec);
      put(st, h.id, (S.rounded(amountOf(st, h.id), st.out, st.dec) + BigInt(by)) * one);
    },
    speak(st, h) {
      const br = S.bridge(st.rows, st.inn, st.follow), i = br.items.find(x => x.id === h.id), hw = how(st);
      return i ? `${i.name || "No name"}, ${S.show(i.amount, hw)} ${P.said(st)}` + (i.kind === "step" ? `, runs to ${S.show(i.to, hw)}` : "") : "";
    },
    now: (st, h) => P.level(amountOf(st, h.id), st.out),
    // An amount created to cover a difference still deserves a source check after a rename.
    reminder(st) {
      if (st.rows.some(r => /^not explained\b/i.test(r.n.trim()))) return "Check the source for the amount marked Not explained.";
      return st.rows.some(r => r.fromGap) ? "Check the new step against its source." : "";
    },
    verdict(st) {
      const br = S.bridge(st.rows, st.inn, st.follow);
      const f = b => whole(st, b);
      if (br.gaps.length > 1) return `Check ${br.gaps.length} differences separately.`;
      if (br.gaps.length) {
        const g = br.gaps[0], row = find(st, g.before);
        const target = row.sub ? "subtotal" : "closing figure";
        return `The steps reach ${f(g.from)}. The ${target} is ${f(g.to)}. Not explained · ${f(g.amount)}.`;
      }
      if (br.follow) return `The steps reach ${f(br.sum)}. Add a reported close to check them.`;
      return this.reminder(st) || `The steps reach ${f(br.sum)}. The totals agree.`;
    },

    /* the line under the plate */
    tell(st, sel) {
      const br = S.bridge(st.rows, st.inn, st.follow), h = how(st), r = sel && find(st, sel), out = [];
      if (r) {
        const i = place(st, sel), end = isEnd(st, sel);
        out.push(["b", r.n || "No name"]);
        if (!end) {
          if (i > 1) out.push(["do", "earlier", "Move earlier"]);
          if (i < st.rows.length - 2) out.push(["do", "later", "Move later"]);
          out.push(r.sub ? ["do", "step", "Make it a step"] : ["do", "sub", "Make it a subtotal"]);
          out.push(["do", "after", "Add a step after it"], ["do", "out", "Take it out"]);
        } else out.push(i === 0 ? ["do", "after", "Add a step after it"] : ["do", "before", "Add a step before it"]);
        if (r.sub && r.v != null) out.push(["do", "work", "Work the subtotal out"]);
        return out;
      }
      if (br.follow && !br.gaps.length) out.push(["", "The closing figure is worked out from the steps, so there is nothing to check it against."], ["do", "given", "Check a figure of my own"]);
      else if (br.foots && br.items.every(i => i.amount === 0n)) out.push(["", "Type over the noughts and the names, or paste the lines from a sheet."]);
      else if (br.foots && this.reminder(st)) out.push(["red", this.reminder(st)]);
      else if (br.foots) out.push(["", "The totals agree. Check the figures against the source."]);
      else if (br.gaps.length === 1) {
        const g = br.gaps[0], close = g.before === st.rows[st.rows.length - 1].id;
        out.push(["red", `Not explained · ${whole(st, g.amount)}`], ["", "Check the source or"]);
        out.push(["do", "name", "name it as a step"], ["do", "accept", `Use ${whole(st, g.from)} only if verified`]);
      } else out.push(["red", this.verdict(st)]);
      const odd = strange(st, br); if (odd) out.push(["", odd], ["do", "suggest", "Suggest a heading"]);
      return out;
    },
    act(st, what, sel) {
      const i = place(st, sel), fresh = (at, v) => { const r = { id: id(), n: "", v: v || "0" }; st.rows.splice(at, 0, r); return r; }, end = st.rows.length - 1;
      const swap = (a, b) => { [st.rows[a], st.rows[b]] = [st.rows[b], st.rows[a]]; };
      if (what === "earlier") swap(i, i - 1);
      if (what === "later") swap(i, i + 1);
      if (what === "sub") { st.rows[i].sub = true; st.rows[i].v = null; }
      if (what === "step") { const v = amountOf(st, sel); delete st.rows[i].sub; st.rows[i].v = S.plain(v, st.inn); }
      if (what === "work") st.rows[i].v = null;
      if (what === "out" && st.rows.length > 2) { st.rows.splice(i, 1); return { sel: null }; }
      if (what === "after") return { sel: fresh(i + 1).id, type: "name" };
      if (what === "before") return { sel: fresh(i).id, type: "name" };
      if (what === "add") return { sel: fresh(end).id, type: "name" };
      if (what === "given") st.follow = false;
      if (what === "suggest") st.head = null;
      if (what === "accept" || what === "name") {
        const br = S.bridge(st.rows, st.inn, st.follow), g = br.gaps[0], at = place(st, g.before);
        if (what === "name") { const step = fresh(at, S.plain(g.amount, st.inn)); step.fromGap = true; return { sel: step.id, type: "name" }; }
        st.rows[at].v = st.rows[at].sub ? null : S.plain(g.from, st.inn);
      }
      return {};
    },

    paste(st, text) {
      const got = R.read(text, st.inn);
      if (!got.enough) return { ok: false, said: got.said.concat(got.rows.length ? "I found one line with a figure. A bridge needs at least an opening and a closing figure." : "I found no lines with a name and a figure.") };
      const said = [`${got.rows.length} lines read. ${R.quote(got.rows[0].n)} is the opening figure and ${R.quote(got.rows[got.rows.length - 1].n)} the closing one.`].concat(got.said);
      st.rows = got.rows.map(r => Object.assign({ id: id(), n: r.n, v: r.v }, r.sub ? { sub: true } : null));
      st.inn = st.out = got.percent ? 0 : got.unit; st.pct = got.percent; st.dec = got.places; st.follow = false; st.head = null;
      if (got.currency) st.cur = got.currency;
      if (st.sample) { st.sub = ""; st.src = ""; st.fall = "neither"; delete st.sample; }
      if (got.rows.length > 16) said.push(`${got.rows.length} lines are a lot for one plate. Twelve or fewer read best.`);
      return { ok: true, said };
    },
    HINT: "2025\t12.4\nVolume\t5.2\nCost of goods\t(3.6)\n2026\t14.0",

    /* the figures as a casting column */
    column(st) {
      const br = S.bridge(st.rows, st.inn, st.follow), h = how(st), last = st.rows.length - 1;
      return { rows: st.rows.map((r, i) => { const it = br.items.find(x => x.id === r.id); return { id: r.id, n: r.n, v: whole(st, it.amount), runs: S.show(it.to, h), end: i === 0 ? "open" : i === last ? "close" : "", sub: !!r.sub, worked: (r.sub && r.v == null) || (i === last && st.follow), first: i === 1, last: i === last - 1, gap: br.gaps.find(g => g.before === r.id) ? P.label(br.gaps.find(g => g.before === r.id), b => S.show(b, h, true), h) : "" }; }), sum: whole(st, br.sum), review: !!this.reminder(st), foots: br.foots, follow: br.follow };
    },
    settings: [
      ["inn", "The figures are in", "pick", [[0, "single units"], [3, "thousands"], [6, "millions"], [9, "billions"], ["pct", "per cent"]]],
      ["out", "Print them in", "pick", [[0, "single units"], [3, "thousands"], [6, "millions"], [9, "billions"]]],
      ["cur", "Money sign", "text"],
      ["dec", "Decimals", "one", [[0, "0"], [1, "1"], [2, "2"], [3, "3"]]],
      ["neg", "A fall is printed", "one", [["brackets", "(3.6)"], ["minus", "\u22123.6"]]],
      ["fall", "A fall is", "one", [["bad", "worse"], ["good", "better"], ["neither", "neither"]]],
      ["ink", "The ink", "one", [["gold", "ink and gold"], ["black", "ink only"]]],
      ["zero", "The scale starts", "one", [["auto", "where it reads best"], ["zero", "at nil"]]],
      ["follow", "The closing figure", "one", [[false, "is mine, check it"], [true, "is worked out"]]],
      ["run", "Running totals", "one", [[true, "printed"], [false, "left off"]]]
    ],
    value: (st, k) => (k === "inn" && st.pct ? "pct" : k === "ink" ? (st.ink === "black" ? "black" : "gold") : st[k]),
    choose(st, k, v) {
      if (k === "inn") { st.pct = v === "pct"; const gap = st.out - st.inn; st.inn = v === "pct" ? 0 : v; st.out = v === "pct" ? 0 : Math.max(0, Math.min(9, st.inn + gap)); if (st.pct) st.out = 0; return; }
      if (k === "out" && st.pct) return;
      if (k === "follow" && !v) { const br = S.bridge(st.rows, st.inn, st.follow); st.rows[st.rows.length - 1].v = S.plain(br.close, st.inn); }
      st[k] = v;
    }
  };
  /* The workbook: figures as typed, every total and every check a live formula. */
  X.bridge.book = function (st) {
    const br = S.bridge(st.rows, st.inn, st.follow), u = st.out, num = b => S.plain(b, u);
    const places = Math.max(st.dec, ...br.items.map(i => (num(i.amount).split(".")[1] || "").length));
    /* Excel holds fifteen digits of a figure. Past that its own sums cannot be trusted, and the workbook says so. */
    const long = br.items.some(i => [i.amount, i.to].some(b => S.digits(S.rounded(b, u, places), places).replace(/\D/g, "").replace(/^0+/, "").length > 14));
    const head = st.head == null ? P.suggested(st) : st.head, rows = [[{ v: head, s: "title" }], [{ v: [st.sub, P.said(st)].filter(Boolean).join(", "), s: "soft" }], [],
      [{ v: "Line", s: "head" }, { v: "Figure", s: "headnum" }, { v: "Runs to", s: "headnum" }, { v: "Not explained", s: "headnum" }, { v: "Check", s: "head" }]];
    const top = 5, last = st.rows.length - 1, end = top + last;
    st.rows.forEach((r, i) => {
      const at = top + i, it = br.items.find(x => x.id === r.id), given = !((r.sub && r.v == null) || (i === last && (st.follow || r.v == null)));
      if (i && !r.sub && i !== last) return rows.push([{ v: r.n }, { n: num(it.amount), s: "in" }, { f: `C${at - 1}+B${at}`, n: num(it.to), s: "calc" }]);
      const line = [{ v: r.n, s: "says" }, given ? { n: num(it.amount), s: "in" } : { f: "C" + (at - 1), n: num(it.amount), s: "calc" }, { f: "B" + at, n: num(it.amount), s: "calc" }];
      if (i && given) { const gap = it.amount - it.sum; line.push({ f: `ROUND(B${at}-C${at - 1},${places})`, n: num(gap), s: "calc" }, { f: `IF(D${at}=0,"It foots","Not explained")`, n: gap ? "Not explained" : "It foots", text: true, s: "says" }); }
      rows.push(line);
    });
    /* steps in unbroken runs, so that a line put in between is counted by Excel too */
    const runs = []; st.rows.forEach((r, i) => { if (!i || i === last || r.sub) return; const at = top + i, x = runs[runs.length - 1]; if (x && x[1] === at - 1) x[1] = at; else runs.push([at, at]); });
    const each = test => runs.length ? runs.map(([a, b]) => `SUMIF(B${a}:B${b},"${test}")`).join("+") : "0", n = end + 2;
    rows.push([], [{ v: "The sum", s: "head" }, { v: "", s: "head" }], [{ v: "Opening" }, { f: "B" + top, n: num(br.open), s: "calc" }], [{ v: "Steps up" }, { f: each(">0"), n: num(br.up), s: "calc" }], [{ v: "Steps down" }, { f: each("<0"), n: num(-br.down), s: "calc" }],
      [{ v: "The steps come to", s: "totaltext" }, { f: `SUM(B${n + 1}:B${n + 3})`, n: num(br.sum), s: "total" }], [{ v: "Closing figure" }, { f: "B" + end, n: num(br.close), s: "calc" }],
      [{ v: "Not explained", s: "says" }, { f: `ROUND(B${n + 5}-B${n + 4},${places})`, n: num(br.gap), s: "calc" }, { f: `IF(B${n + 6}=0,"It foots","It does not foot")`, n: br.gap === 0n ? "It foots" : "It does not foot", text: true, s: "says" }], [],
      [{ v: "Blue figures are typed in. Black ones are worked out by Excel.", s: "soft" }]);
    if (long) rows.push([{ v: "These figures have more digits than Excel can hold, so its check may be wrong in the last ones. The sum on the plate is exact.", s: "says" }]);
    if (st.src) rows.push([{ v: st.src, s: "soft" }]);
    return { head, places: Math.max(st.dec, Math.min(places, 4)), sheets: [{ name: "Bridge", cols: [34, 14, 14, 16, 16], rows }] };
  };

  /* Does a heading of the reader's own quote a figure the plate does not show? */
  function strange(st, br) {
    if (st.head == null) return "";
    const h = how(st), seen = new Set(), add = b => { seen.add(S.size(b, h).replace(/,/g, "")); };
    br.items.forEach(i => { add(i.amount); add(i.to); }); [br.up, br.down, br.gap, br.close - br.open, br.sum].forEach(add);
    const names = br.items.map(i => i.name).concat(st.sub, st.no).join(" ");
    const odd = (st.head.match(/\d[\d,]*(\.\d+)?/g) || []).map(x => x.replace(/,$/, "")).filter(x => !seen.has(x.replace(/,/g, "")) && !names.includes(x) && !/^(19|20)\d\d$/.test(x));
    return odd.length ? `The heading says ${odd[0]}, and no figure on the plate does.` : "";
  }
})(window);
