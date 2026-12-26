/* The quadrant: the store's own drawing.
   A quadrant is the divided arc an observatory used to measure how far something had moved. Here the sample
   profit bridge is laid round one. Each step is a band on its own track, engraved with one line for every 10,
   on the same scale as the ticks on the rim, and the telescope turns through the steps and stops at the answer.

   quadrant(plot, steps, options) draws into the .plot element and hands back { set, hold, show }.
   It keeps no figures of its own: site.js owns the numbers and the words. Nothing here moves by itself once the
   opening has played, and a reader who asks for less motion gets the same drawing without any. */

const SVG = 'http://www.w3.org/2000/svg';
const drawn = (name, cls, parent) => {
  const el = document.createElementNS(SVG, name);
  if (cls) el.setAttribute('class', cls);
  parent.appendChild(el);
  return el;
};

/* A telescope that points straight up from the origin: a tube, two rods across the scale, a lens beyond the rim and a
   vernier on it. Whoever asks for one turns the group it is drawn in. */
function telescope(scope, { R, rim, per, w, from, to, top, ring, hub }) {
  const f = (n) => n.toFixed(2), rad = Math.PI / 180, make = drawn;
  scope.textContent = '';
  const at = (cls, path) => make('path', cls, scope).setAttribute('d', path);
  const box = (y1, y2, w1, w2) => `M${f(-w1)} ${f(-y1)}L${f(-w2)} ${f(-y2)}L${f(w2)} ${f(-y2)}L${f(w1)} ${f(-y1)}Z`;
  const hatch = (y1, y2, w1, w2) => {
    /* lines along the tube, closer toward its shaded side */
    let s = '';
    for (const u of [-0.55, -0.1, 0.22, 0.45, 0.62, 0.76, 0.88]) s += `M${f(w1 * u)} ${f(-y1)}L${f(w2 * u)} ${f(-y2)}`;
    return s;
  };
  at('q-rod', `M${f(-w * 0.62)} ${f(-to)}V${f(-(R + 8))}M${f(w * 0.62)} ${f(-to)}V${f(-(R + 8))}`);
  at('q-sight', `M0 ${f(-to)}V${f(-(R - rim * 0.36))}`);
  at('q-tube', box(from, to, w * 0.92, w * 1.12));
  at('q-shade', hatch(from, to, w * 0.92, w * 1.12));
  at('q-band-gold', box(to - 9, to, w * 1.5, w * 1.5) + box(from, from + 7, w * 1.35, w * 1.35) + (ring ? box(ring - 6, ring + 3, w * 1.4, w * 1.4) : ''));
  at('q-tube', box(R + 7, top, w * 1.1, w * 1.32));
  at('q-shade', hatch(R + 7, top, w * 1.1, w * 1.32));
  at('q-band-gold', box(top - 5, top, w * 1.72, w * 1.72));
  at('q-lens', `M${f(-w * 1.4)} ${f(-top)}Q0 ${f(-top - w * 0.9)} ${f(w * 1.4)} ${f(-top)}`);
  /* the vernier: a short second scale that rides on the rim */
  const span = per, plate = R - rim * 0.36, foot = R - rim - 1;
  const local = (r, a) => `${f(r * Math.sin(a * rad))} ${f(-r * Math.cos(a * rad))}`;
  at('q-plate', `M${local(plate, -span)}A${f(plate)} ${f(plate)} 0 0 1 ${local(plate, span)}L${local(foot, span * 0.55)}A${f(foot)} ${f(foot)} 0 0 0 ${local(foot, -span * 0.55)}Z`);
  let v = '';
  for (let k = -4; k <= 4; k++) v += `M${local(plate, span * k / 5)}L${local(plate - rim * (k % 2 ? 0.16 : 0.27), span * k / 5)}`;
  at('q-vernier', v + `M0 ${f(-plate)}V${f(-foot)}`);
  if (hub) {
    at('q-tube', box(-40, -20, w * 0.8, w * 0.8));
    at('q-weight', box(-50, -32, w * 1.7, w * 1.7));
    at('q-shade', hatch(-50, -32, w * 1.7, w * 1.7));
    make('circle', 'q-hub', scope).setAttribute('r', 21);
    make('circle', 'q-hub-in', scope).setAttribute('r', 14);
    let bolts = '';
    for (let k = 0; k < 60; k++) { const a = k * 6, r = k % 5 ? 18.5 : 17; bolts += `M${local(r, a)}L${local(21, a)}`; }
    at('q-vernier', bolts);
    make('circle', 'q-pin', scope).setAttribute('r', 3.4);
  }
}

function quadrant(plot, steps, { max, calm, onDrag, onDrop }) {
  const make = drawn;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f = (n) => n.toFixed(2);
  const rad = Math.PI / 180;

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'quadrant');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  plot.prepend(svg);
  plot.classList.add('is-drawn');

  const frame = make('g', 'q-frame', svg);
  const strut = make('path', 'q-strut', frame);
  const rails = make('path', 'q-rail', frame);
  const limb = make('g', 'q-limb', svg);
  const edge = make('path', 'q-edge', limb);
  const ticks = make('path', 'q-ticks', limb);
  const marks = make('path', 'q-marks', limb);
  const cross = make('path', 'q-cross', limb);
  const numerals = make('g', 'q-num', limb);
  const joins = make('path', 'q-join', svg);
  const bands = steps.map((s) => {
    const g = make('g', `q-band ${s.total ? 'is-total' : ''}`, svg);
    return { g, tone: make('path', 'q-tone', g), lines: make('path', 'q-lines', g), end: make('path', 'q-end', g), was: '' };
  });
  const stand = make('path', 'q-stand', svg);
  const scope = make('g', 'q-scope', svg);
  const rings = steps.map((s) => {
    if (s.total) return null;
    const g = make('g', 'q-ring', svg);
    const area = make('circle', 'q-area', g);
    const ring = make('circle', 'q-hoop', g);
    const arrows = make('path', 'q-arrows', g);
    return { g, area, ring, arrows };
  });

  /* Where everything stands. A wide window shows the whole instrument on its pivot, beside the words. A narrow one
     looks at the upper part of a larger instrument, whose pivot is below the ground line. */
  let G = null;

  function measure() {
    const W = plot.clientWidth, H = plot.clientHeight;
    const wide = getComputedStyle(plot).getPropertyValue('--fan').trim() === '1';
    let px, py, R, a0, a1, rim, inner;
    if (wide) {
      a0 = -88; a1 = 37;
      px = W * 0.745; py = H - 60;
      R = Math.min(py - 38, (W + 10 - px) / Math.sin(a1 * rad), px - 330);
      rim = R * 0.07; inner = R * 0.5;
    } else {
      a1 = clamp(34 + W / 60, 38, 44); a0 = -a1;
      px = W / 2; R = (W / 2 - 1) / Math.sin(a1 * rad); py = R + 26;
      rim = clamp(R * 0.075, 17, 30);
      inner = Math.max(R * 0.42, R - rim - 5 - 4 * 34);
    }
    const n = wide ? steps.length : steps.length - 2;
    const track = (R - rim - 5 - inner) / n;
    G = { W, H, wide, px, py, R, a0, a1, rim, inner, track, per: (a1 - a0) / max };
    /* On a narrow window the two totals stand under the shoulders of the rim and not on tracks of their own. */
    G.at = steps.map((s, i) => {
      const k = wide ? i : i - 1;
      return s.total && !wide ? null : [R - rim - 5 - track * k - track + 2.5, R - rim - 5 - track * k - 2.5];
    });
    G.line = [10, 20, 50, 100].find((u) => u * G.per * rad * inner >= 2.5) || 100;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
  }

  const angle = (v) => G.a0 + v * G.per;
  const point = (r, a) => [G.px + r * Math.sin(a * rad), G.py - r * Math.cos(a * rad)];
  const P = (r, a) => { const [x, y] = point(r, a); return `${f(x)} ${f(y)}`; };
  const arc = (r, a, b) => `M${P(r, a)}A${f(r)} ${f(r)} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${P(r, b)}`;
  const sector = (r1, r2, a, b) => `M${P(r2, a)}A${f(r2)} ${f(r2)} 0 0 1 ${P(r2, b)}L${P(r1, b)}A${f(r1)} ${f(r1)} 0 0 0 ${P(r1, a)}Z`;

  /* One engraved line, thin or heavy, as a sliver with its own width. */
  function sliver(r1, a, r2, b, w) {
    const [x1, y1] = point(r1, a), [x2, y2] = point(r2, b);
    const d = Math.hypot(x2 - x1, y2 - y1) || 1, nx = ((y1 - y2) / d) * w / 2, ny = ((x2 - x1) / d) * w / 2;
    return `M${(x1 + nx).toFixed(2)} ${(y1 + ny).toFixed(2)}L${(x2 + nx).toFixed(2)} ${(y2 + ny).toFixed(2)}L${(x2 - nx).toFixed(2)} ${(y2 - ny).toFixed(2)}L${(x1 - nx).toFixed(2)} ${(y1 - ny).toFixed(2)}Z`;
  }

  /* The parts that only change with the size of the window. */
  function engrave() {
    const { R, rim, a0, a1, inner, track, per, wide } = G;
    const low = R - rim;

    let d = '';
    for (let k = 0; k <= Math.round((low - 5 - inner) / track); k++) d += arc(low - 5 - track * k, a0, a1);
    rails.setAttribute('d', d);

    d = '';
    if (wide) {
      const hub = 34, mid = inner * 0.6;
      for (let v = 0; v <= max; v += 500) {
        const a = angle(v), off = (r) => 2.2 / r / rad;
        d += `M${P(hub, a - off(hub))}L${P(inner, a - off(inner))}M${P(hub, a + off(hub))}L${P(inner, a + off(inner))}`;
      }
      d += arc(mid, a0, a1) + arc(mid - 4, a0, a1) + arc(inner - 4, a0, a1);
      /* bracing between the struts, as the old frames had it */
      for (let v = 0; v < max; v += 250) {
        const up = (v / 250) % 2 === 0;
        d += `M${P(up ? mid : inner - 4, angle(v))}L${P(up ? inner - 4 : mid, angle(v + 250))}`;
      }
      for (let v = 0; v < max; v += 500) d += arc(hub + (mid - hub) * 0.55, angle(v), angle(v + 500));
    }
    strut.setAttribute('d', d);

    edge.setAttribute('d', arc(R, a0, a1) + arc(low, a0, a1) + arc(R - rim * 0.36, a0, a1) + `M${P(low, a0)}L${P(R, a0)}M${P(low, a1)}L${P(R, a1)}`);

    /* the divided rim: a tick for every 10 where there is room, longer at 50 and 100 */
    const fine = [10, 20, 50].find((u) => u * per * rad * R >= 2.4) || 100;
    let thin = '', strong = '';
    for (let v = 0; v <= max; v += fine) {
      const a = angle(v), long = v % 100 === 0 ? 0.36 : v % 50 === 0 ? 0.25 : 0.15;
      if (v % 100 === 0) strong += `M${P(R, a)}L${P(R - rim * long, a)}`;
      else thin += `M${P(R, a)}L${P(R - rim * long, a)}`;
    }
    for (let v = 0; v <= max; v += 500) strong += `M${P(R, angle(v))}L${P(R + 7, angle(v))}`;
    ticks.setAttribute('d', thin);
    marks.setAttribute('d', strong);

    /* transversals: the slanted lines that let an eye divide the gap between two ticks */
    const lean = wide ? 50 : 100;
    d = '';
    for (let v = 0; v < max; v += lean) {
      const up = (v / lean) % 2 === 0, a = up ? low + 2 : R - rim * 0.4, b = up ? R - rim * 0.4 : low + 2;
      d += `${v ? 'L' : 'M'}${P(a, angle(v))}L${P(b, angle(v + lean))}`;
    }
    cross.setAttribute('d', d);

    numerals.textContent = '';
    for (let v = wide ? 0 : 500; v <= (wide ? max : max - 500); v += 500) {
      const [x, y] = point(R + (wide ? 18 : 13), angle(v)), t = make('text', '', numerals);
      t.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f(angle(v))})`);
      t.setAttribute('text-anchor', 'middle');
      t.textContent = v.toLocaleString('en-US');
    }

    /* the telescope, drawn once pointing straight up and only turned after that */
    telescope(scope, { R, rim, per: (wide ? 90 : 120) * per, w: clamp(R * 0.0165, 4.5, 9), from: wide ? 40 : R * 0.08, to: inner - (wide ? 16 : 6), top: R + (wide ? 34 : 20), ring: wide ? inner * 0.6 : 0, hub: wide });

    /* the ground, and the pier the pivot stands on */
    const { px, py, W, H } = G;
    d = `M0 ${f(H - 0.5)}H${f(W)}`;
    if (wide) {
      d += `M${f(px - 9)} ${f(py + 20)}L${f(px - 16)} ${f(H)}M${f(px + 9)} ${f(py + 20)}L${f(px + 16)} ${f(H)}`;
      for (let y = py + 23, k = 0; y < H - 1; y += 2.6, k++) { const u = (y - py - 20) / (H - py - 20), x = 9 + 7 * u; d += `M${f(px - x * (0.1 + 0.08 * (k % 3)))} ${f(y)}H${f(px + x)}`; }
    }
    stand.setAttribute('d', d);

    const hoop = wide ? clamp(track * 0.36, 9, 13) : clamp(track * 0.42, 9, 12);
    rings.forEach((r) => {
      if (!r) return;
      r.area.setAttribute('r', 22);
      r.ring.setAttribute('r', hoop);
      const k = hoop * 0.62, h = hoop * 0.3;
      r.arrows.setAttribute('d', `M${f(-k)} 0H${f(k)}M${f(-k + h)} ${f(-h)}L${f(-k)} 0L${f(-k + h)} ${f(h)}M${f(k - h)} ${f(-h)}L${f(k)} 0L${f(k - h)} ${f(h)}`);
    });
  }

  /* What the figures change. now[i] is a step as it is drawn, which trails the figure by a few hundredths of a
     second; the telescope is heavier and trails a little more. */
  const now = steps.map((s) => s.value), speed = steps.map(() => 0);
  let aim = steps.at(-1).value, turn = 0, pull = 0, pullSpeed = 0, opening = null, raf = 0, last = 0;

  const ends = () => {
    let level = now[0];
    return steps.map((s, i) => {
      if (i === 0) return [0, level];
      if (i === steps.length - 1) return [0, level];
      const from = level;
      level += now[i];
      return [from, level];
    });
  };

  function draw() {
    const all = ends(), { per, wide } = G;
    let j = '';
    all.forEach(([from, to], i) => {
      const s = steps[i], b = bands[i], at = G.at[i];
      let stop = to, on = 1;
      if (opening) { [stop, on] = opening.band(i, from, to); }
      if (!at) { place(i, from, to, on); b.g.style.display = 'none'; return; }
      b.g.style.display = on > 0 ? '' : 'none';
      b.g.style.opacity = on < 1 ? on : '';
      const [r1, r2] = at, lo = Math.min(from, stop), hi = Math.max(from, stop), down = to < from;
      const a = angle(lo), z = angle(hi), run = Math.abs(to - from) || 1;
      if (i && i < steps.length - 1 || (wide && i)) {
        const before = G.at[i - 1], x = i === steps.length - 1 ? z : angle(from);
        if (before && on > 0) j += `M${P(before[0], x)}L${P(r2, x)}`;
      }
      place(i, from, to, on);
      const key = `${from.toFixed(2)} ${stop.toFixed(2)} ${to.toFixed(2)} ${on}`;
      if (key === b.was) return;
      b.was = key;
      if (!s.total) b.g.classList.toggle('is-down', down);
      b.tone.setAttribute('d', sector(r1, r2, a, z));
      let d = '';
      for (let v = Math.ceil(lo / G.line - 1e-6) * G.line; v <= hi + 1e-6; v += G.line) {
        const u = Math.abs(v - from) / run, x = angle(v);
        if (i === 0 && x > G.gap[0] && x < G.gap[1]) continue;
        if (s.total) d += sliver(r1, x, r2, x, v % 100 ? 0.75 : 1.9);
        else if (down) {
          const lean = Math.min(z, x + 5 * G.line * per * (G.line > 10 ? 0.5 : 1));
          d += sliver(r1, x, r1 + (r2 - r1) * (lean - x) / (5 * G.line * per * (G.line > 10 ? 0.5 : 1)), lean, 0.75 + 0.95 * u);
        } else d += sliver(r1, x, r2, x, 0.6 + 1.9 * u * u);
      }
      b.lines.setAttribute('d', d);
      b.end.setAttribute('d', `M${P(r1, angle(from))}L${P(r2, angle(from))}M${P(r1 - 1, angle(stop))}L${P(r2 + 1, angle(stop))}`);
      if (rings[i]) {
        const [x, y] = point((r1 + r2) / 2, angle(stop));
        rings[i].g.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f(angle(stop))})`);
        rings[i].g.style.opacity = on;
      }
    });
    joins.setAttribute('d', j);
    const v = opening ? opening.needle : aim, near = 30 / G.R / rad;
    [...numerals.children].forEach((n, k) => { n.style.opacity = clamp((Math.abs(angle((k + (wide ? 0 : 1)) * 500) - angle(v) - pull) - near * 0.75) / (near * 0.4), 0, 1).toFixed(2); });
    scope.setAttribute('transform', `translate(${f(G.px)} ${f(G.py)}) rotate(${(angle(v) + pull).toFixed(3)})`);
  }

  /* The words ride on the tracks: beside the band where the window is wide, before it where it is narrow. */
  function place(i, from, to, on) {
    const s = steps[i], at = G.at[i];
    s.name.style.opacity = s.figure.style.opacity = on;
    if (!at) { s.name.style.transform = s.figure.style.transform = ''; return; }
    const r = (at[0] + at[1]) / 2, turnFor = (px) => px / r / rad;
    const nw = s.w[0], vw = s.w[1], gap = G.wide ? 8 : 5;
    const set = (el, w, a) => { const [x, y] = point(r, a); el.style.transform = `translate(${f(x)}px, ${f(y)}px) translate(-50%, -50%) rotate(${a.toFixed(2)}deg)`; };
    if (G.wide) {
      const lead = s.total ? 11 : 9 + (rings[i].size - 2) * clamp((to - from) / 40, 0, 1);
      let a = i ? angle(Math.max(from, to)) + turnFor(lead) : G.gap[0] + turnFor(6);
      set(s.name, nw, a + turnFor(nw / 2)); a += turnFor(nw + gap);
      set(s.figure, vw, a + turnFor(vw / 2));
    } else {
      const lead = 7 + (rings[i].size - 2) * clamp((from - to) / 40, 0, 1);
      let a = angle(Math.min(from, to)) - turnFor(lead);
      set(s.figure, vw, a - turnFor(vw / 2)); a -= turnFor(vw + gap);
      set(s.name, nw, a - turnFor(nw / 2));
    }
  }
  let known = new Map();
  const widthOf = (el) => {
    const key = el.className + el.textContent;
    if (!known.has(key)) known.set(key, el.offsetWidth);
    return known.get(key);
  };
  const sizeWords = () => {
    steps.forEach((s, i) => { s.w = [widthOf(s.name), widthOf(s.figure)]; if (rings[i]) rings[i].size = +rings[i].ring.getAttribute('r'); });
    const at = G.at[0];
    if (at) { const end = angle(steps[0].value) - 14 / at[0] / rad; G.gap = [end - (s0() + 8 + 12) / ((at[0] + at[1]) / 2) / rad, end]; }
  };
  const s0 = () => steps[0].w[0] + steps[0].w[1];

  /* One critically damped spring, solved exactly for each step of time: it never overshoots, and it ends. */
  function ease(x, v, goal, w, dt) {
    const e = Math.exp(-w * dt), o = x - goal, b = v + w * o;
    return [goal + (o + b * dt) * e, (b - w * (o + b * dt)) * e];
  }
  function frameStep(t) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    let more = false;
    if (opening) more = opening.step(t);
    steps.forEach((s, i) => {
      if (s.total) return;
      if (calm()) { now[i] = s.goal; speed[i] = 0; return; }
      [now[i], speed[i]] = ease(now[i], speed[i], s.goal, held === i ? 70 : 17, dt);
      if (Math.abs(now[i] - s.goal) < 0.25 && Math.abs(speed[i]) < 6) { now[i] = s.goal; speed[i] = 0; } else more = true;
    });
    const sum = now.slice(0, -1).reduce((a, b) => a + b, 0);
    if (calm()) { aim = sum; turn = 0; pull = pullGoal; pullSpeed = 0; } else {
      [aim, turn] = ease(aim, turn, sum, 15, dt);
      if (Math.abs(aim - sum) < 0.25 && Math.abs(turn) < 6 && !more) { aim = sum; turn = 0; } else more = true;
      [pull, pullSpeed] = ease(pull, pullSpeed, pullGoal, pullHeld ? 30 : 11, dt);
      if (Math.abs(pull - pullGoal) < 0.01 && Math.abs(pullSpeed) < 0.1) { pull = pullGoal; pullSpeed = 0; } else more = true;
    }
    draw();
    last = more ? t : 0;
    if (more) raf = requestAnimationFrame(frameStep);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frameStep); };

  /* The opening: the telescope goes to last year's figure, then through each step, and every band is engraved
     behind it as it passes. It plays once, and any touch of the drawing ends it. */
  function open(again) {
    if (calm() || opening) return;
    const stops = ends(), times = [640, 420, 380, 400, 320], total = steps.length - 1, back = again ? 520 : 0;
    const smooth = (u) => u * u * (3 - 2 * u);
    let t0 = 0, at = 0, u = 0, closing = 0, gone = again ? 0 : 1;
    opening = {
      needle: again ? stops[total][1] : 0,
      step(t) {
        t0 = t0 || t;
        let ms = t - t0 - back;
        if (ms < 0) { gone = smooth(1 + ms / back); this.needle = stops[total][1] * (1 - gone); return true; }
        gone = 1;
        for (at = 0; at < total && ms > times[at]; at++) ms -= times[at];
        u = at < total ? smooth(clamp(ms / times[at], 0, 1)) : 1;
        closing = at < total ? 0 : smooth(clamp(ms / 400, 0, 1));
        this.needle = at < total ? stops[at][0] + (stops[at][1] - stops[at][0]) * u : stops[total][1];
        if (closing === 1) { opening = null; return false; }
        return true;
      },
      band(i, from, to) {
        if (gone < 1) return [to, 1 - gone];
        if (i === total) return [to * closing, closing > 0 ? Math.min(1, closing * 2) : 0];
        if (i < at) return [to, 1];
        if (i > at) return [from, 0];
        return [from + (to - from) * u, Math.min(1, u * 2.5)];
      },
    };
    draw();
    ask();
  }
  function endOpening() { if (opening) { aim = opening.needle; turn = 0; opening = null; draw(); ask(); } }

  /* The hand. A step is taken by its ring or by its figure, whichever is nearest to the finger, and follows the
     finger round the pivot. Let go at speed and it runs on a little before it stops on a whole 10. */
  let held = -1, pullHeld = false, pullGoal = 0;
  const pointerAngle = (e) => {
    const r = svg.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - G.px, G.py - (e.clientY - r.top)) / rad;
  };
  function nearest(e, given) {
    let best = given, least = 1e9;
    rings.forEach((r, i) => {
      if (!r) return;
      for (const el of [r.ring, steps[i].figure]) {
        const q = el.getBoundingClientRect();
        const dx = Math.max(q.left - e.clientX, 0, e.clientX - q.right), dy = Math.max(q.top - e.clientY, 0, e.clientY - q.bottom);
        const d = Math.hypot(dx, dy) * 100 + Math.hypot(q.left + q.width / 2 - e.clientX, q.top + q.height / 2 - e.clientY);
        if (d < least) { least = d; best = i; }
      }
    });
    return best;
  }
  function grab(e, given) {
    if (e.button !== 0 || held >= 0) return;
    e.preventDefault();
    endOpening();
    const i = nearest(e, given), s = steps[i], el = e.currentTarget, a0 = pointerAngle(e), start = s.goal;
    let trail = [[e.timeStamp, start]];
    held = i;
    s.figure.focus({ preventScroll: true });
    try { el.setPointerCapture(e.pointerId); } catch {}
    mark(i, true);
    document.documentElement.classList.add('dragging');
    const move = (m) => {
      const want = clamp(start + (pointerAngle(m) - a0) / G.per, s.min, s.max);
      trail.push([m.timeStamp, want]);
      trail = trail.filter((q) => m.timeStamp - q[0] < 90);
      s.goal = want;
      onDrag(i, want);
      ask();
    };
    const drop = (m) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', drop);
      const [t1, v1] = trail[0], [t2, v2] = trail.at(-1);
      const v = t2 > t1 && m.timeStamp - t2 < 60 ? (v2 - v1) / (t2 - t1) * 1000 : 0;
      held = -1;
      mark(i, false);
      document.documentElement.classList.remove('dragging');
      onDrop(i, clamp(s.goal + (calm() ? 0 : v * 0.09), s.min, s.max));
      ask();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', drop);
  }
  function mark(i, on) {
    plot.classList.toggle('has-held', on);
    bands[i].g.classList.toggle('is-held', on);
    rings[i].g.classList.toggle('is-held', on);
  }
  rings.forEach((r, i) => {
    if (!r) return;
    r.area.addEventListener('pointerdown', (e) => grab(e, i));
    bands[i].tone.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') grab(e, i); });
    const { figure } = steps[i];
    figure.addEventListener('pointerdown', (e) => grab(e, i));
    figure.addEventListener('focus', () => rings[i].g.classList.add('is-focus'));
    figure.addEventListener('blur', () => rings[i].g.classList.remove('is-focus'));
    for (const el of [r.area, bands[i].tone, figure]) {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && held < 0) { bands[i].g.classList.add('is-near'); r.g.classList.add('is-near'); } });
      el.addEventListener('pointerleave', () => { bands[i].g.classList.remove('is-near'); r.g.classList.remove('is-near'); });
    }
  });
  /* The answer cannot be set by hand. The telescope gives a little when it is pulled, and goes back. */
  scope.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    e.preventDefault();
    endOpening();
    const a0 = pointerAngle(e);
    pullHeld = true;
    scope.setPointerCapture(e.pointerId);
    const move = (m) => { pullGoal = calm() ? 0 : 7 * Math.tanh((pointerAngle(m) - a0) / 16); ask(); };
    scope.addEventListener('pointermove', move);
    scope.addEventListener('lostpointercapture', () => { scope.removeEventListener('pointermove', move); pullHeld = false; pullGoal = 0; ask(); }, { once: true });
  });

  function fit() {
    if (!plot.clientWidth) return;
    measure();
    engrave();
    known = new Map();
    for (const b of bands) b.was = '';
    sizeWords();
    draw();
  }
  fit();
  new ResizeObserver(() => { if (!G || G.W !== plot.clientWidth || G.H !== plot.clientHeight) fit(); }).observe(plot);
  if (document.fonts) document.fonts.ready.then(fit);

  return {
    /* a figure has changed: go there */
    set(i, value) { steps[i].goal = value; steps[i].w[1] = steps[i].figure.offsetWidth; endOpening(); ask(); },
    words() { sizeWords(); },
    open,
    endOpening,
  };
}

/* The horizon: the same rim, larger than the window, at the end of the page. The telescope stands still and the rim
   turns under it. turn(value) says which figure stands under the telescope. */
function horizon(box, { max }) {
  const svg = drawn('svg', 'quadrant', box), wheel = drawn('g', '', svg);
  const [edge, ticks, marks, cross] = ['q-edge', 'q-ticks', 'q-marks', 'q-cross'].map((c) => drawn('path', c, wheel));
  const numerals = drawn('g', 'q-num', wheel), scope = drawn('g', 'q-scope', svg);
  const rad = Math.PI / 180, f = (n) => n.toFixed(2);
  let R = 0, x = 0, y = 0, at = 0, per = 0;
  const P = (r, a) => `${f(r * Math.sin(a * rad))} ${f(-r * Math.cos(a * rad))}`;
  const turn = (value) => {
    at = value;
    wheel.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${(-value * per).toFixed(4)})`);
    [...numerals.children].forEach((n, k) => { n.style.opacity = Math.max(0, Math.min(1, Math.abs(k * 100 - value) * per * rad * R / 14 - 2)).toFixed(2); });
  };
  function fit() {
    const W = box.clientWidth, H = box.clientHeight;
    if (!W) return;
    const rim = Math.max(20, Math.min(40, W * 0.027)), small = W < 600;
    R = Math.max(420, W * 0.92); x = W / 2; y = R + 44;
    per = (small ? 5.2 : 6.4) / R / rad / 10;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const arc = (r) => `M${P(r, 0)}A${f(r)} ${f(r)} 0 0 1 ${P(r, max * per)}`;
    edge.setAttribute('d', arc(R) + arc(R - rim) + arc(R - rim * 0.36) + `M${P(R - rim, 0)}L${P(R, 0)}M${P(R - rim, max * per)}L${P(R, max * per)}`);
    let thin = '', strong = '', d = '';
    for (let v = 0; v <= max; v += 10) {
      const line = `M${P(R, v * per)}L${P(R - rim * (v % 100 ? (v % 50 ? 0.15 : 0.25) : 0.36), v * per)}`;
      if (v % 100) thin += line; else strong += line + (v % 500 ? '' : `M${P(R, v * per)}L${P(R + 7, v * per)}`);
    }
    for (let v = 0; v < max; v += 50) d += `${v ? 'L' : 'M'}${P(v % 100 ? R - rim * 0.4 : R - rim + 2, v * per)}L${P(v % 100 ? R - rim + 2 : R - rim * 0.4, (v + 50) * per)}`;
    ticks.setAttribute('d', thin); marks.setAttribute('d', strong); cross.setAttribute('d', d);
    numerals.textContent = '';
    for (let v = 0; v <= max; v += 100) {
      const n = drawn('text', '', numerals);
      n.setAttribute('transform', `translate(${P(R + 16, v * per).replace(' ', ',')}) rotate(${f(v * per)})`);
      n.setAttribute('text-anchor', 'middle');
      n.textContent = v.toLocaleString('en-US');
    }
    scope.textContent = '';
    telescope(scope, { R, rim, per: 90 * per, w: small ? 6 : 9, from: R - H, to: R - rim - 26, top: R + 32, ring: 0, hub: false });
    scope.setAttribute('transform', `translate(${f(x)} ${f(y)})`);
    turn(at);
  }
  fit();
  new ResizeObserver(fit).observe(box);
  return turn;
}
