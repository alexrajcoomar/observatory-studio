// Observatory Studio storefront. No dependencies, no tracking, no network calls.
// The page reads fine without this file: it adds the theme switch and the things you can drag.

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

root.classList.add('js');

/* Theme: dark unless the visitor chooses light. The choice is remembered. */

const themeButton = $('.theme');

function colourBrowser() {
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

function switchTheme() {
  root.dataset.look = root.dataset.look === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('observatory-theme', root.dataset.look); } catch {}
  colourBrowser();
}

// The new theme is drawn in along a seam, from the button side of the page.
themeButton.addEventListener('click', () => {
  if (document.startViewTransition && !calm.matches) document.startViewTransition(switchTheme);
  else switchTheme();
});
themeButton.hidden = false;
colourBrowser();

/* A value that follows its goal the way a weight settles: no overshoot, and no frames once it has arrived. */

function follow(value, draw, { weight = 20, rest = 0.02 } = {}) {
  let goal = value, speed = 0, raf = 0, last = 0, pace = weight;
  function step(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    const e = Math.exp(-pace * dt), off = value - goal, b = speed + pace * off;
    value = goal + (off + b * dt) * e;
    speed = (b - pace * (off + b * dt)) * e;
    if (Math.abs(value - goal) < rest && Math.abs(speed) < rest * 20) { value = goal; speed = 0; last = 0; raf = 0; }
    else { last = t; raf = requestAnimationFrame(step); }
    draw(value);
  }
  return (next, at = false, heavier = 0) => {
    goal = next;
    pace = heavier || weight;
    if (at || calm.matches) { cancelAnimationFrame(raf); raf = last = speed = 0; value = goal; draw(value); }
    else if (!raf && value !== goal) raf = requestAnimationFrame(step);
  };
}

/* A slider made of an ordinary element: arrow keys, Page Up and Page Down, Home and End, and a drag sideways. */

function slider(el, { label, vertical = false, step, page, describe, onChange, read }) {
  const min = Number(el.dataset.min);
  const max = Number(el.dataset.max);
  let value = read ? read() : Number(el.dataset.value);

  function set(next, by = 'hand') {
    value = clamp(Math.round(next / step) * step, min, max);
    el.setAttribute('aria-valuenow', value);
    el.setAttribute('aria-valuetext', describe(value));
    onChange(value, by, clamp(next, min, max));
  }

  const keys = {
    ArrowUp: () => value + step, ArrowRight: () => value + step,
    ArrowDown: () => value - step, ArrowLeft: () => value - step,
    PageUp: () => value + page, PageDown: () => value - page,
    Home: () => min, End: () => max,
  };
  el.addEventListener('keydown', (event) => {
    if (!keys[event.key] || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (read) value = read();
    set(keys[event.key](), 'key');
  });

  function pull(grip, unitsPerPixel, only) {
    grip.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || (only && !only(event))) return;
      if (read) value = read();
      const origin = event.clientX, start = value;
      const move = (e) => set(start + (e.clientX - origin) * unitsPerPixel(), 'drag');
      grip.setPointerCapture(event.pointerId);
      grip.addEventListener('pointermove', move);
      grip.addEventListener('lostpointercapture', () => {
        grip.removeEventListener('pointermove', move);
        root.classList.remove('dragging-x');
        set(value, 'drop');
      }, { once: true });
      root.classList.add('dragging-x');
      event.stopPropagation();
    });
  }

  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
  el.setAttribute('aria-valuemin', min);
  el.setAttribute('aria-valuemax', max);
  el.setAttribute('aria-valuenow', value);
  el.setAttribute('aria-valuetext', describe(value));
  return { set, pull };
}

/* The bridge, drawn on the quadrant */

const plot = $('.plot');
const columns = [...plot.children];
const base = Number(columns[0].style.getPropertyValue('--to'));
const reset = $('.reset');

const steps = columns.map((col) => {
  const figure = col.querySelector('.value');
  const total = col.classList.contains('total');
  const value = total ? Number(col.style.getPropertyValue('--to')) : Number(figure.dataset.value);
  return { total, figure, name: col.querySelector('.name'), label: col.querySelector('.name').textContent, value, start: value, goal: value, min: Number(figure.dataset.min), max: Number(figure.dataset.max) };
});
const closing = steps.at(-1);
const drivers = steps.slice(1, -1);

// Accounting style: additions carry a plus, deductions sit in parentheses.
const money = (n) => {
  const digits = Math.abs(n).toLocaleString('en-US');
  return n < 0 ? `(${digits})` : n > 0 ? `+${digits}` : '0';
};

// The title states what the chart shows, and names the driver that did most of the work.
function headline(end) {
  const change = end - base;
  const percent = Math.round((Math.abs(change) / base) * 100);
  const ranked = [...drivers].sort((a, b) => b.value - a.value);
  if (percent === 0) return 'Operating profit is flat. The drivers cancel out.';
  return change > 0
    ? `Operating profit rises ${percent}%, led by ${ranked[0].label.toLowerCase()}.`
    : `Operating profit falls ${percent}%, hit by ${ranked.at(-1).label.toLowerCase()}.`;
}

function tell() {
  for (const d of drivers) d.figure.textContent = money(d.value);
  const end = base + drivers.reduce((sum, d) => sum + d.value, 0);
  closing.figure.textContent = end.toLocaleString('en-US');
  const title = $('.exhibit-title');
  const text = headline(end);
  if (title.textContent !== text) title.textContent = text;
  reset.hidden = drivers.every((d) => d.value === d.start);
  total = end;
  drawing.words();
}
let total = closing.value;

const drawing = quadrant(plot, steps, {
  max: Number(plot.style.getPropertyValue('--max')),
  calm: () => calm.matches,
  onDrag: (i, value) => steps[i].slide.set(value, 'drag'),
  onDrop: (i, value) => steps[i].slide.set(value, 'drop'),
});

steps.forEach((driver, i) => {
  if (driver.total) return;
  driver.slide = slider(driver.figure, {
    label: driver.label,
    vertical: true,
    step: 10,
    page: 100,
    describe: (n) => (n === 0 ? 'no change' : `${n > 0 ? 'adds' : 'takes away'} ${Math.abs(n)} thousand dollars`),
    onChange: (n, by) => {
      if (n !== driver.value) { driver.value = n; tell(); }
      if (by !== 'drag') drawing.set(i, n);
    },
  });
});

reset.addEventListener('click', () => {
  for (const driver of drivers) driver.slide.set(driver.start, 'key');
  drivers[0].figure.focus({ preventScroll: true });
});
$('.hint').hidden = false;

// The opening plays once, when the instrument is first on the screen.
if (!calm.matches) {
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    watch.disconnect();
    if (scrollY < innerHeight) drawing.open();
  }, { threshold: 0.35 }).observe(plot);
  // The gold word in the headline shows it once more.
  const moved = $('h1 em');
  moved.classList.add('again');
  moved.addEventListener('click', () => { if (!calm.matches && reset.hidden) drawing.open(true); });
}

/* The rim at the end of the page. It turns with the scroll, and stands at the total when the end of the page is reached. */

const end = $('.horizon');
const turnTo = horizon(end, { max: 4000 });
const rim = follow(total, turnTo, { weight: 12, rest: 0.05 });
turnTo(total);
let turning = 0;
function turnRim() {
  turning = 0;
  const { top, bottom } = end.getBoundingClientRect();
  if (top > innerHeight + 200 || bottom < 0) return;
  const left = document.documentElement.scrollHeight - innerHeight - scrollY;
  const way = clamp(left / Math.max(1, end.offsetHeight + $('.foot').offsetHeight), 0, 1);
  rim(calm.matches ? total : total - 520 * way);
}
const askRim = () => { if (!turning) turning = requestAnimationFrame(turnRim); };
addEventListener('scroll', askRim, { passive: true });
addEventListener('resize', askRim, { passive: true });
turnRim();

/* The charts the scripts save, and the row of files, draw from left to right when they are first reached. */

// A covered chart does not count as being on the screen, so it is the frame around it that is watched.
if (!calm.matches) {
  const show = (frame) => frame.querySelectorAll('.is-waiting').forEach((el) => el.classList.remove('is-waiting'));
  const watch = new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) { show(s.target); watch.unobserve(s.target); }
  }, { rootMargin: '0px 0px -18% 0px' });
  for (const el of document.querySelectorAll('.draws')) {
    if (el.getBoundingClientRect().top < innerHeight) continue;
    el.classList.add('is-waiting');
    watch.observe(el.parentElement);
  }
  addEventListener('beforeprint', () => show(document));
}

/* The rail of components. It is an ordinary scroller, so a finger, a trackpad and the keyboard already work.
   A mouse can take hold of it and throw it: it leaves at the speed of the hand and loses speed evenly until it stands
   at a component. */

const rail = $('.rail');
const plates = [...rail.children];
const entries = [...document.querySelectorAll('.index a')];
const slide = $('.slide');
const grip = $('.slide-grip');
let flight = 0;

const startOf = (el) => {
  const x = el.getBoundingClientRect().left - rail.getBoundingClientRect().left + rail.scrollLeft - parseFloat(getComputedStyle(rail).scrollPaddingLeft || 0);
  return clamp(x, 0, rail.scrollWidth - rail.clientWidth);
};

function fly(to, speed = 0) {
  cancelAnimationFrame(flight);
  const from = rail.scrollLeft, way = to - from;
  if (calm.matches || Math.abs(way) < 1) { rail.classList.remove('is-thrown'); rail.scrollLeft = to; return; }
  const off = speed * way > 0 ? speed : 0;
  const time = off ? clamp(3 * way / off, 0.36, 1.1) : 0.42 + 0.3 * Math.min(1, Math.abs(way) / 1600);
  let t0 = 0;
  rail.classList.add('is-thrown');
  flight = requestAnimationFrame(function step(t) {
    t0 = t0 || t;
    const s = Math.min(1, (t - t0) / 1000 / time), h = s * s * (3 - 2 * s);
    rail.scrollLeft = from + way * h + off * time * s * (1 - s) * (1 - s);
    if (s < 1) flight = requestAnimationFrame(step);
    else rail.classList.remove('is-thrown');
  });
}
// Pulled past either end, the plates give a little, and go back when they are let go.
const stretch = follow(0, (x) => rail.style.setProperty('--over', x ? `${x.toFixed(1)}px` : '0px'), { weight: 18, rest: 0.2 });
const halt = () => { cancelAnimationFrame(flight); rail.classList.remove('is-thrown'); };

function settle(speed) {
  const reach = rail.scrollLeft + speed / 3;
  const stops = plates.map(startOf);
  let to = stops.reduce((a, b) => (Math.abs(b - reach) < Math.abs(a - reach) ? b : a));
  if (Math.abs(speed) > 350 && (to - rail.scrollLeft) * speed <= 0) to = (speed > 0 ? stops.find((x) => x > rail.scrollLeft + 2) : stops.findLast((x) => x < rail.scrollLeft - 2)) ?? to;
  fly(to, speed);
}

function take(el, ratio, only) {
  el.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !only(event)) return;
    halt();
    const from = rail.scrollLeft, origin = event.clientX;
    let trail = [[event.timeStamp, from]], moved = false;
    const move = (e) => {
      const dx = e.clientX - origin;
      if (!moved && Math.abs(dx) < 4) return;
      if (!moved) { moved = true; el.setPointerCapture(e.pointerId); rail.classList.add('is-thrown'); root.classList.add('dragging'); slide.classList.toggle('is-held', el === slide); }
      const want = from + dx * ratio(), end = rail.scrollWidth - rail.clientWidth;
      rail.scrollLeft = want;
      if (!calm.matches) stretch(-56 * Math.tanh((want - clamp(want, 0, end)) / 220), el === rail);
      trail.push([e.timeStamp, from + dx * ratio()]);
      trail = trail.filter((q) => e.timeStamp - q[0] < 90);
    };
    const drop = (e) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', drop);
      removeEventListener('pointercancel', drop);
      if (!moved) return;
      root.classList.remove('dragging');
      slide.classList.remove('is-held');
      stretch(0);
      const [t1, x1] = trail[0], [t2, x2] = trail.at(-1);
      settle(t2 > t1 && e.timeStamp - t2 < 60 ? clamp((x2 - x1) / (t2 - t1) * 1000, -5200, 5200) : 0);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
  });
}
take(rail, () => -1, (e) => e.pointerType === 'mouse');
rail.addEventListener('dragstart', (event) => event.preventDefault());
rail.addEventListener('wheel', halt, { passive: true });
rail.addEventListener('touchstart', halt, { passive: true });
rail.addEventListener('keydown', (event) => {
  if (event.target !== rail || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const stops = plates.map(startOf), x = rail.scrollLeft;
  fly({ ArrowRight: stops.find((s) => s > x + 2) ?? stops.at(-1), ArrowLeft: stops.findLast((s) => s < x - 2) ?? 0, Home: 0, End: stops.at(-1) }[event.key]);
});

// The grip under the rail: the same movement the other way round, for a hand that would rather pull a scale.
const reachOf = () => (slide.clientWidth - 34) / Math.max(1, rail.scrollWidth - rail.clientWidth);
take(slide, () => 1 / reachOf(), (e) => {
  const { left } = slide.getBoundingClientRect(), x = clamp(e.clientX - left - 17, 0, slide.clientWidth - 34);
  if (!grip.contains(e.target)) fly(x / reachOf());
  return grip.contains(e.target);
});
slide.hidden = false;

for (const entry of entries) {
  const to = document.getElementById(entry.hash.slice(1));
  if (!rail.contains(to)) continue;
  entry.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    fly(startOf(to));
    const top = rail.getBoundingClientRect();
    if (top.top + 220 > innerHeight) rail.scrollIntoView({ block: 'nearest' });
    history.replaceState(null, '', entry.hash);
  });
}

function mark() {
  const x = rail.scrollLeft + (innerWidth < 720 ? rail.clientWidth * 0.4 : 40);
  const stops = plates.map(startOf);
  let at = 0;
  stops.forEach((s, i) => { if (s <= x) at = i; });
  if (rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 2) at = plates.length - 1;
  entries.forEach((e, i) => { if (i === at) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
  grip.style.transform = `translateX(${(rail.scrollLeft * reachOf()).toFixed(1)}px)`;
}
let marking = 0;
const remark = () => { if (!marking) marking = requestAnimationFrame(() => { marking = 0; mark(); }); };
rail.addEventListener('scroll', remark, { passive: true });
new ResizeObserver(remark).observe(rail);
mark();

/* The seam between Obsidian and Parchment. The stylesheet places it, and a drag takes over from there. */

const band = $('.band');
const seam = $('.seam');
const moveSeam = follow(0, (n) => band.style.setProperty('--at', `${n.toFixed(2)}%`), { weight: 26 });
let touched = false;

const theme = slider(seam, {
  label: 'Where Obsidian ends and Parchment begins',
  step: 1,
  page: 10,
  read: () => Math.round(((seam.offsetLeft) / band.clientWidth) * 1000) / 10,
  describe: (n) => `${Math.round(n)}% Obsidian, ${100 - Math.round(n)}% Parchment`,
  onChange: (n, by, exact) => {
    if (!touched) { touched = true; moveSeam((seam.offsetLeft / band.clientWidth) * 100, true); }
    moveSeam(by === 'drag' || by === 'drop' ? exact : n);
  },
});
theme.pull(seam, () => 100 / band.clientWidth);
$('.themes-hint').hidden = false;

/* The star plate: exposure length sets how much of each circle is drawn. */

const sky = $('.sky');
const exposure = sky.querySelector('.drag');
const hours = (n) => `${n} ${n === 1 ? 'hour' : 'hours'}`;
const expose = follow(3, (h) => {
  sky.style.setProperty('--h', h.toFixed(3));
  sky.style.setProperty('--head', (h * 0.3).toFixed(3));
  sky.style.setProperty('--tail', (h * -0.7).toFixed(3));
}, { weight: 14, rest: 0.004 });

const shutter = slider(exposure, {
  label: 'Exposure',
  step: 0.5,
  page: 3,
  describe: hours,
  onChange: (n, by, exact) => { expose(by === 'drag' ? exact : n); exposure.textContent = hours(n); },
});
// The shutter opens when the plate is first reached, unless somebody has already set it.
if (!calm.matches && sky.getBoundingClientRect().top > innerHeight) {
  const plate = sky.querySelector('.trails');
  expose(0, true);
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    watch.disconnect();
    expose(Number(exposure.getAttribute('aria-valuenow')), false, 4.2);
  }, { threshold: 0.4 }).observe(plate);
  addEventListener('beforeprint', () => expose(Number(exposure.getAttribute('aria-valuenow')), true));
}
shutter.pull(exposure, () => 24 / sky.clientWidth);
shutter.pull(sky.querySelector('.trails'), () => 24 / sky.clientWidth);
