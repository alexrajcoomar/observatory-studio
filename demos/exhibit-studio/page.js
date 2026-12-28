/* The page: what is on the plate, taking hold of it, typing over it, going back, and keeping it.
   Each exhibit brings its own arithmetic, drawing and words; nothing here knows what a bridge is. */
(function () {
  "use strict";
  const P = window.Plate, X = window.Exhibits, $ = id => document.getElementById(id), KEY = "exhibit-studio:1";
  const art = $("art"), over = $("over"), plate = $("plate"), root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)"), copy = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ------------------------------------------------------------ what is kept */
  const route = new URLSearchParams(location.search);
  const requested = new Map([["bridge","bridge"], ["worth","worth"], ["cash","lasts"]]).get(route.get("exhibit"));
  // Campaign samples are temporary. An existing set of figures stays untouched.
  const trial = !!requested && route.get("sample") === "1";
  let doc = load(), past = [], next = [], sel = null, notice = "", told = [], shown = null, moving = 0, held = null, typing = null;
  if (requested) doc.tab = requested;
  if (trial) {
    $("forget").hidden = true;
    const forget = $("forget"), footerNote = forget.parentElement;
    footerNote.innerHTML = 'Sample edits stay on this page until you leave. <a class="lnk" href="./">Back to my saved figures</a>';
    footerNote.append(forget);
  }
  function load() {
    if (trial) return {tab: requested, ex: {}};
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Object.hasOwn(X, d.tab) && d.ex && typeof d.ex === "object") return d; } catch (e) { /* a fresh start */ }
    return { tab: "bridge", ex: {} };
  }
  const kind = () => X[doc.tab], state = () => doc.ex[doc.tab] || (doc.ex[doc.tab] = kind().start());
  const keep = () => { if (trial) return; try { localStorage.setItem(KEY, JSON.stringify(doc)); } catch (e) { /* private window: it is simply not kept */ } };
  /* Every change goes through here, so every change can be undone. */
  function change(fn, o) {
    const before = copy(doc), got = fn(state()) || {};
    if (JSON.stringify(before) === JSON.stringify(doc)) return got;
    if (!o?.navigation) window.exhibitCounts?.edit();
    past.push(before); if (past.length > 200) past.shift(); next = [];
    keep(); if (!(o && o.quiet)) notice = ""; settle();
    return got;
  }
  function back(from, to) {
    if (!from.length) return;
    to.push(copy(doc)); doc = from.pop(); keep(); notice = "";
    if (sel && !(state().rows || []).some(r => r.id === sel)) sel = null;
    settle(); say(kind().verdict(state()));
  }
  const say = s => { $("said").textContent = s; };

  /* ------------------------------------------------------------ drawing */
  const inks = () => P.inksOf(root.dataset.theme === "dark" ? "dark" : "light", state().ink);
  let onPaper = null;                                 // inks for the printer, while it prints
  const narrow = () => innerWidth < 900 && !onPaper;
  function draw(geo, laid) {
    const st = state(), k = kind(), o = { inks: onPaper || inks(), geo, laid, was: held && held.was, width: Math.max(280, Math.round(plate.clientWidth)) };
    const pl = narrow() ? k.tall(st, o) : k.wide(st, o);
    if (root.dataset.countedTab !== doc.tab) { window.exhibitCounts?.show(doc.tab); root.dataset.countedTab = doc.tab; }
    shown = pl; const says = pl.head + ". " + k.verdict(st); if ($("art-says").textContent !== says) $("art-says").textContent = says;
    art.setAttribute("viewBox", `0 0 ${pl.w} ${pl.h}`);
    plate.style.aspectRatio = pl.w + "/" + pl.h;
    plate.style.setProperty("--u", plate.clientWidth / pl.w + "px");
    const hide = typing && pl.hot.find(h => h.k === typing);
    P.patch(art, hide ? pl.nodes.filter(n => !n.k.startsWith(hide.nk)) : pl.nodes);
    lay(pl);
  }
  const lerp = (a, b, t) => {
    if (typeof b === "number") return typeof a === "number" ? a + (b - a) * t : b;
    if (b && typeof b === "object") { const o = Array.isArray(b) ? [] : {}; if (a == null && "from" in b && "to" in b) a = Object.assign({}, b, { to: b.from }); for (const k in b) o[k] = lerp(a && a[k], b[k], t); return o; }
    return b;
  };
  let geoNow = null;
  /* Go from the drawing on the page to the new one: a short settling, or none at all when motion is unwelcome. */
  function settle() {
    cancelAnimationFrame(moving);
    const laid = kind().lay(state()), from = geoNow, start = performance.now(), last = laid.geo;
    chrome();
    if (!from || still.matches || document.hidden) { geoNow = last; return draw(last, laid); }
    const tick = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 220)), e = 1 - Math.pow(1 - t, 3);
      geoNow = t < 1 ? lerp(from, last, e) : last;
      draw(geoNow, laid);
      if (t < 1) moving = requestAnimationFrame(tick);
    };
    tick(start);
  }
  /* While a bar is held the scale stands still, unless the bar would leave it. */
  function follow() {
    cancelAnimationFrame(moving);
    const laid = kind().lay(state(), held && held.scale);
    geoNow = laid.geo; draw(laid.geo, laid); figures(); tell();
  }

  /* ------------------------------------------------------------ the layer you touch, over the drawing */
  const spots = new Map();
  function lay(pl) {
    const left = new Set(spots.keys());
    let at = over.firstChild;
    pl.hot.forEach(h => {
      let e = spots.get(h.k);
      if (!e) { e = h.kind === "bar" ? grip(h) : h.kind === "press" ? press(h) : field(h); spots.set(h.k, e); }
      left.delete(h.k); e._h = h;
      const pc = (v, of) => (v / of * 100).toFixed(3) + "%", css = `left:${pc(h.x, pl.w)};top:${pc(h.y, pl.h)};width:${pc(h.w, pl.w)};height:${pc(h.h, pl.h)};` + (h.kind === "bar"
        ? `--cap:${h.across ? ((h.cap - h.x) / h.w * 100).toFixed(2) : ((h.cap - h.y) / h.h * 100).toFixed(2)}%`
        : `font-size:calc(var(--u)*${h.size});line-height:${(h.lead || h.size * 1.25) / h.size};text-align:${h.align || "left"};font-weight:${h.weight || 400};font-style:${h.italic ? "italic" : "normal"};font-variation-settings:"opsz" ${Math.max(8, Math.min(60, h.size))}`);
      if (e._css !== css) { e.style.cssText = css; e._css = css; }
      if (h.kind === "bar") {
        const now = kind().now(state(), h), words = kind().speak(state(), h);
        if (e._words !== words) { e.setAttribute("aria-valuenow", now); e.setAttribute("aria-valuetext", words); e._words = words; }
        e.setAttribute("aria-label", h.label || "No name");
        e.classList.toggle("fixed", !kind().canMove(state(), h)); e.classList.toggle("on", sel === h.id); e.classList.toggle("across", !!h.across); e.classList.toggle("point", !!h.point);
      } else if (h.kind === "press") { if (e._words !== h.label) { e.setAttribute("aria-label", h.label); e._words = h.label; } }
      else if (typing !== h.k) { const v = kind().get(state(), h); if (e.value !== v) e.value = v; e.setAttribute("aria-label", h.label); }
      if (at === e) at = at.nextSibling; else if (document.activeElement !== e) over.insertBefore(e, at);
    });
    left.forEach(k => { spots.get(k).remove(); spots.delete(k); });
  }

  /* a figure, a name or a heading typed over where it is printed */
  function field(h) {
    const e = document.createElement(h.many ? "textarea" : "input");
    e.className = "type " + h.field; e.spellcheck = false; e.autocomplete = "off";
    if (h.field === "amount" || h.number) e.inputMode = "text";
    if (h.number) { e.classList.add("number"); scrub(e); }
    let before = null, first = "";
    const begin = () => {
      if (before) return;
      typing = e._h.k; first = e.value = kind().get(state(), e._h); before = copy(doc);
      if (e._h.id) { sel = e._h.id; }
      redraw(); if (matchMedia("(pointer:fine)").matches) e.select();
    };
    e.addEventListener("focus", begin);
    e.addEventListener("input", () => {
      if (!before) begin();
      doc = copy(before);
      if (e.value !== first) kind().set(state(), e._h, e.value);
      follow(); mirror();
    });
    const done = () => {
      if (!before) return;
      const now = e.value; doc = before; before = null; typing = null;
      const h2 = e._h, bad = now === first ? "" : (() => { let w = ""; change(st => { w = kind().set(st, h2, now); }); return w; })();
      if (bad) { notice = bad; say(bad); } else if (now !== first) say(kind().verdict(state()));
      keep(); settle();
    };
    e.addEventListener("blur", done);
    e.addEventListener("keydown", ev => {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); done(); begin(); }
      if (ev.key === "Escape") { e.value = first; done(); e.blur(); }
      if ((ev.key === "ArrowUp" || ev.key === "ArrowDown") && (e._h.field === "amount" || e._h.number)) {
        ev.preventDefault(); const h2 = e._h; done();
        let bad = ""; change(st => { bad = kind().nudge(st, h2, (ev.key === "ArrowUp" ? 1 : -1) * (ev.shiftKey ? 10 : 1)) || ""; }); if (bad) notice = bad;
        begin(); say(bad || kind().speak(state(), h2) + ". " + kind().verdict(state()));
      }
    });
    return e;
  }

  /* a place on the plate that can be pressed */
  function press() {
    const e = document.createElement("button"); e.type = "button"; e.className = "press";
    e.addEventListener("click", () => { change(st => { kind().press(st, e._h); }); say(kind().verdict(state())); });
    return e;
  }
  /* A printed figure drawn sideways: every few points of travel are one step of its last digit. */
  function scrub(e) {
    let from = null, just = false;
    e.addEventListener("pointerdown", ev => { if (ev.button || typing === e._h.k) return; from = { x: ev.clientX, doc: copy(doc), by: 0, on: false }; e.setPointerCapture(ev.pointerId); });
    e.addEventListener("mousedown", ev => { if (typing !== e._h.k) ev.preventDefault(); });
    e.addEventListener("pointermove", ev => {
      if (!from) return;
      const dx = ev.clientX - from.x;
      if (!from.on) { if (Math.abs(dx) < 5) return; from.on = true; root.classList.add("holding", "sideways"); }
      const by = Math.trunc(dx / 5) * (ev.shiftKey ? 10 : 1); if (by === from.by) return;
      from.by = by; const now = copy(from.doc), keepDoc = doc; doc = now;
      const bad = kind().nudge(state(), e._h, by); if (bad) { doc = keepDoc; notice = bad; } else notice = "";
      follow();
    });
    const drop = () => {
      if (!from) return; const f = from; from = null; root.classList.remove("holding", "sideways"); if (!f.on) return;
      just = true; setTimeout(() => { just = false; }, 0);
      const now = doc, n2 = notice; doc = f.doc; change(() => { doc = now; }); notice = n2; settle(); say(kind().speak(state(), e._h) + ". " + kind().verdict(state()));
    };
    e.addEventListener("pointerup", drop); e.addEventListener("pointercancel", drop);
    e.addEventListener("click", () => { if (!just && typing !== e._h.k) e.focus(); });
  }

  /* a bar to take hold of, by mouse, finger or keys */
  function grip(h) {
    const e = document.createElement("div");
    e.className = "grip"; e.tabIndex = 0; e.setAttribute("role", "slider"); e.setAttribute("aria-orientation", h.across ? "horizontal" : "vertical");
    
    if (h.point) e.append(document.createElement("i"));
    let from = null;
    e.addEventListener("pointerdown", ev => {
      if (ev.button) return;
      pick(e._h.id); if (!kind().canMove(state(), e._h)) return;
      ev.preventDefault(); e.focus({ preventScroll: true });
      e.setPointerCapture(ev.pointerId);
      from = { x: ev.clientX, y: ev.clientY, doc: copy(doc), hold: null };
    });
    e.addEventListener("pointermove", ev => {
      if (!from) return;
      const h2 = e._h, px = h2.across ? ev.clientX - from.x : from.y - ev.clientY;
      if (!from.hold) {
        if (Math.abs(px) < 3) return;
        from.hold = kind().grab(state(), h2); from.grain = shown.w / plate.clientWidth / shown.scale.perUnit;
        held = { was: from.hold.was, scale: Object.assign({ cut: shown.laid.cut }, shown.laid.geo) };
        root.classList.add("holding");
      }
      from.hold.move(px * from.grain, from.grain); notice = ""; follow();
    });
    const drop = () => {
      if (!from) return;
      const f = from; from = null; root.classList.remove("holding");
      if (!f.hold) return;
      held = null; const now = doc; doc = f.doc;
      change(() => { doc = now; }); settle(); say(kind().speak(state(), e._h) + ". " + kind().verdict(state()));
    };
    e.addEventListener("pointerup", drop); e.addEventListener("pointercancel", drop); e.addEventListener("lostpointercapture", drop);
    e.addEventListener("focus", () => pick(e._h.id));
    e.addEventListener("keydown", ev => {
      const h2 = e._h, by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key];
      if (by && ev.altKey && h2.id) { ev.preventDefault(); return act(by > 0 ? "later" : "earlier"); }
      if (by && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault(); if (!kind().canMove(state(), h2)) return;
        change(st => { kind().nudge(st, h2, by * (ev.shiftKey ? 10 : 1)); }); say(kind().verdict(state()));
      }
      if (ev.key === "Enter") { ev.preventDefault(); const a = spots.get("a-" + h2.id) || spots.get("g-" + h2.id); if (a) a.focus(); }
      if ((ev.key === "Delete" || ev.key === "Backspace") && h2.id && kind().tell(state(), h2.id).some(x => x[1] === "out")) { ev.preventDefault(); act("out"); plate.focus({ preventScroll: true }); }
      if (ev.key === "Escape") { sel = null; e.blur(); redraw(); }
    });
    return e;
  }
  function pick(id) { if (sel === id || id == null) return; sel = id; notice = ""; redraw(); }
  function redraw() { draw(geoNow, kind().lay(state())); tell(); }
  function act(what) {
    const got = change(st => kind().act(st, what, sel));
    if ("sel" in got) sel = got.sel;
    chrome(); redraw();
    if (got.type) { const e = spots.get("n-" + got.sel); if (e) { e.focus(); } }
    say(kind().verdict(state()));
  }

  /* ------------------------------------------------------------ the lines round the plate */
  const button = (what, says, cls) => `<button type="button" data-do="${esc(what)}"${cls ? ` class="${cls}"` : ""}>${esc(says)}</button>`;
  function tell() {
    const list = notice ? [["", notice]] : kind().tell(state(), sel);
    const html = list.map(([t, a, b]) => t === "do" ? button(a, b, "lnk") : t === "b" ? `<b>${esc(a)}</b>` : `<span${t ? ` class="${t}"` : ""}>${esc(a)}</span>`).join(" ");
    const e = $("tell"); if (e._was !== html) { e.innerHTML = html; e._was = html; }
  }
  function chrome() {
    $("undo").disabled = !past.length; $("redo").disabled = !next.length;
    $("theme").textContent = root.dataset.theme === "dark" ? "Parchment" : "Obsidian";
    const tabs = Object.keys(X).map((k, i) => `<button type="button" data-tab="${k}"${k === doc.tab ? ' aria-current="page"' : ""}><i>${i + 1}</i> <span class="long">${esc(X[k].title)}</span><span class="short">${esc(X[k].short)}</span></button>`).join("");
    if ($("tabs")._was !== tabs) { $("tabs").innerHTML = tabs; $("tabs")._was = tabs; }
    const k = kind(), acts = (k.paste ? `<span class="paste-action">${button("paste", "Paste your figures", "main")}<span class="soft">Your figures stay on this machine</span></span>` : "") + (k.empty ? button("empty", "Start empty", "lnk") : "") +
      `<span class="samples">${k.samples.length > 1 ? `<span class="soft">Samples:</span> ` : ""}${k.samples.map((s, i) => button("sample-" + i, s[0], "lnk")).join(" ")}</span>`;
    if ($("acts")._was !== acts) { $("acts").innerHTML = acts; $("acts")._was = acts; }
    bench(); tell();
  }

  /* ------------------------------------------------------------ the bench: the column, the paste, the settings */
  let shape = "";
  function bench() {
    const k = kind(), st = state(), now = doc.tab + (k.column ? k.column(st).rows.map(r => r.id + r.sub + r.end).join() : "");
    if (now !== shape) {
      const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null, was = $("sheet") ? $("sheet").value : "";
      shape = now;
      $("bench").innerHTML = (k.column ? column(k, st) : "") + (k.about ? about(k) : "") + (k.paste ? paste(k) : "") + settings(k);
      $("bench").classList.toggle("two", !k.column);
      if ($("sheet")) $("sheet").value = was;
      read();
      if (focus) { const e = document.querySelector(`[data-f="${focus}"]`); if (e) e.focus(); }
    }
    figures(); marks();
  }
  function column(k, st) {
    const c = k.column(st);
    return `<section class="lines" aria-labelledby="lines-h"><h2 id="lines-h">The figures</h2><table><thead><tr><th scope="col">Line</th><th scope="col">Figure</th><th scope="col">Runs to</th><th scope="col"><span class="sr">Change the line</span></th></tr></thead><tbody>` +
      c.rows.map((r, i) => `<tr data-id="${r.id}"${r.end || r.sub ? ' class="stands"' : ""}><td><input data-f="n-${r.id}" data-k="name" aria-label="Name of line ${i + 1}" autocomplete="off" spellcheck="false"></td><td><input data-f="a-${r.id}" data-k="amount" aria-label="Figure of line ${i + 1}" autocomplete="off"></td><td class="runs"></td><td class="mv">` +
        (r.end ? "" : `<button type="button" data-row="earlier" aria-label="Move line ${i + 1} up"${r.first ? " disabled" : ""}>\u2191</button><button type="button" data-row="later" aria-label="Move line ${i + 1} down"${r.last ? " disabled" : ""}>\u2193</button><button type="button" data-row="${r.sub ? "step" : "sub"}" aria-pressed="${r.sub}" title="A subtotal is checked against the lines above it">Subtotal</button><button type="button" data-row="out" aria-label="Take line ${i + 1} out">\u00d7</button>`) + `</td></tr>`).join("") +
      `</tbody><tfoot><tr><td>The lines come to</td><td class="sum"></td><td class="says" colspan="2"></td></tr></tfoot></table>${button("add", "Add a step", "lnk")}</section>`;
  }
  function figures() {
    const k = kind(); if (!k.column) return;
    const c = k.column(state()), body = $("bench").querySelector("tbody"); if (!body) return;
    c.rows.forEach((r, i) => {
      const tr = body.rows[i]; if (!tr) return;
      const [n, a] = tr.querySelectorAll("input");
      if (document.activeElement !== n && n.value !== r.n) n.value = r.n;
      if (document.activeElement !== a && a.value !== r.v) a.value = r.v;
      a.classList.toggle("worked", r.worked);
      const runs = tr.querySelector(".runs"), t = r.gap ? "Not explained " + r.gap : r.runs; if (runs.textContent !== t) { runs.textContent = t; runs.classList.toggle("red", !!r.gap); }
    });
    const f = $("bench").querySelector("tfoot"), says = !c.foots ? "Check figures" : c.follow ? "" : c.review ? "Check source" : "Totals agree";
    f.querySelector(".sum").textContent = c.sum; f.querySelector(".says").textContent = says; f.classList.toggle("foots", c.foots && !c.follow && !c.review); f.classList.toggle("fails", !c.foots || c.review);
  }
  const mirror = () => { tell(); };
  const paste = k => `<section class="paste" aria-labelledby="paste-h"><h2 id="paste-h"><label for="sheet">Paste from a sheet</label></h2><textarea id="sheet" rows="7" spellcheck="false" placeholder="${esc(k.HINT)}"></textarea><p class="soft">Names in one column, figures in the next. The first line is the opening figure, the last the closing one. Brackets or a minus take away.</p>${button("read", "Draw these figures", "main")}<ul id="read" aria-live="polite"></ul></section>`;
  function read() { const e = $("read"); if (e) e.innerHTML = told.map(s => `<li>${esc(s)}</li>`).join(""); }
  const about = k => `<section class="about" aria-labelledby="about-h"><h2 id="about-h">How it is worked out</h2>${k.about.map(s => `<p>${esc(s)}</p>`).join("")}</section>`;
  const settings = k => `<section class="set" aria-labelledby="set-h"><h2 id="set-h">How it is printed</h2>` + k.settings.map(([key, says, type, list]) =>
    type === "one" ? `<fieldset><legend>${esc(says)}</legend><span>${list.map(([v, s], i) => `<label><input type="radio" name="${key}" value="${i}" data-f="s-${key}-${i}"><span>${esc(s)}</span></label>`).join("")}</span></fieldset>`
      : type === "pick" ? `<label class="pick"><span>${esc(says)}</span><select name="${key}" data-f="s-${key}">${list.map(([, s], i) => `<option value="${i}">${esc(s)}</option>`).join("")}</select></label>`
        : `<label class="pick"><span>${esc(says)}</span><span><input name="${key}" data-f="s-${key}" size="4" maxlength="8" autocomplete="off">${type === "figure" ? " " + esc(list) : ""}</span></label>`).join("") + `</section>`;
  function marks() {
    const k = kind(), st = state();
    k.settings.forEach(([key, , type, list]) => {
      const v = k.value(st, key);
      if (type === "text" || type === "figure") { const e = document.querySelector(`[name="${key}"]`); if (e && document.activeElement !== e) e.value = v; return; }
      const at = list.findIndex(x => x[0] === v);
      if (type === "pick") { const e = document.querySelector(`[name="${key}"]`); if (e) e.value = String(at); } else { const e = document.querySelector(`[name="${key}"][value="${at}"]`); if (e) e.checked = true; }
    });
  }

  function takeIn(text) {
    let got; const before = copy(doc);
    change(st => { got = kind().paste(st, text); }, { quiet: true });
    if (!got.ok) doc = before;
    told = got.said; sel = null; notice = got.ok ? "" : got.said.join(" "); read(); chrome(); settle(); say(got.said.join(" "));
    if (got.ok) toPlate();
  }
  /* a new plate is laid down, like the next sheet of a report */
  const slideIn = () => { if (!still.matches) plate.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" }); };
  const slide = () => (still.matches ? "auto" : "smooth");
  const toPlate = () => plate.scrollIntoView({ behavior: slide(), block: "nearest" });

  /* ------------------------------------------------------------ what the reader does */
  /* an outline is for the keyboard; a pointer already knows where it is */
  document.addEventListener("keydown", () => root.classList.add("keys"), true);
  document.addEventListener("pointerdown", () => root.classList.remove("keys"), true);
  document.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.tab) { if (b.dataset.tab !== doc.tab) { doc.tab = b.dataset.tab; sel = null; notice = ""; geoNow = null; spots.forEach(e => e.remove()); spots.clear(); keep(); settle(); slideIn(); } return; }
    if (b.dataset.row) { sel = b.closest("tr").dataset.id; const f = b.getAttribute("aria-label"); act(b.dataset.row); if (b.dataset.row !== "out") { const again = document.querySelector(`tr[data-id="${sel}"] [data-row="${b.dataset.row}"]`); if (again && !again.disabled) again.focus({ preventScroll: true }); } sel = null; redraw(); return void f; }
    const d = b.dataset.do; if (!d) return;
    if (d === "paste") { const e = $("sheet"); e.scrollIntoView({ behavior: slide(), block: "center" }); return e.focus({ preventScroll: true }); }
    if (d === "read") return $("sheet").value.trim() ? takeIn($("sheet").value) : $("sheet").focus();
    if (d === "empty" || d.startsWith("sample-")) { const make = d === "empty" ? kind().empty : kind().samples[+d.slice(7)][1]; change(() => { doc.ex[doc.tab] = make(); }, { navigation: true }); sel = null; told = []; read(); chrome(); redraw(); return; }
    act(d);
  });
  $("undo").addEventListener("click", () => back(past, next));
  $("redo").addEventListener("click", () => back(next, past));
  $("theme").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("exhibit-studio:theme", root.dataset.theme); } catch (e) { /* not kept */ }
    chrome(); redraw();
  });
  /* the inks follow the theme however it came to be changed */
  new MutationObserver(() => { if (shown) { chrome(); redraw(); } }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  $("forget").addEventListener("click", () => { try { localStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ } doc = { tab: doc.tab, ex: {} }; past = []; next = []; sel = null; told = []; notice = "Your figures are gone from this browser. This is the sample again."; geoNow = null; if ($("sheet")) $("sheet").value = ""; read(); const n = notice; settle(); notice = n; tell(); scrollTo(0, 0); });
  document.addEventListener("keydown", ev => {
    if (!(ev.metaKey || ev.ctrlKey) || ev.altKey || /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName)) return;
    const k = ev.key.toLowerCase();
    if (k === "z") { ev.preventDefault(); ev.shiftKey ? back(next, past) : back(past, next); }
    if (k === "y") { ev.preventDefault(); back(next, past); }
  });
  document.addEventListener("paste", ev => {
    const text = ev.clipboardData && ev.clipboardData.getData("text/plain"), on = document.activeElement;
    if (!text || !kind().paste) return;
    if (on && on.id === "sheet") { setTimeout(() => takeIn($("sheet").value), 0); return; }
    if (on && /^(TEXTAREA|INPUT)$/.test(on.tagName) && !/\n.*\S/.test(text.trim())) return;   // one figure into one field
    ev.preventDefault(); if (on && on.blur) on.blur(); if ($("sheet")) $("sheet").value = text; takeIn(text);
  });
  /* the bench writes to the same figures */
  $("bench").addEventListener("change", ev => {
    const e = ev.target, k = kind();
    if (e.dataset.k) {
      const h = { field: e.dataset.k, id: e.closest("tr").dataset.id }; let bad = "";
      change(st => { bad = k.set(st, h, e.value); }); if (bad) { notice = bad; e.value = k.get(state(), h); tell(); } say(bad || k.verdict(state())); return;
    }
    const set = k.settings.find(s => s[0] === e.name); if (!set) return;
    let bad = ""; change(st => { bad = k.choose(st, e.name, set[2] === "text" || set[2] === "figure" ? e.value.trim() : set[3][+e.value][0]) || ""; });
    if (bad) { notice = bad; tell(); say(bad); } if (document.activeElement === e) e.value = set[2] === "text" || set[2] === "figure" ? k.value(state(), e.name) : e.value; marks();
  });
  $("bench").addEventListener("keydown", ev => {
    const e = ev.target; if (!e.dataset.k) return;
    const at = by => { const tr = e.closest("tr"), to = by > 0 ? tr.nextElementSibling : tr.previousElementSibling; if (to) to.querySelector(`[data-k="${e.dataset.k}"]`).focus(); };
    if (ev.key === "Enter" || ev.key === "ArrowDown") { ev.preventDefault(); e.dispatchEvent(new Event("change", { bubbles: true })); at(1); }
    if (ev.key === "ArrowUp") { ev.preventDefault(); e.dispatchEvent(new Event("change", { bubbles: true })); at(-1); }
  });
  $("bench").addEventListener("focusin", ev => { if (ev.target.dataset.k === "amount") ev.target.select(); });
  document.addEventListener("pointerdown", ev => { if (sel && !ev.target.closest(".over, .rail, .bench")) { sel = null; redraw(); } });
  let sized = 0; addEventListener("resize", () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => draw(geoNow, kind().lay(state()))); });

  window.Studio = { state, kind, inks, paper(i) { onPaper = i; const l = kind().lay(state()); draw(l.geo, l); }, get tab() { return doc.tab; }, set(tab, st) { doc.tab = tab; doc.ex[tab] = st; geoNow = null; sel = null; notice = ""; settle(); }, say, note(s) { notice = s; tell(); say(s); } };

  /* the type must be there before anything is measured */
  const faces = ["400 20px 'Source Serif 4'", "600 20px 'Source Serif 4'", "italic 400 20px 'Source Serif 4'"].map(f => document.fonts.load(f, "Aa1"));
  Promise.all(faces).catch(() => 0).then(() => { try { settle(); } catch (e) { doc = { tab: requested || "bridge", ex: {} }; geoNow = null; settle(); /* what was kept could not be read */ } root.classList.add("ready"); });
})();
