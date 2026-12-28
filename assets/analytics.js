/* Observatory Studio: conversion events for PostHog.
   Sends four anonymous events: polar_checkout_click (with product name),
   free_demo_open, skills_zip_download, and purchase_thanks_view on /thanks/.
   No personal details are read or sent by this file.

   Privacy lock. Every page initializes PostHog with autocapture: false,
   capture_dead_clicks: false, disable_session_recording: true,
   mask_all_text: true, and mask_all_element_attributes: true. This file
   re-enforces that config on load and drops any automatic events via
   before_send. Named events, $pageview, and $pageleave still go through. */
(function () {
  "use strict";

  var PRIVACY = {
    autocapture: false,
    capture_dead_clicks: false,
    disable_session_recording: true,
    mask_all_text: true,
    mask_all_element_attributes: true
  };

  var DROP = {
    $autocapture: true,
    $rageclick: true,
    $dead_click: true,
    $dead_swipe: true,
    $copy: true,
    $cut: true,
    $paste: true,
    $$heatmap: true,
    $heatmap: true
  };

  function dropAutomatic(event) {
    if (!event || DROP[event.event]) return null;
    return event;
  }

  function lockPrivacy() {
    try {
      var ph = window.posthog;
      if (!ph) return;
      var cfg = {};
      var k;
      for (k in PRIVACY) cfg[k] = PRIVACY[k];
      cfg.before_send = dropAutomatic;
      if (typeof ph.set_config === "function") ph.set_config(cfg);
      if (typeof ph.stopSessionRecording === "function") ph.stopSessionRecording();
    } catch (e) {}
  }

  lockPrivacy();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", lockPrivacy);
  }
  window.addEventListener("load", lockPrivacy);

  var PRODUCTS = {
    polar_cl_QApxKniRWfBBrCgHqtdszWry1XMXAVYzkdDH64aXXyD: "Exhibit Studio Pro",
    polar_cl_sGg2jLWY2jHWpLoDO6xJFQOtzWegWw47Wqps82srF1F: "Exhibit Studio Team",
    polar_cl_afnQG1UmCvf1w4081MVVP06mndC8hQfHbQp8h2QjEyy: "Observatory UI Kit Solo",
    polar_cl_ZLHTiAEI6zRo3X5F1WQW1wwsdoNuvP4uqcEkM478rRL: "Observatory UI Kit Studio"
  };

  function send(name, props) {
    try {
      if (window.posthog && typeof window.posthog.capture === "function") {
        window.posthog.capture(name, props || {}, { transport: "sendBeacon" });
      }
    } catch (e) {}
  }

  function demoName(pathname) {
    if (/\/demos\/exhibit-studio(\/|$)/.test(pathname)) return "exhibit-studio";
    if (/\/demos\/ui-kit(\/|$)/.test(pathname)) return "ui-kit";
    return "";
  }

  var path = window.location.pathname;
  var here = demoName(path);
  if (here) send("free_demo_open", { demo: here, source: "page_load", page: path });
  if (/^\/thanks(\/|$|\.html)/.test(path)) send("purchase_thanks_view", { page: path });

  function onClick(event) {
    var node = event.target;
    var anchor = node && node.closest ? node.closest("a[href]") : null;
    if (!anchor) return;
    var url;
    try { url = new URL(anchor.getAttribute("href"), window.location.href); } catch (e) { return; }

    if (url.origin === "https://buy.polar.sh") {
      var id = url.pathname.replace(/^\//, "").split("/")[0];
      send("polar_checkout_click", {
        product: PRODUCTS[id] || "Unknown product",
        checkout_id: id,
        page: path,
        link_text: (anchor.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80)
      });
      return;
    }

    if (url.origin !== window.location.origin) return;

    if (/observatory-skills\.zip$/.test(url.pathname)) {
      send("skills_zip_download", { page: path });
      return;
    }

    var demo = demoName(url.pathname);
    if (demo && demo !== here) send("free_demo_open", { demo: demo, source: "link_click", page: path });
  }

  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
})();
