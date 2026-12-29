/* Count discrete interactions. Never inspect field, table, clipboard or chart contents. */
(() => {
  'use strict';
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || !/^https?:$/.test(location.protocol)) return;
  const variants = new Set('banner x_board x_story x_source x_edit x_files x_bio puzzle maker valuation review handoff reclass profile buy document checklist pin pdf feedback rate runway_email runway case half rate_quiz carousel reel short listing reply'.split(' '));
  const param = new URLSearchParams(location.search).get('utm_content');
  const creative = variants.has(param) ? param : 'other';
  const seen = new Set();
  let tab = 'store';
  function count(event, once, source = creative) {
    const name = event === 'exhibit_used' ? event + ':' + tab : event;
    if (once && seen.has(name)) return;
    seen.add(name);
    try {
      fetch('/api/exhibit-count', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ event, tab, creative: source })
      }).catch(() => {});
    } catch { /* metrics must never interfere with editing or navigation */ }
  }
  // Storefront strip. A view, a reveal and a CTA click are each counted at most once per page load.
  const strip = document.querySelector('#profit-check');
  if (strip) {
    const view = () => count('banner_view', true, 'banner');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .5)) {
          view();
          observer.disconnect();
        }
      }, {threshold: .5});
      observer.observe(strip);
    }
    strip.querySelector('details')?.addEventListener('toggle', e => {
      if (!e.target.open) return;
      view();
      count('banner_reveal', true, 'banner');
    });
    function clickThrough(e) {
      if (e.type === 'auxclick' ? e.button !== 1 : e.button !== 0) return;
      if (!e.target.closest?.('.os-go')) return;
      view();
      count('banner_click', true, 'banner');
    }
    for (const type of ['click', 'auxclick']) strip.addEventListener(type, clickThrough);
  }
  window.exhibitCounts = {
    show(key) {
      if (!['bridge', 'worth', 'lasts'].includes(key)) return;
      tab = key === 'lasts' ? 'cash' : key;
      count('demo_open', true);
      count('exhibit_used', true);
    },
    edit() { if (tab !== 'store') count('first_edit', true); }
  };
  function checkout(e) {
    if ((e.type === 'auxclick' && e.button !== 1) || (e.type === 'click' && e.button !== 0)) return;
    if (e.target.closest?.('a[data-exhibit-buy][href^="https://buy.polar.sh/"]')) count('checkout_click', false);
  }
  document.addEventListener('click', checkout, true);
  document.addEventListener('auxclick', checkout, true);
})();
