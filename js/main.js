/* MatchMyAgent — nav, home stepper, enquire prefill */
(function () {
  var STORAGE_KEY = "mma_match_prefill";

  var toggle = document.querySelector(".menu-toggle");
  var nav = document.querySelector(".nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function param(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch (e) {
      return "";
    }
  }

  /* Session referral attribution */
  var TRACK_KEY = "mma_attribution";
  function isUtm(k) { return /^utm_[a-z0-9_]+$/i.test(k); }
  function clean(v) { return String(v || "").slice(0, 300); }
  function readUrlUtms(search) {
    var out = {};
    new URLSearchParams(search).forEach(function (v, k) {
      var key = k.toLowerCase();
      if (isUtm(key) && v && key !== "__proto__") out[key] = clean(v);
    });
    return out;
  }
  function cleanReferrer(ref) {
    if (!ref) return "";
    try {
      var u = new URL(ref);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.origin + u.pathname;
    } catch (e) { return ""; }
  }
  function refHost(ref) {
    try { return new URL(ref).hostname.toLowerCase(); } catch (e) { return ""; }
  }
  function sameUtms(a, b) {
    var ak = Object.keys(a || {}).sort(), bk = Object.keys(b || {}).sort();
    return JSON.stringify(ak.map(function(k){return [k,a[k]];})) === JSON.stringify(bk.map(function(k){return [k,b[k]];}));
  }
  var tracking = null;
  try { tracking = JSON.parse(sessionStorage.getItem(TRACK_KEY) || "null"); } catch (e) {}
  if (!tracking || typeof tracking !== "object" || Array.isArray(tracking)) tracking = null;
  var currentUtms = readUrlUtms(window.location.search);
  var initialRef = cleanReferrer(document.referrer);
  var initialHost = refHost(initialRef);
  var isGithub = window.location.hostname === "damienmueller-cloud.github.io";
  var pageRefInternal = false;
  try {
    var ru = document.referrer ? new URL(document.referrer) : null;
    pageRefInternal = !!ru && (ru.origin === window.location.origin ||
      ru.hostname === "matchmyagent.com.au" || ru.hostname === "www.matchmyagent.com.au" ||
      (isGithub && ru.hostname === window.location.hostname));
  } catch (e) {}
  var externalRef = pageRefInternal ? "" : initialRef;
  var chatgptRef = !!externalRef && (initialHost === "chatgpt.com" || initialHost.endsWith(".chatgpt.com") || initialHost === "chat.openai.com");

  if (!tracking) {
    tracking = {
      utm: currentUtms,
      landing_page: window.location.origin + window.location.pathname,
      referrer: externalRef,
      referral_source: chatgptRef ? "chatgpt.com" : ""
    };
  } else {
    if (!tracking.utm || typeof tracking.utm !== "object") tracking.utm = {};
    if (Object.keys(currentUtms).length) {
      if (!sameUtms(currentUtms, tracking.utm)) {
        tracking.utm = currentUtms;
        tracking.referral_source = chatgptRef ? "chatgpt.com" : "";
        if (externalRef) tracking.referrer = externalRef;
      }
    } else if (chatgptRef && !tracking.utm.utm_source) {
      tracking.referral_source = "chatgpt.com";
      tracking.referrer = externalRef;
    }
  }
  try { sessionStorage.setItem(TRACK_KEY, JSON.stringify(tracking)); } catch (e) {}

  function decorateLink(a) {
    if (!a || !a.getAttribute) return;
    var keys = Object.keys(tracking.utm || {});
    if (!keys.length) return;
    var raw = a.getAttribute("href");
    if (!raw || raw.charAt(0) === "#" || a.hasAttribute("download")) return;
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(raw)) {
      // Protocol-relative and absolute URLs are checked below.
    } else if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return;
    var u;
    try { u = new URL(raw, window.location.href); } catch (e) { return; }
    if (u.protocol !== "http:" && u.protocol !== "https:") return;
    if (u.origin !== window.location.origin && u.hostname !== "matchmyagent.com.au" && u.hostname !== "www.matchmyagent.com.au") return;
    if (/\.(?:png|jpe?g|gif|svg|webp|pdf|zip|ico|css|js|xml|txt)$/i.test(u.pathname)) return;
    var changed = false;
    keys.forEach(function (k) {
      if (!u.searchParams.has(k)) {
        u.searchParams.set(k, tracking.utm[k]);
        changed = true;
      }
    });
    if (!changed) return;
    if (/^https?:/i.test(raw) || raw.indexOf("//") === 0) {
      a.setAttribute("href", u.href);
    } else {
      var hashAt = raw.indexOf("#");
      var beforeHash = hashAt >= 0 ? raw.slice(0, hashAt) : raw;
      var hash = hashAt >= 0 ? raw.slice(hashAt) : "";
      var qAt = beforeHash.indexOf("?");
      var path = qAt >= 0 ? beforeHash.slice(0, qAt) : beforeHash;
      a.setAttribute("href", path + u.search + hash);
    }
  }

  function decorateAll() {
    document.querySelectorAll("a[href]").forEach(decorateLink);
  }
  function attributionFields(form) {
    var utm = tracking.utm || {};
    var map = {
      utm_source: "",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      utm_term: "",
      utm_id: ""
    };
    Object.keys(utm).forEach(function(k){ if (isUtm(k)) map[k] = utm[k]; });
    map.source = utm.utm_source || tracking.referral_source || "matchmyagent-site";
    map.landing_page = tracking.landing_page || "";
    map.referrer = tracking.referrer || "";
    Object.keys(map).forEach(function(k){
      var el = null;
      Array.prototype.forEach.call(form.elements, function(field){
        if (field.name === k) el = field;
      });
      if (!el) {
        el = document.createElement("input");
        el.type = "hidden";
        el.name = k;
        form.appendChild(el);
      }
      if (el.type === "hidden") el.value = map[k] || "";
    });
  }

  function readPrefill() {
    var q = {
      area: param("area") || param("council") || "",
      suburb: param("suburb") || "",
      timing: param("timing") || "",
      goal: param("goal") || "",
      bedrooms: param("bedrooms") || "",
      pool: param("pool") || "",
      reno_status: param("reno_status") || "",
      property_address: param("property_address") || "",
      price_expectation: param("price_expectation") || "",
    };
    var stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}") || {};
    } catch (e) {}
    return {
      area: q.area || stored.area || "",
      suburb: q.suburb || stored.suburb || "",
      timing: q.timing || stored.timing || "",
      goal: q.goal || stored.goal || "",
      bedrooms: q.bedrooms || stored.bedrooms || "",
      pool: q.pool || stored.pool || "",
      reno_status: q.reno_status || stored.reno_status || "",
      property_address: q.property_address || stored.property_address || "",
      price_expectation: q.price_expectation || stored.price_expectation || "",
    };
  }

  function savePrefill(data) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function ensureHidden(form, name, value) {
    var el = form.querySelector('[name="' + name + '"]');
    if (!el) {
      el = document.createElement("input");
      el.type = "hidden";
      el.name = name;
      form.appendChild(el);
    }
    if (value) el.value = value;
    return el;
  }

  function setSelectValue(select, value) {
    if (!select || !value) return;
    var opts = Array.prototype.slice.call(select.options);
    var hit = opts.find(function (o) {
      return o.value === value || o.textContent.trim() === value;
    });
    if (hit) {
      select.value = hit.value;
      return;
    }
    var opt = document.createElement("option");
    opt.value = value;
    opt.textContent = value;
    select.appendChild(opt);
    select.value = value;
  }

  function setInputValue(el, value) {
    if (!el || !value) return;
    el.value = value;
  }

  /* Enquire form: attribution + stepper/query prefill */
  document.querySelectorAll("form.lead-form").forEach(function (form) {
    ensureHidden(form, "lead_source", "MatchMyAgent — matchmyagent.com.au");
    ensureHidden(form, "attribution", "Lead from MatchMyAgent site (matchmyagent.com.au)");
    ensureHidden(form, "referred_by", "MatchMyAgent");
    ensureHidden(form, "_subject", "MatchMyAgent match enquire");

    ensureHidden(form, "page", window.location.href);
    ensureHidden(form, "user_agent", navigator.userAgent.slice(0, 240));
    attributionFields(form);
    form.addEventListener("submit", function () { attributionFields(form); }, true);

    var pre = readPrefill();
    var council = form.querySelector("#council, [name='council']");
    var suburb = form.querySelector("#suburb, [name='suburb']");
    var timing = form.querySelector("#timing, [name='timing']");
    var message = form.querySelector("#message, [name='message']");
    var bedrooms = form.querySelector("#bedrooms, [name='bedrooms']");
    var pool = form.querySelector("#pool, [name='pool']");
    var reno = form.querySelector("#reno_status, [name='reno_status']");
    var address = form.querySelector("#property_address, [name='property_address']");
    var price = form.querySelector("#price_expectation, [name='price_expectation']");
    var banner = document.getElementById("prefill-banner");

    if (pre.area) setSelectValue(council, pre.area);
    if (pre.suburb && suburb) suburb.value = pre.suburb;
    if (pre.timing) setSelectValue(timing, pre.timing);
    if (pre.bedrooms) setSelectValue(bedrooms, pre.bedrooms);
    if (pre.pool) setSelectValue(pool, pre.pool);
    if (pre.reno_status) setSelectValue(reno, pre.reno_status);
    setInputValue(address, pre.property_address);
    setInputValue(price, pre.price_expectation);
    if (pre.goal && message && !message.value) message.value = "Goal: " + pre.goal;
    if (pre.goal) ensureHidden(form, "goal", pre.goal);

    var hasPrefill =
      pre.area ||
      pre.suburb ||
      pre.timing ||
      pre.goal ||
      pre.bedrooms ||
      pre.pool ||
      pre.reno_status ||
      pre.property_address ||
      pre.price_expectation;
    if (hasPrefill) {
      ensureHidden(form, "stepper_prefill", "yes");
      if (banner) banner.hidden = false;
    }

    form.addEventListener("submit", function () {
      try {
        var data = {};
        new FormData(form).forEach(function (v, k) {
          data[k] = v;
        });
        data.timestamp = new Date().toISOString();
        data.vault_note = "browser mirror — authoritative copy also FormSubmit email";
        var key = "mma_leads_mirror";
        var prev = JSON.parse(localStorage.getItem(key) || "[]");
        prev.push(data);
        localStorage.setItem(key, JSON.stringify(prev.slice(-50)));
      } catch (e) {}
    });
  });

  decorateAll();
  ["click", "auxclick", "contextmenu"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (a) decorateLink(a);
    });
  });
  window.addEventListener("pageshow", function () {
    decorateAll();
    document.querySelectorAll("form.lead-form").forEach(attributionFields);
  });

  /* Home tap stepper (4 steps; step 3 property optional/skippable) */
  var root = document.querySelector("[data-mma-stepper]");
  if (!root) return;

  var MAX_STEP = 4;
  var state = {
    area: "",
    suburb: "",
    timing: "",
    goal: "",
    bedrooms: "",
    pool: "",
    reno_status: "",
  };
  var step = 1;

  function showStep(n) {
    step = n;
    root.querySelectorAll(".stepper-panel").forEach(function (panel) {
      var s = Number(panel.getAttribute("data-step"));
      var on = s === n;
      panel.classList.toggle("is-active", on);
      if (on) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
    root.querySelectorAll(".stepper-dot").forEach(function (dot) {
      var d = Number(dot.getAttribute("data-dot"));
      dot.classList.toggle("is-active", d === n);
      dot.classList.toggle("is-done", d < n);
    });
  }

  function step1Ready() {
    var suburbEl = document.getElementById("step-suburb");
    if (suburbEl) state.suburb = suburbEl.value.trim();
    return state.suburb.length >= 2;
  }

  function updateNextEnabled() {
    var panel = root.querySelector('.stepper-panel[data-step="' + step + '"]');
    if (!panel) return;
    var nextBtn = panel.querySelector("[data-next]");
    if (!nextBtn) return;
    var ok = true;
    if (step === 1) ok = step1Ready();
    else if (step === 2) ok = !!state.timing;
    /* step 3 optional — Next always on */
    nextBtn.disabled = !ok;
  }

  function buildEnquireUrl() {
    var suburbEl = document.getElementById("step-suburb");
    if (suburbEl) state.suburb = suburbEl.value.trim();
    savePrefill(state);
    var q = new URLSearchParams();
    if (state.area) q.set("area", state.area);
    if (state.suburb) q.set("suburb", state.suburb);
    if (state.timing) q.set("timing", state.timing);
    if (state.goal) q.set("goal", state.goal);
    if (state.bedrooms) q.set("bedrooms", state.bedrooms);
    if (state.pool) q.set("pool", state.pool);
    if (state.reno_status) q.set("reno_status", state.reno_status);
    return "enquire.html?" + q.toString();
  }

  root.addEventListener("click", function (e) {
    var chip = e.target.closest(".tap-chip");
    if (chip && root.contains(chip)) {
      var field = chip.getAttribute("data-field");
      var value = chip.getAttribute("data-value") || "";
      if (!field) return;
      state[field] = value;
      if (field === "area") {
        var suburbEl = document.getElementById("step-suburb");
        if (suburbEl && !suburbEl.value.trim()) {
          suburbEl.value = value;
          state.suburb = value;
        }
      }
      var panel = chip.closest(".stepper-panel");
      panel.querySelectorAll('.tap-chip[data-field="' + field + '"]').forEach(function (c) {
        c.classList.toggle("is-selected", c === chip);
        c.setAttribute("aria-selected", c === chip ? "true" : "false");
      });
      updateNextEnabled();
      if (step === MAX_STEP && state.goal) {
        var link = panel.querySelector("[data-enquire]");
        if (link) link.setAttribute("href", buildEnquireUrl());
      }
      return;
    }

    if (e.target.closest("[data-next]") || e.target.closest("[data-skip]")) {
      var suburbEl2 = document.getElementById("step-suburb");
      if (suburbEl2) state.suburb = suburbEl2.value.trim();
      if (step === 1 && !step1Ready()) return;
      if (step === 1 && state.suburb && !state.area) state.area = "Other Australia";
      if (step === 2 && !state.timing) return;
      showStep(Math.min(MAX_STEP, step + 1));
      updateNextEnabled();
      return;
    }

    if (e.target.closest("[data-back]")) {
      showStep(Math.max(1, step - 1));
      updateNextEnabled();
      return;
    }

    var enquire = e.target.closest("[data-enquire]");
    if (enquire) enquire.setAttribute("href", buildEnquireUrl());
  });

  var suburbInput = document.getElementById("step-suburb");
  if (suburbInput) {
    suburbInput.addEventListener("input", function () {
      state.suburb = suburbInput.value.trim();
      updateNextEnabled();
    });
    suburbInput.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && step1Ready()) {
        ev.preventDefault();
        var nextBtn = root.querySelector('.stepper-panel[data-step="1"] [data-next]');
        if (nextBtn && !nextBtn.disabled) nextBtn.click();
      }
    });
  }

  showStep(1);
  updateNextEnabled();
})();
