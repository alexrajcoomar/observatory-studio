/* Observatory Studio guide arithmetic. Integer cents for cash bridges and runway.
   DCF rates are basis points. Display rounding happens once, at the end. */
(function (root) {
  "use strict";

  const CENTS = 100n;

  function abs(b) { return b < 0n ? -b : b; }

  /* Parse a typed figure into integer cents. Accepts 48.6, (7.2), -7.2, 1,200.50. */
  function parseCents(text) {
    let s = String(text == null ? "" : text).trim().replace(/,/g, "");
    if (!s) return { why: "empty" };
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    if (s[0] === "+" || s[0] === "-" || s[0] === "\u2212") {
      if (s[0] !== "+") neg = !neg;
      s = s.slice(1).trim();
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return { why: "figure" };
    const [whole, part = ""] = s.split(".");
    const frac = (part + "00").slice(0, 2);
    let cents = BigInt(whole) * CENTS + BigInt(frac);
    if (part.length > 2 && part[2] >= "5") cents += 1n;
    if (cents === 0n) return { cents: 0n };
    return { cents: neg ? -cents : cents };
  }

  function centsFromNumber(n) {
    const parsed = parseCents(String(n));
    return parsed.cents;
  }

  /* Print cents with a fixed number of decimals, half away from nil. */
  function formatCents(cents, places) {
    const p = places == null ? 2 : places;
    const scale = 10n ** BigInt(2 - Math.min(p, 2));
    let q = cents;
    if (p < 2) {
      const d = 10n ** BigInt(2 - p);
      q = (abs(cents) * 2n + d) / (d * 2n);
      if (cents < 0n) q = -q;
      q = q * d;
    } else if (p > 2) {
      q = cents * (10n ** BigInt(p - 2));
    }
    const sign = q < 0n ? "-" : "";
    const digits = abs(p < 2 ? q / (10n ** BigInt(2 - p)) : (p === 2 ? q : abs(cents))).toString();
    if (p === 0) return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const width = p;
    const raw = (p === 2 ? abs(cents) : p < 2 ? abs(q) / (10n ** BigInt(2 - p)) : abs(cents)).toString().padStart(width + 1, "0");
    let whole, frac;
    if (p === 2) {
      whole = abs(cents) / CENTS;
      frac = (abs(cents) % CENTS).toString().padStart(2, "0");
      const body = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + frac;
      return (cents < 0n ? "-" : "") + body;
    }
    if (p === 1) {
      const tenths = (abs(cents) * 2n + 10n) / 20n;
      const tWhole = tenths / 10n;
      const tFrac = tenths % 10n;
      const body = tWhole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + tFrac.toString();
      const signed = cents < 0n && tenths !== 0n;
      return (signed ? "-" : "") + body;
    }
    whole = raw.slice(0, -width);
    frac = raw.slice(-width);
    return sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + frac;
  }

  function formatTenthsFromCents(cents) {
    return formatCents(cents, 1);
  }

  /* Bridge: opening + signed drivers, compared with the given close.
     Gap is given close minus the sum of the steps. The residual is labelled Not explained. */
  const BRIDGE_CANON = {
    open: "48.6",
    close: "42.3",
    drivers: [
      { id: "volume", name: "Volume", value: "5.2", on: true },
      { id: "price", name: "Price", value: "2.8", on: true },
      { id: "mix", name: "Mix", value: "-1.4", on: true },
      { id: "cogs", name: "Input costs", value: "-3.6", on: true },
      { id: "opex", name: "Overhead", value: "-2.1", on: true }
    ]
  };

  function inspectBridge(state) {
    const open = parseCents(state.open);
    const close = parseCents(state.close);
    if (open.cents == null || close.cents == null) return { why: "figure" };
    const steps = [];
    let sum = open.cents;
    (state.drivers || []).forEach((d) => {
      const parsed = parseCents(d.value);
      const amount = parsed.cents == null ? 0n : parsed.cents;
      const used = d.on === false ? 0n : amount;
      const from = sum;
      sum += used;
      steps.push({
        id: d.id,
        name: d.name,
        typed: amount,
        amount: used,
        on: d.on !== false,
        from,
        to: sum
      });
    });
    const gap = close.cents - sum;
    return {
      open: open.cents,
      close: close.cents,
      steps,
      walked: sum,
      gap,
      foots: gap === 0n,
      gapLabel: formatTenthsFromCents(gap)
    };
  }

  /* Direct cash runway over 18 months. Collections lag revenue by `delay` months.
     Hiring is a step from `hireFrom`. Capex lands in one month. Cash runs out in the
     first month that ends below nil. */
  const RUNWAY_CANON = {
    cash: "540",
    revenue: "80",
    growth: "2",
    burn: "120",
    delay: 1,
    hireFrom: 7,
    hire: "20",
    capexMonth: 4,
    capex: "50",
    months: 18
  };

  function parseRate(text) {
    const n = Number(String(text).trim());
    return Number.isFinite(n) ? n : null;
  }

  function revenueCents(base, growthPct, monthIndex) {
    /* monthIndex is 1-based. Growth compounds on integer cents with half-up rounding. */
    let cents = base;
    const g = Math.round(growthPct * 100); /* hundredths of a percent: 2% -> 200 */
    for (let i = 1; i < monthIndex; i++) {
      cents = (cents * BigInt(10000 + g) + 5000n) / 10000n;
    }
    return cents;
  }

  function inspectRunway(state) {
    const cash0 = parseCents(state.cash);
    const rev0 = parseCents(state.revenue);
    const burn0 = parseCents(state.burn);
    const hire0 = parseCents(state.hire);
    const capex0 = parseCents(state.capex);
    const growth = parseRate(state.growth);
    const delay = Math.max(0, Math.round(Number(state.delay) || 0));
    const hireFrom = Math.max(1, Math.round(Number(state.hireFrom) || 1));
    const capexMonth = Math.max(1, Math.round(Number(state.capexMonth) || 1));
    const months = Math.max(1, Math.round(Number(state.months) || 18));
    if ([cash0, rev0, burn0, hire0, capex0].some((x) => x.cents == null) || growth == null) {
      return { why: "figure" };
    }
    const rows = [{
      month: 0,
      revenue: 0n,
      collect: 0n,
      burn: 0n,
      hire: 0n,
      capex: 0n,
      cash: cash0.cents
    }];
    let cash = cash0.cents;
    let out = null;
    for (let m = 1; m <= months; m++) {
      const revenue = revenueCents(rev0.cents, growth, m);
      const src = m - delay;
      const collect = src >= 1 ? revenueCents(rev0.cents, growth, src) : 0n;
      const hire = m >= hireFrom ? hire0.cents : 0n;
      const capex = m === capexMonth ? capex0.cents : 0n;
      cash = cash + collect - burn0.cents - hire - capex;
      rows.push({ month: m, revenue, collect, burn: burn0.cents, hire, capex, cash });
      if (out == null && cash < 0n) out = m;
    }
    const month1Net = rev0.cents - burn0.cents;
    let naive = null;
    if (month1Net < 0n) {
      /* Cash / net burn, using month-1 cash burn and ignoring delay and steps. */
      const burnAbs = -month1Net;
      naive = Number(cash0.cents) / Number(burnAbs);
    }
    return {
      rows,
      out,
      months,
      naive,
      start: cash0.cents
    };
  }

  /* Five-year DCF. Explicit free cash flow grows at `growth`. Terminal value uses
     Gordon growth or an exit multiple of year-5 free cash flow. */
  const DCF_CANON = {
    fcf: "25.64",
    growth: "2",
    years: 5,
    wacc: "10",
    g: "2",
    waccStep: "1",
    gStep: "0.5",
    method: "gordon",
    multiple: "10"
  };

  function dcfValue(state) {
    const fcf = Number(state.fcf);
    const growth = Number(state.growth) / 100;
    const years = Math.round(Number(state.years) || 5);
    const wacc = Number(state.wacc) / 100;
    const g = Number(state.g) / 100;
    const method = state.method === "exit" ? "exit" : "gordon";
    const multiple = Number(state.multiple);
    if (![fcf, growth, wacc, g].every(Number.isFinite) || years < 1) return { why: "figures" };
    if (wacc <= -1 || growth <= -1) return { why: "figures" };
    if (method === "gordon" && wacc <= g) return { why: "rate" };
    if (method === "exit" && !(multiple > 0)) return { why: "multiple" };
    const flows = [];
    let pv = 0;
    let last = fcf;
    for (let t = 1; t <= years; t++) {
      last = fcf * Math.pow(1 + growth, t - 1);
      const today = last / Math.pow(1 + wacc, t);
      flows.push({ year: t, fcf: last, today });
      pv += today;
    }
    const tv = method === "gordon" ? last * (1 + g) / (wacc - g) : last * multiple;
    const pvtv = tv / Math.pow(1 + wacc, years);
    return { flows, pv, tv, pvtv, ev: pv + pvtv, last, method };
  }

  function round1(n) {
    const sign = n < 0 ? -1 : 1;
    return sign * Math.round(Math.abs(n) * 10) / 10;
  }

  function formatEv(n) {
    return round1(n).toFixed(1);
  }

  function dcfGrid(state) {
    const wacc = Number(state.wacc);
    const g = Number(state.g);
    const wStep = Number(state.waccStep);
    const gStep = Number(state.gStep);
    if (![wacc, g, wStep, gStep].every(Number.isFinite) || wStep <= 0 || gStep <= 0) {
      return { why: "figures" };
    }
    const waccs = [-2, -1, 0, 1, 2].map((k) => round1(wacc + k * wStep));
    const gs = [-2, -1, 0, 1, 2].map((k) => round1(g + k * gStep));
    const cells = waccs.map((w) => gs.map((gg) => {
      const value = dcfValue(Object.assign({}, state, { wacc: String(w), g: String(gg) }));
      if (value.why) return { why: value.why, wacc: w, g: gg };
      return { wacc: w, g: gg, ev: value.ev, printed: formatEv(value.ev) };
    }));
    const base = dcfValue(state);
    return { waccs, gs, cells, base };
  }

  const api = {
    parseCents,
    centsFromNumber,
    formatCents,
    formatTenthsFromCents,
    inspectBridge,
    inspectRunway,
    dcfValue,
    dcfGrid,
    formatEv,
    round1,
    BRIDGE_CANON,
    RUNWAY_CANON,
    DCF_CANON
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GuideMath = api;
})(typeof window === "undefined" ? globalThis : window);
