/* Live Bridge Gap Inspector. All money stays in integer cents. */
(function () {
  "use strict";
  const M = window.GuideMath;
  const root = document.getElementById("bridge-lab");
  if (!M || !root) return;

  const state = {
    open: M.BRIDGE_CANON.open,
    close: M.BRIDGE_CANON.close,
    drivers: M.BRIDGE_CANON.drivers.map((d) => Object.assign({}, d))
  };

  const $ = (sel) => root.querySelector(sel);
  const openInput = $("#open");
  const closeInput = $("#close");
  const list = $("#drivers");
  const gapEl = $("#gap");
  const statusEl = $("#status");
  const svg = $("#bridge-svg");
  const tableBody = $("#bridge-rows");

  function cloneCanon() {
    state.open = M.BRIDGE_CANON.open;
    state.close = M.BRIDGE_CANON.close;
    state.drivers = M.BRIDGE_CANON.drivers.map((d) => Object.assign({}, d));
    openInput.value = state.open;
    closeInput.value = state.close;
    renderDrivers();
    draw();
  }

  function renderDrivers() {
    list.innerHTML = "";
    state.drivers.forEach((d, i) => {
      const row = document.createElement("div");
      row.className = "driver";
      row.innerHTML =
        '<span class="name"></span>' +
        '<input inputmode="decimal" aria-label="">' +
        '<button class="chip" type="button" data-act="sign">Flip sign</button>' +
        '<button class="chip" type="button" data-act="on">Include</button>';
      row.querySelector(".name").textContent = d.name;
      const input = row.querySelector("input");
      input.value = d.value;
      input.setAttribute("aria-label", d.name + " driver");
      input.addEventListener("input", () => { d.value = input.value; draw(); });
      const sign = row.querySelector('[data-act="sign"]');
      const on = row.querySelector('[data-act="on"]');
      on.setAttribute("aria-pressed", d.on ? "true" : "false");
      on.textContent = d.on ? "Included" : "Missing";
      sign.addEventListener("click", () => {
        const parsed = M.parseCents(d.value);
        if (parsed.cents == null) return;
        d.value = M.formatCents(-parsed.cents, 1);
        input.value = d.value;
        draw();
      });
      on.addEventListener("click", () => {
        d.on = !d.on;
        on.setAttribute("aria-pressed", d.on ? "true" : "false");
        on.textContent = d.on ? "Included" : "Missing";
        draw();
      });
      list.appendChild(row);
    });
  }

  function n(cents) { return Number(cents) / 100; }

  function drawChart(result) {
    const items = [{ name: "Prior year", from: 0, to: n(result.open), kind: "total" }]
      .concat(result.steps.map((s) => ({ name: s.name, from: n(s.from), to: n(s.to), kind: s.amount < 0n ? "down" : "up", off: !s.on })))
      .concat(result.foots ? [] : [{ name: "Not explained", from: n(result.walked), to: n(result.close), kind: "gap" }])
      .concat([{ name: "This year", from: 0, to: n(result.close), kind: "total" }]);
    const w = Math.max(320, Math.round(svg.clientWidth || 720));
    const narrow = w < 560;
    const h = narrow ? 340 : 300;
    const padL = 28, padR = 28, padT = 28, padB = narrow ? 78 : 56;
    const levels = items.flatMap((i) => [i.from, i.to, 0]);
    let lo = Math.min.apply(null, levels), hi = Math.max.apply(null, levels);
    if (hi === lo) hi = lo + 1;
    const y = (v) => padT + (hi - v) / (hi - lo) * (h - padT - padB);
    const slot = (w - padL - padR) / items.length;
    let html = '<line class="axis" x1="' + padL + '" y1="' + y(0) + '" x2="' + (w - padR) + '" y2="' + y(0) + '"></line>';
    items.forEach((item, i) => {
      const x = padL + i * slot + slot * 0.18;
      const bw = slot * 0.64;
      const top = Math.min(y(item.from), y(item.to));
      const ht = Math.max(2, Math.abs(y(item.to) - y(item.from)));
      const cls = item.kind === "gap" ? "bar bar-gap" : item.kind === "down" ? "bar bar-down" : "bar";
      html += '<rect class="' + cls + '" x="' + x + '" y="' + top + '" width="' + bw + '" height="' + ht + '"></rect>';
      if (i < items.length - 1 && item.kind !== "total") {
        const yj = y(item.to);
        html += '<line class="join" x1="' + (x + bw) + '" y1="' + yj + '" x2="' + (padL + (i + 1) * slot + slot * 0.18) + '" y2="' + yj + '"></line>';
      }
      const label = item.kind === "total" ? M.formatTenthsFromCents(M.parseCents(String(item.to)).cents) :
        (item.kind === "gap" ? M.formatTenthsFromCents(result.gap) : M.formatTenthsFromCents(result.steps[i - 1].amount));
      html += '<text class="' + (item.kind === "gap" ? "gap-label" : "value") + '" x="' + (x + bw / 2) + '" y="' + (top - 8) + '" text-anchor="middle">' + label + "</text>";
      const short = { "Prior year": "Open", "Input costs": "Costs", "Not explained": "Gap", "This year": "Close" };
      const name = narrow ? (short[item.name] || item.name) : item.name;
      const lx = x + bw / 2;
      const ly = h - (narrow ? 28 : 18);
      html += '<text class="label" x="' + lx + '" y="' + ly + '" text-anchor="' + (narrow ? "end" : "middle") + '"' +
        (narrow ? ' transform="rotate(-48 ' + lx + " " + ly + ')"' : "") + ">" + name + "</text>";
    });
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = html;
  }

  function drawTable(result) {
    const rows = [];
    rows.push(["Prior year", M.formatTenthsFromCents(result.open), M.formatTenthsFromCents(result.open), ""]);
    result.steps.forEach((s) => {
      rows.push([s.name + (s.on ? "" : " (missing)"), M.formatTenthsFromCents(s.amount), M.formatTenthsFromCents(s.to), s.on ? "" : "Left out of the sum"]);
    });
    if (!result.foots) rows.push(["Not explained", M.formatTenthsFromCents(result.gap), M.formatTenthsFromCents(result.close), "Residual"]);
    rows.push(["This year, as given", M.formatTenthsFromCents(result.close), M.formatTenthsFromCents(result.close), result.foots ? "It foots" : "Does not foot"]);
    tableBody.innerHTML = rows.map((r) => "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td><td>" + r[3] + "</td></tr>").join("");
  }

  function draw() {
    state.open = openInput.value;
    state.close = closeInput.value;
    const result = M.inspectBridge(state);
    if (result.why) {
      statusEl.textContent = "Enter figures the inspector can read. Nothing was changed in the chart.";
      return;
    }
    gapEl.textContent = result.foots ? "0.0" : result.gapLabel;
    gapEl.className = "figure " + (result.foots ? "is-ok" : "is-gap");
    statusEl.textContent = result.foots
      ? "The steps add to the closing figure. There is no residual."
      : "Not explained: " + result.gapLabel + ". The steps walk to " + M.formatTenthsFromCents(result.walked) + ", and the close given is " + M.formatTenthsFromCents(result.close) + ".";
    drawChart(result);
    drawTable(result);
  }

  openInput.addEventListener("input", draw);
  closeInput.addEventListener("input", draw);
  $("#reset").addEventListener("click", cloneCanon);
  window.addEventListener("resize", draw);
  renderDrivers();
  draw();
  requestAnimationFrame(draw);
})();
