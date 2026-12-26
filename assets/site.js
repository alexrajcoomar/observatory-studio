// Observatory Studio storefront. No dependencies, no tracking, no network calls.
// The page reads fine without this file: it adds the theme switch and the things you can drag.

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

root.classList.add('js');

/* Theme: dark unless the visitor chooses light. The choice is remembered. */

const themeButton = $('.theme');

function showTheme() {
  const light = root.dataset.look === 'light';
  themeButton.textContent = light ? 'Dark' : 'Light';
  themeButton.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} theme`);
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

function switchTheme() {
  root.dataset.look = root.dataset.look === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('observatory-theme', root.dataset.look); } catch {}
  showTheme();
}

// The new theme is drawn in along a seam, from the button side of the page.
themeButton.addEventListener('click', () => {
  if (document.startViewTransition && !calm.matches) document.startViewTransition(switchTheme);
  else switchTheme();
});
themeButton.hidden = false;
showTheme();

/* Anything draggable: pointer, arrow keys, Page Up and Page Down, Home and End. */

function draggable(el, { label, vertical, step, page, unitsPerPixel, describe, onChange, read, grips = [] }) {
  const min = Number(el.dataset.min);
  const max = Number(el.dataset.max);
  let value = read ? read() : Number(el.dataset.value);

  function show() {
    el.setAttribute('aria-valuenow', value);
    el.setAttribute('aria-valuetext', describe(value));
  }

  function set(next) {
    value = clamp(Math.round(next / step) * step, min, max);
    show();
    onChange(value);
  }

  function grab(event) {
    if (event.button !== 0) return;
    if (read) value = read();
    const grip = event.currentTarget;
    const origin = vertical ? event.clientY : event.clientX;
    const start = value;
    const cursor = vertical ? 'dragging' : 'dragging-x';
    const move = (e) => set(start + (vertical ? origin - e.clientY : e.clientX - origin) * unitsPerPixel());

    grip.setPointerCapture(event.pointerId);
    grip.addEventListener('pointermove', move);
    grip.addEventListener('lostpointercapture', () => {
      grip.removeEventListener('pointermove', move);
      root.classList.remove(cursor);
    }, { once: true });
    root.classList.add(cursor);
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
    set(keys[event.key]());
  });
  el.addEventListener('pointerdown', grab);
  // Large areas can be pulled with a mouse. On touch they are left alone so the page still scrolls.
  for (const grip of grips) grip.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') grab(e); });

  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
  el.setAttribute('aria-valuemin', min);
  el.setAttribute('aria-valuemax', max);
  show();
  return set;
}

/* The bridge */

const plot = $('.plot');
const columns = [...plot.children];
const [opening, closing] = [columns[0], columns.at(-1)];
const base = Number(opening.style.getPropertyValue('--to'));
const scale = Number(plot.style.getPropertyValue('--max'));
const reset = $('.reset');

// The opening animation is over once it has played, or as soon as someone takes hold of the chart.
const endIntro = () => plot.classList.remove('intro');
setTimeout(endIntro, 1800);
plot.addEventListener('pointerdown', endIntro);
plot.addEventListener('keydown', endIntro);

const drivers = columns.slice(1, -1).map((col) => {
  const el = col.querySelector('.value');
  const label = col.querySelector('.name').textContent;
  return { col, el, label, start: Number(el.dataset.value), value: Number(el.dataset.value) };
});

// Accounting style: additions carry a plus, deductions sit in parentheses.
const figure = (n) => {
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

function drawBridge() {
  let level = base;
  for (const { col, el, value } of drivers) {
    col.style.setProperty('--from', level);
    level += value;
    col.style.setProperty('--to', level);
    col.classList.toggle('up', value >= 0);
    col.classList.toggle('down', value < 0);
    el.textContent = figure(value);
  }
  closing.style.setProperty('--to', level);
  closing.querySelector('.value').textContent = level.toLocaleString('en-US');

  const title = $('.exhibit-title');
  const text = headline(level);
  if (title.textContent !== text) title.textContent = text;
  reset.hidden = drivers.every((d) => d.value === d.start);
}

for (const driver of drivers) {
  driver.set = draggable(driver.el, {
    label: driver.label,
    vertical: true,
    step: 10,
    page: 100,
    unitsPerPixel: () => scale / plot.clientHeight,
    describe: (n) => (n === 0 ? 'no change' : `${n > 0 ? 'adds' : 'takes away'} ${Math.abs(n)} thousand dollars`),
    onChange: (n) => { driver.value = n; drawBridge(); },
    grips: [driver.col.querySelector('.bar')],
  });
}

reset.addEventListener('click', () => {
  plot.classList.add('settle');
  setTimeout(() => plot.classList.remove('settle'), 600);
  for (const driver of drivers) driver.set(driver.start);
  drivers[0].el.focus({ preventScroll: true });
});
$('.hint').hidden = false;

/* The seam between Obsidian and Parchment. The stylesheet places it, and a drag takes over from there. */

const wipe = $('.wipe');
const seam = $('.seam');

draggable(seam, {
  label: 'Where Obsidian ends and Parchment begins',
  vertical: false,
  step: 1,
  page: 10,
  unitsPerPixel: () => 100 / wipe.clientWidth,
  read: () => Math.round((seam.offsetLeft / wipe.clientWidth) * 1000) / 10,
  describe: (n) => `${Math.round(n)}% Obsidian, ${100 - Math.round(n)}% Parchment`,
  onChange: (n) => wipe.style.setProperty('--at', `${n}%`),
  grips: [wipe.querySelector('.pan')],
});
wipe.addEventListener('dragstart', (event) => event.preventDefault());
for (const hint of document.querySelectorAll('.themes-hint')) hint.hidden = false;

/* The star plate: exposure length sets how much of each circle is drawn. */

const sky = $('.sky');
const exposure = sky.querySelector('.drag');
const hours = (n) => `${n} ${n === 1 ? 'hour' : 'hours'}`;

draggable(exposure, {
  label: 'Exposure',
  vertical: false,
  step: 0.5,
  page: 3,
  unitsPerPixel: () => 24 / sky.clientWidth,
  describe: hours,
  onChange: (n) => { sky.style.setProperty('--h', n); exposure.textContent = hours(n); },
});
