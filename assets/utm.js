/* Observatory Studio: carry campaign tags from the landing URL through to Polar checkout.
   Reads utm_source, utm_medium, utm_campaign and utm_content from the address, keeps them for this
   browser tab session, and adds them to every https://buy.polar.sh/ link on the page.
   Nothing is sent anywhere by this file, and no cookie is set. */
(function () {
  "use strict";
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
  var STORE = "observatory-utm";
  var MAX = 200;
  var POLAR = "https://buy.polar.sh/";

  function clean(value) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX);
  }

  function fromSearch() {
    var found = {};
    var any = false;
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return null; }
    KEYS.forEach(function (key) {
      var value = clean(params.get(key));
      if (value) { found[key] = value; any = true; }
    });
    return any ? found : null;
  }

  function fromStore() {
    var raw;
    try { raw = window.sessionStorage.getItem(STORE); } catch (e) { return null; }
    if (!raw) return null;
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return null; }
    if (!parsed || typeof parsed !== "object") return null;
    var found = {};
    var any = false;
    KEYS.forEach(function (key) {
      var value = clean(parsed[key]);
      if (value) { found[key] = value; any = true; }
    });
    return any ? found : null;
  }

  function save(tags) {
    try { window.sessionStorage.setItem(STORE, JSON.stringify(tags)); } catch (e) {}
  }

  function tag(anchor, tags) {
    var href = anchor.getAttribute("href") || "";
    if (href.indexOf(POLAR) !== 0) return;
    var url;
    try { url = new URL(href); } catch (e) { return; }
    if (url.origin !== "https://buy.polar.sh") return;
    var changed = false;
    KEYS.forEach(function (key) {
      if (tags[key] && !url.searchParams.has(key)) {
        url.searchParams.set(key, tags[key]);
        changed = true;
      }
    });
    if (changed) anchor.setAttribute("href", url.toString());
  }

  function apply(tags) {
    var links = document.querySelectorAll('a[href^="' + POLAR + '"]');
    for (var i = 0; i < links.length; i++) tag(links[i], tags);
  }

  var tags = fromSearch();
  if (tags) save(tags);
  else tags = fromStore();
  if (!tags) return;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { apply(tags); });
  } else {
    apply(tags);
  }

  /* A checkout link is tagged again just before it is followed, in case it was added or reset later. */
  function retag(event) {
    var node = event.target;
    var anchor = node && node.closest ? node.closest("a[href]") : null;
    if (anchor) tag(anchor, tags);
  }
  document.addEventListener("click", retag, true);
  document.addEventListener("auxclick", retag, true);
})();
