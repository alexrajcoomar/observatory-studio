/* The figures taken as given on exhibits 2 and 3: a short ruled table on the plate itself, where each one
   can be typed over, nudged with the arrow keys or drawn sideways with a finger. */
(function (root) {
  "use strict";
  const S = root.Sums, P = root.Plate, MONTHS = "January February March April May June July August September October November December".split(" ");
  const quote = s => root.Read.quote(s), how = st => ({ unit: 0, places: st.dec, minus: st.neg === "minus" });
  const month = (from, k) => { const [y, m] = from.split("-").map(Number), t = y * 12 + m - 1 + k; return MONTHS[t % 12] + " " + Math.floor(t / 12); };
  const readMonth = s => {
    const m = /^\s*([a-z]{3,9})\.?[\s,]+(\d{4})\s*$/i.exec(s), n = /^\s*(\d{4})-(\d{1,2})\s*$/.exec(s) || (/^\s*(\d{1,2})\/(\d{4})\s*$/.exec(s) || []).slice().reverse();
    if (m) { const i = MONTHS.findIndex(x => x.toLowerCase().startsWith(m[1].toLowerCase())); return i < 0 ? null : m[2] + "-" + String(i + 1).padStart(2, "0"); }
    const y = +n[0 + (n.length === 3 && n[0].length > 7 ? 1 : 0)] || +n[1], k = +n[2] || +n[1];
    return /^\s*\d{4}-\d{1,2}\s*$/.test(s) && k >= 1 && k <= 12 ? y + "-" + String(k).padStart(2, "0") : null;
  };
  const trim = v => { const f = S.readFigure(v); return f.v; };

  /* list: [key, label, kind, lowest, highest], kind being money, rate, count or month */
  function Given(list, refuse) {
    const of = k => list.find(x => x[0] === k);
    const shown = (st, k) => {
      const kind = (of(k) || [])[2], v = st[k];
      if (kind === "month") return month(v, 0);
      if (kind === "count") return v;
      if (kind === "rate") { const b = S.exact(v, 0), p = Math.max(1, (v.split(".")[1] || "").length); return S.show(b, { unit: 0, places: p, minus: st.neg === "minus" }) + "%"; }
      return S.show(S.exact(v, 0), { unit: 0, places: Math.max(st.dec, Math.min(6, (v.split(".")[1] || "").length)), minus: st.neg === "minus" });
    };
    function put(st, k, v) {
      const [, label, kind, lo, hi] = of(k);
      if (lo != null && +v < lo || hi != null && +v > hi) return `${label}: ${hi == null ? lo + " or more" : lo + " to " + hi} can be worked out here. Nothing was changed.`;
      const next = Object.assign({}, st, { [k]: v }), no = refuse ? refuse(next) : "";
      if (no) return no;
      st[k] = v; return "";
    }
    return {
      list, shown, put, how, month,
      get: (st, k) => shown(st, k),
      set(st, k, text) {
        const kind = of(k)[2];
        if (kind === "month") { const m = readMonth(text); if (!m) return `${quote(text)} is not a month I can read. Write it like January 2026.`; st[k] = m; return ""; }
        const f = S.readFigure(text);
        if (f.v == null) return f.why === "empty" ? "An empty figure was left as it was." : `${quote(text)} is not a figure I can read, so nothing was changed.`;
        if (kind === "count" && f.v.includes(".")) return `${of(k)[1]}: whole years only. Nothing was changed.`;
        return put(st, k, f.v);
      },
      nudge(st, k, by) {
        const kind = of(k)[2];
        if (kind === "month") { const [y, m] = st[k].split("-").map(Number), t = y * 12 + m - 1 + by; st[k] = Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); return ""; }
        const step = kind === "count" ? "1" : kind === "rate" ? "0.1" : st.dec ? "0." + "0".repeat(st.dec - 1) + "1" : "1";
        const v = S.plain(S.exact(st[k], 0) + S.exact(step, 0) * BigInt(by), 0);
        return put(st, k, v);
      },
      /* the table itself, in a box x, y, w; returns the foot of it */
      draw(out, hot, st, o, I) {
        let y = o.y;
        out.push(P.text("given", o.x, y, "Taken as given", o.size * .95, I.soft, { italic: true }));
        y += o.size * .5; out.push(P.line("given-0", o.x, y, o.x + o.w, y, I.ink, o.size / 16));
        list.forEach(([k, label]) => {
          const s = shown(st, k), fs = o.size * 1.12, ls = Math.min(o.size, o.size * (o.w - P.wide(s, fs) - 14) / P.wide(label, o.size));
          y += o.row; const by = y - o.row * .32;
          out.push(P.text("gl-" + k, o.x, by, label, ls, I.soft), P.text("gv-" + k, o.x + o.w, by, s, fs, I.gold, { at: "end" }), P.line("gr-" + k, o.x, y, o.x + o.w, y, I.hair, o.size / 22));
          hot.push({ k: "g-" + k, nk: "gv-" + k, kind: "text", field: "given", key: k, number: true, x: o.x + o.w - Math.max(o.w * .42, P.wide(s, fs) + 16), y: by - fs * 1.05, w: Math.max(o.w * .42, P.wide(s, fs) + 16), h: fs * 1.4, size: fs, align: "right", value: s, label });
        });
        return y;
      },
      say: (st, k) => `${of(k)[1]}, ${shown(st, k)}`
    };
  }
  /* A list of settings asks for amounts too: read one there, or say why not. */
  const amount = (st, k, text, label) => { const v = trim(text); if (v == null || v[0] === "-" || +v === 0) return `${label}: write a figure above nil. Nothing was changed.`; st[k] = v; return ""; };
  root.Given = Object.assign(Given, { month, how, amount, readMonth });
})(window);
