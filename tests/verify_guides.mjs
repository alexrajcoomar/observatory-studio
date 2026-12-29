import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const math = require(join(root, "guides/math.js"));

const GUIDE_FILES = [
  "guides/index.html",
  "guides/guides.css",
  "guides/math.js",
  "guides/bridge-lab.js",
  "guides/runway-lab.js",
  "guides/dcf-lab.js",
  "guides/bridge-chart-does-not-add-up/index.html",
  "guides/cash-runway-calculator/index.html",
  "guides/dcf-sensitivity-table-excel/index.html"
];

const DCF_CELLS = [
  ["378.8", "401.2", "427.3", "458.2", "495.3"],
  ["331.2", "347.6", "366.3", "387.9", "413.1"],
  ["294.2", "306.6", "320.5", "336.3", "354.4"],
  ["264.6", "274.2", "284.9", "296.8", "310.3"],
  ["240.4", "248.0", "256.4", "265.7", "276.0"]
];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

describe("canonical guide arithmetic", () => {
  it("bridge Synthetic Data leaves a residual of -7.2", () => {
    const result = math.inspectBridge(math.BRIDGE_CANON);
    assert.equal(result.why, undefined);
    assert.equal(result.gapLabel, "-7.2");
    assert.equal(result.gap, -720n);
    assert.equal(math.formatTenthsFromCents(result.walked), "49.5");
    assert.equal(result.foots, false);
  });

  it("runway Synthetic Data runs out in month 10", () => {
    const result = math.inspectRunway(math.RUNWAY_CANON);
    assert.equal(result.why, undefined);
    assert.equal(result.out, 10);
    assert.equal(result.rows[9].cash > 0n, true);
    assert.equal(result.rows[10].cash < 0n, true);
    assert.equal(result.rows.length, 19);
  });

  it("DCF base enterprise value is 320.5 and all 25 cells match", () => {
    const grid = math.dcfGrid(math.DCF_CANON);
    assert.equal(grid.why, undefined);
    assert.equal(math.formatEv(grid.base.ev), "320.5");
    assert.ok(Math.abs(grid.base.ev - 320.5) < 1e-9);
    assert.equal(grid.cells.length, 5);
    let count = 0;
    grid.cells.forEach((row, r) => {
      assert.equal(row.length, 5);
      row.forEach((cell, c) => {
        assert.equal(cell.why, undefined);
        assert.equal(cell.printed, DCF_CELLS[r][c]);
        count += 1;
      });
    });
    assert.equal(count, 25);
  });

  it("guards Gordon growth when WACC is at or below g", () => {
    assert.equal(math.dcfValue({ ...math.DCF_CANON, wacc: "2", g: "2" }).why, "rate");
    assert.equal(math.dcfValue({ ...math.DCF_CANON, wacc: "1.5", g: "2" }).why, "rate");
    const grid = math.dcfGrid({ ...math.DCF_CANON, wacc: "3", g: "2", waccStep: "1", gStep: "0.5" });
    const guarded = grid.cells.flat().filter((cell) => cell.why === "rate");
    assert.ok(guarded.length > 0);
    guarded.forEach((cell) => assert.ok(cell.wacc <= cell.g));
  });
});

describe("guide hygiene", () => {
  const texts = GUIDE_FILES.map((rel) => ({ rel, text: read(rel) }));

  it("contains zero em dashes", () => {
    for (const file of texts) {
      assert.equal(file.text.includes("\u2014"), false, file.rel);
      assert.equal(file.text.includes("\u2013"), false, file.rel);
    }
    const index = read("index.html");
    assert.equal(index.includes("\u2014"), false, "index.html");
    assert.equal(index.includes("\u2013"), false, "index.html");
  });

  it("contains zero personal-name leaks", () => {
    const banned = [/alex/i, /leesharam/i, /rajcoomar/i, /waterloo/i];
    for (const file of texts) {
      for (const pattern of banned) {
        assert.equal(pattern.test(file.text), false, file.rel + " " + pattern);
      }
    }
  });

  it("has zero external CDN runtime dependencies", () => {
    const allowed = /^(https:\/\/observatory-studio\.pages\.dev\/|https:\/\/schema\.org$)/;
    const runtime = /<(?:script|link)[^>]+(?:src|href)=["'](https?:\/\/[^"']+)["'][^>]*>/gi;
    for (const file of texts) {
      if (!file.rel.endsWith(".html") && !file.rel.endsWith(".js") && !file.rel.endsWith(".css")) continue;
      for (const match of file.text.matchAll(runtime)) {
        const tag = match[0];
        const url = match[1];
        const isMeta = /rel=["']canonical["']/.test(tag) || /rel=["']icon["']/.test(tag);
        if (/rel=["']canonical["']/.test(tag)) {
          assert.match(url, /^https:\/\/observatory-studio\.pages\.dev\//, file.rel + " " + url);
          continue;
        }
        assert.equal(/^https?:\/\//.test(url) && !isMeta, false, file.rel + " runtime " + url);
      }
      const urls = file.text.match(/https?:\/\/[^\s"'<>]+/g) || [];
      for (const url of urls) {
        const liveCheckout = file.rel === "guides/index.html" && /^https:\/\/buy\.polar\.sh\//.test(url);
        assert.equal(allowed.test(url) || liveCheckout, true, file.rel + " " + url);
      }
    }
  });

  it("has zero stale from $24 price copy on the guides", () => {
    for (const file of texts) {
      assert.equal(/from \$24/i.test(file.text), false, file.rel);
    }
  });

  it("labels Synthetic Data and includes a non-advisory disclaimer", () => {
    for (const rel of [
      "guides/bridge-chart-does-not-add-up/index.html",
      "guides/cash-runway-calculator/index.html",
      "guides/dcf-sensitivity-table-excel/index.html"
    ]) {
      const text = read(rel);
      assert.match(text, /Synthetic Data/);
      assert.match(text, /not investment, tax, accounting or legal advice/);
      assert.match(text, /"@type": "TechArticle"/);
    }
    assert.match(read("guides/index.html"), /"@type": "TechArticle"/);
  });

  it("lists the six live guides and the three new guides", () => {
    const hub = read("guides/index.html");
    const live = [
      ["/guides/ebitda-profit-bridge/", "EBITDA profit bridge waterfall chart that foots"],
      ["/guides/quarterly-revenue-bridge/", "Quarterly revenue bridge from starting ARR to ending ARR"],
      ["/guides/budget-to-actual-variance/", "Budget to actual variance waterfall chart"],
      ["/guides/python-financial-waterfall-svg/", "Zero-dependency Python financial waterfall charts as SVG"],
      ["/guides/board-deck-chart-typography/", "Executive chart typography for board decks and investor memos"],
      ["/guides/dark-mode-financial-dashboard-css/", "Dark mode CSS architecture for financial dashboards"]
    ];
    const added = [
      ["/guides/bridge-chart-does-not-add-up/", "Why your bridge chart does not add up"],
      ["/guides/cash-runway-calculator/", "Cash runway calculator: which month does the cash run out?"],
      ["/guides/dcf-sensitivity-table-excel/", "DCF sensitivity table in Excel: two ways to build it"]
    ];
    for (const [href, title] of live.concat(added)) {
      assert.match(hub, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(hub, new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }
    assert.match(hub, /How to build an EBITDA bridge from signed drivers/);
    assert.match(hub, /Guides for Financial Exhibits and Interfaces/);
  });

  it("does not modify demos/ beyond the live storefront branch", () => {
    const diff = execFileSync("git", ["diff", "--name-only", "origin/cursor/sync-live-storefront-26fc", "--", "demos"], {
      cwd: root,
      encoding: "utf8"
    }).trim();
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "--", "demos"], {
      cwd: root,
      encoding: "utf8"
    }).trim();
    assert.equal(diff, "");
    assert.equal(untracked, "");
  });

  it("guide pages stay self-contained local files", () => {
    const pages = walk(join(root, "guides")).filter((path) => path.endsWith(".html"));
    assert.equal(pages.length, 10);
    for (const rel of [
      "guides/bridge-chart-does-not-add-up/index.html",
      "guides/cash-runway-calculator/index.html",
      "guides/dcf-sensitivity-table-excel/index.html",
      "guides/index.html"
    ]) {
      const text = read(rel);
      assert.match(text, /Observatory Studio/);
      assert.doesNotMatch(text, /cdn\.|unpkg\.|jsdelivr|googleapis|posthog/i);
    }
  });
});
