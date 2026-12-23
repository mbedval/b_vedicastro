/*
 * mx_astrobuddy JavaScript Bridge
 * Connects the native single-user Jetpack Compose app (Onboarding, Dashboard,
 * Dosha Library pager, Drawer) with the offline VedicAstro engine.
 */
(function () {
  if (window.__mxAstroBridgeReady) return;
  window.__mxAstroBridgeReady = true;

  var MODULE_ORDER = ['kundali', 'guru', 'match', 'backtest', 'library'];
  var MODULE_LABELS = {
    kundali: 'Kundali',
    guru: 'Vedic Guru',
    match: 'Match Making',
    backtest: 'Backtest Lab',
    library: 'Dosha Library',
  };

  function markNativeShell() {
    if (document.body) {
      document.body.classList.add('mx-native-shell');
      document.body.classList.add('mx-single-user');
    }
  }

  function findTabButtons() {
    return Array.prototype.slice.call(
      document.querySelectorAll('.app-header [role="tablist"] button[role="tab"]')
    );
  }

  function findLangButtons() {
    return Array.prototype.slice.call(
      document.querySelectorAll('.app-header .lang-segmented button[role="radio"]')
    );
  }

  function getActiveModule() {
    var tabs = findTabButtons();
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('aria-selected') === 'true') {
        return MODULE_ORDER[i] || 'kundali';
      }
    }
    return 'kundali';
  }

  function getActiveLang() {
    try {
      var saved = window.localStorage.getItem('vedicastro.displayLang.v1');
      if (saved === 'hi' || saved === 'en') return saved;
    } catch (_) {}
    var radios = findLangButtons();
    if (radios.length >= 2 && radios[1].getAttribute('aria-checked') === 'true') {
      return 'hi';
    }
    return 'en';
  }

  function notifyNative() {
    try {
      if (window.MxNative && typeof window.MxNative.onStateChanged === 'function') {
        window.MxNative.onStateChanged(getActiveModule(), getActiveLang());
      }
    } catch (_) {}
  }

  // Safely set controlled React input/select value and fire events so React updates state
  function setNativeValue(el, value) {
    if (!el) return;
    var proto =
      el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) {
      setter.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setModule(moduleKey) {
    var idx = MODULE_ORDER.indexOf(moduleKey);
    if (idx < 0) return false;
    var tabs = findTabButtons();
    if (tabs[idx]) {
      tabs[idx].click();
      window.scrollTo(0, 0);
      window.setTimeout(notifyNative, 80);
      return true;
    }
    var label = MODULE_LABELS[moduleKey];
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].textContent && tabs[i].textContent.trim() === label) {
        tabs[i].click();
        window.scrollTo(0, 0);
        window.setTimeout(notifyNative, 80);
        return true;
      }
    }
    return false;
  }

  function setLang(lang) {
    var target = lang === 'hi' ? 1 : 0;
    var radios = findLangButtons();
    if (radios[target]) {
      radios[target].click();
      window.setTimeout(notifyNative, 60);
      return true;
    }
    return false;
  }

  /**
   * Injects the single-user birth profile into the VedicAstro React engine,
   * saves it in localStorage so Match Making / Vedic Guru also see it,
   * generates the chart, and switches directly to targetModule.
   */
  function applyProfileAndOpen(profile, targetModule) {
    if (!profile) {
      if (targetModule) setModule(targetModule);
      return;
    }

    // First make sure we're on the Kundali tab so the BirthForm inputs are mounted
    setModule('kundali');

    var attempts = 0;
    function tryFill() {
      attempts++;
      var form = document.querySelector('.birth-form-card');
      if (!form) {
        if (attempts < 25) {
          window.setTimeout(tryFill, 100);
        }
        return;
      }

      // Open manual coordinates section if collapsed so lat/lon/timezone inputs exist in DOM
      var latInput = document.getElementById('birth-lat-input');
      if (!latInput) {
        var btns = Array.prototype.slice.call(form.querySelectorAll('button.accordion-toggle'));
        if (btns[0]) {
          btns[0].click();
        }
      }

      window.setTimeout(function () {
        var nameEl = document.getElementById('birth-name-input');
        var dateEl = document.getElementById('birth-date-input');
        var timeEl = document.getElementById('birth-time-input');
        var placeEl = document.getElementById('birth-place-input');
        var latEl = document.getElementById('birth-lat-input');
        var lonEl = document.getElementById('birth-lon-input');
        var tzEl = document.getElementById('birth-tz-select');
        var ayaEl = document.getElementById('birth-ayanamsha-select');

        // Fallbacks by input type in case IDs differ
        if (!nameEl) nameEl = form.querySelector('input[type="text"]');
        if (!dateEl) dateEl = form.querySelector('input[type="date"]');
        if (!timeEl) timeEl = form.querySelector('input[type="time"]');
        if (!ayaEl) {
          var selects = form.querySelectorAll('select');
          for (var s = 0; s < selects.length; s++) {
            if (selects[s].innerHTML.indexOf('lahiri') >= 0) {
              ayaEl = selects[s];
              break;
            }
          }
        }

        if (nameEl && profile.name != null) setNativeValue(nameEl, String(profile.name));
        if (dateEl && profile.date) setNativeValue(dateEl, String(profile.date));
        if (timeEl && profile.time) {
          var tm = String(profile.time);
          setNativeValue(timeEl, tm.length === 5 ? tm + ':00' : tm);
        }
        if (placeEl && profile.placeLabel) setNativeValue(placeEl, String(profile.placeLabel));
        if (latEl && profile.latitude != null) setNativeValue(latEl, String(profile.latitude));
        if (lonEl && profile.longitude != null) setNativeValue(lonEl, String(profile.longitude));
        if (tzEl && profile.timezone) setNativeValue(tzEl, String(profile.timezone));
        if (ayaEl && profile.ayanamsha) setNativeValue(ayaEl, String(profile.ayanamsha));

        // Submit the form so React calculates chart + saves profile to localStorage
        window.setTimeout(function () {
          // Close any auto-opened place suggestion dropdown before submitting
          document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          var submitBtn = form.querySelector('button[type="submit"], .submit-btn');
          if (submitBtn) {
            submitBtn.click();
          }

          // Collapse manual coords back cleanly
          var acc = form.querySelector('button.accordion-toggle');
          if (acc && document.getElementById('birth-lat-input')) {
            acc.click();
          }

          // Ensure user lands on the requested module with scroll cleanly at top
          window.setTimeout(function () {
            if (targetModule && targetModule !== 'kundali') {
              setModule(targetModule);
            } else {
              window.scrollTo(0, 0);
            }
            notifyNative();
          }, 140);
        }, 90);
      }, 60);
    }

    tryFill();
  }

  function triggerPrint() {
    try {
      if (window.MxNative && typeof window.MxNative.printPage === 'function') {
        window.MxNative.printPage(getActiveModule());
        return true;
      }
    } catch (_) {}
    return false;
  }

  var originalPrint = window.print ? window.print.bind(window) : null;
  window.print = function () {
    if (!triggerPrint() && originalPrint) {
      originalPrint();
    }
  };

  window.mxAstroBridge = {
    setModule: setModule,
    setLang: setLang,
    applyProfileAndOpen: applyProfileAndOpen,
    triggerPrint: triggerPrint,
    getState: function () {
      return { module: getActiveModule(), lang: getActiveLang() };
    },
    notifyNative: notifyNative,
  };

  function boot() {
    markNativeShell();
    notifyNative();
    var syncTimer = null;
    function scheduleSync() {
      if (syncTimer) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(notifyNative, 120);
    }
    document.addEventListener('click', scheduleSync, true);
    var header = document.querySelector('.app-header');
    if (header && typeof MutationObserver !== 'undefined') {
      new MutationObserver(scheduleSync).observe(header, {
        attributes: true,
        subtree: true,
        attributeFilter: ['aria-selected', 'aria-checked'],
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
