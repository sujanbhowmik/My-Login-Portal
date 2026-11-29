// Text size: small / medium / large. Loaded in <head> so the size applies before the page draws.
(function () {
  var KEY = "mlp_text_size";
  var SIZES = ["small", "medium", "large"];
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  root.setAttribute("data-text-size", SIZES.indexOf(saved) >= 0 ? saved : "medium");

  function sync() {
    var current = root.getAttribute("data-text-size");
    var buttons = document.querySelectorAll("[data-text-size-btn]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", String(buttons[i].getAttribute("data-text-size-btn") === current));
    }
  }

  window.MLPTextSize = {
    get: function () { return root.getAttribute("data-text-size"); },
    // silent = true applies the size without announcing it (used when loading saved settings)
    set: function (size, silent) {
      if (SIZES.indexOf(size) < 0) return;
      root.setAttribute("data-text-size", size);
      try { localStorage.setItem(KEY, size); } catch (e) {}
      sync();
      if (!silent) window.dispatchEvent(new CustomEvent("mlp:textsize", { detail: size }));
    }
  };

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-text-size-btn]");
    if (btn) window.MLPTextSize.set(btn.getAttribute("data-text-size-btn"));
  });
  document.addEventListener("DOMContentLoaded", sync);
})();
