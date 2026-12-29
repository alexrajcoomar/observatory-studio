/* Live 5x5 WACC vs terminal growth DCF sensitivity matrix. */
(function () {
  "use strict";
  const M = window.GuideMath;
  const root = document.getElementById("dcf-lab");
  if (!M || !root) return;

  const ids = ["fcf", "growth", "wacc", "g", "waccStep", "gStep", "method", "multiple"];
  const $ = (id) => root.querySelector("#" + id);
  const head = root.querySelector("#dcf-head");
  const body = root.querySelector("#dcf-rows");
  const baseEl = root.querySelector("#base-ev");
  const statusEl = root.querySelector("#dcf-status");
  const formula = root.querySelector("#gordon-formula");

  function readState() {
    const state = { years: 5 };
    ids.forEach((id) => { state[id] = $(id).value; });
    return state;
  }

  function fillCanon() {
    const c = M.DCF_CANON;
    ids.forEach((id) => { $(id).value = c[id]; });
    draw();
  }

  function draw() {
    const state = readState();
    const grid = M.dcfGrid(state);
    if (grid.why) {
      statusEl.textContent = "Enter figures the matrix can read.";
      return;
    }
    if (grid.base.why === "rate") {
      baseEl.textContent = "No value";
      baseEl.className = "figure is-gap";
      statusEl.textContent = "WACC must stay above terminal growth. Gordon growth divides by WACC minus g, so a rate at or below g has no finite value.";
    } else if (grid.base.why) {
      baseEl.textContent = "No value";
      statusEl.textContent = "No enterprise value can be worked out from those figures.";
    } else {
      baseEl.textContent = M.formatEv(grid.base.ev);
      baseEl.className = "figure is-ok";
      statusEl.textContent = "Base enterprise value " + M.formatEv(grid.base.ev) + ". Each cell recomputes the same five-year model at that WACC and that terminal growth.";
    }
    head.innerHTML = "<tr><th>WACC \\ g</th>" + grid.gs.map((g) => "<th>" + g.toFixed(1) + "%</th>").join("") + "</tr>";
    body.innerHTML = grid.cells.map((row, r) => {
      const w = grid.waccs[r];
      return "<tr><th>" + w.toFixed(1) + "%</th>" + row.map((c, q) => {
        const base = r === 2 && q === 2;
        if (c.why) return '<td class="is-guard">n.m.</td>';
        return '<td class="' + (base ? "is-base" : "") + '">' + c.printed + "</td>";
      }).join("") + "</tr>";
    }).join("");
    const method = state.method === "exit" ? "exit" : "gordon";
    formula.textContent = method === "gordon"
      ? "Gordon growth: TV = FCF5 x (1 + g) / (WACC - g). Guard: if WACC <= g, the cell is n.m."
      : "Exit multiple: TV = FCF5 x exit multiple. The WACC still discounts the five explicit years and the terminal value.";
  }

  ids.forEach((id) => $(id).addEventListener("input", draw));
  root.querySelector("#reset").addEventListener("click", fillCanon);
  fillCanon();
})();
