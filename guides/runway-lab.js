/* 18-month direct cash runway. Cash, collections and costs stay in integer cents. */
(function () {
  "use strict";
  const M = window.GuideMath;
  const root = document.getElementById("runway-lab");
  if (!M || !root) return;

  const ids = ["cash", "revenue", "growth", "burn", "delay", "hireFrom", "hire", "capexMonth", "capex"];
  const $ = (id) => root.querySelector("#" + id);
  const svg = root.querySelector("#runway-svg");
  const body = root.querySelector("#runway-rows");
  const outEl = root.querySelector("#out-month");
  const statusEl = root.querySelector("#runway-status");
  const naiveEl = root.querySelector("#naive");

  function readState() {
    const state = { months: 18 };
    ids.forEach((id) => { state[id] = $(id).value; });
    return state;
  }

  function fillCanon() {
    const c = M.RUNWAY_CANON;
    ids.forEach((id) => { $(id).value = c[id]; });
    draw();
  }

  function drawChart(result) {
    const w = Math.max(280, Math.round(svg.clientWidth || 720));
    const h = w < 520 ? 260 : 300;
    const padL = 44, padR = 12, padT = 24, padB = 40;
    const cash = result.rows.map((r) => Number(r.cash) / 100);
    let lo = Math.min(0, ...cash), hi = Math.max(0, ...cash);
    if (hi === lo) hi = lo + 1;
    const x = (m) => padL + m / result.months * (w - padL - padR);
    const y = (v) => padT + (hi - v) / (hi - lo) * (h - padT - padB);
    let d = "";
    result.rows.forEach((r, i) => { d += (i ? "L" : "M") + x(r.month) + " " + y(Number(r.cash) / 100); });
    let html = '<line class="hair" x1="' + padL + '" y1="' + y(hi) + '" x2="' + (w - padR) + '" y2="' + y(hi) + '"></line>';
    html += '<line class="zero" x1="' + padL + '" y1="' + y(0) + '" x2="' + (w - padR) + '" y2="' + y(0) + '"></line>';
    html += '<path class="curve" d="' + d + '"></path>';
    html += '<text class="label" x="' + padL + '" y="' + (h - 12) + '">Month 0</text>';
    html += '<text class="label" x="' + (w - padR) + '" y="' + (h - 12) + '" text-anchor="end">Month ' + result.months + "</text>";
    html += '<text class="label" x="' + (padL + 6) + '" y="' + (y(hi) + 14) + '">' + hi.toFixed(0) + "</text>";
    html += '<text class="label" x="' + (padL + 6) + '" y="' + (y(lo) - 8) + '">' + lo.toFixed(0) + "</text>";
    if (result.out != null) {
      const prev = result.rows[result.out - 1];
      const cur = result.rows[result.out];
      const a = Number(prev.cash), b = Number(cur.cash);
      const t = a === b ? 1 : a / (a - b);
      const mx = x(prev.month + t);
      html += '<circle class="mark" cx="' + mx + '" cy="' + y(0) + '" r="6"></circle>';
      html += '<text class="gap-label" x="' + mx + '" y="' + (y(0) - 12) + '" text-anchor="middle">Month ' + result.out + "</text>";
    }
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = html;
  }

  function draw() {
    const result = M.inspectRunway(readState());
    if (result.why) {
      statusEl.textContent = "Enter figures the calculator can read.";
      return;
    }
    outEl.textContent = result.out == null ? "Does not run out" : String(result.out);
    outEl.className = "figure " + (result.out == null ? "is-ok" : "is-gap");
    naiveEl.textContent = result.naive == null ? "Net burn is not positive in month 1, so Cash / Net Burn has nothing to divide." :
      "Naive Cash / Net Burn, using month-1 revenue minus burn and ignoring delay and steps: " + result.naive.toFixed(1) + " months.";
    statusEl.textContent = result.out == null
      ? "Cash stays at or above nil through month " + result.months + "."
      : "Cash runs out in month " + result.out + ". The gold marker is the zero crossing.";
    body.innerHTML = result.rows.filter((r) => r.month > 0).map((r) => {
      const cls = r.cash < 0n ? ' class="is-out"' : "";
      return "<tr" + cls + "><td>" + r.month + "</td><td>" + M.formatCents(r.revenue, 2) + "</td><td>" +
        M.formatCents(r.collect, 2) + "</td><td>" + M.formatCents(r.burn, 2) + "</td><td>" +
        M.formatCents(r.hire, 2) + "</td><td>" + M.formatCents(r.capex, 2) + "</td><td>" +
        M.formatCents(r.cash, 2) + "</td></tr>";
    }).join("");
    drawChart(result);
  }

  ids.forEach((id) => $(id).addEventListener("input", draw));
  root.querySelector("#reset").addEventListener("click", fillCanon);
  window.addEventListener("resize", draw);
  fillCanon();
  requestAnimationFrame(draw);
})();
