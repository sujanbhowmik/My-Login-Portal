// Copy deterrent (casual copying only — browsers must receive page code, so it can never be fully hidden).
// Blocks right-click, text selection/copy, drag, and the usual "view source / save / dev tools" shortcuts.
// Form fields and elements that people legitimately need to copy (bKash number, phone links, update text) stay copyable.
(function () {
  var OK = 'input,textarea,select,[contenteditable="true"],[data-allow-copy],.pay-number,.update-body,a[href^="tel:"],a[href^="mailto:"]';
  var st = document.createElement("style");
  st.textContent = "body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" + OK + "{-webkit-user-select:text;user-select:text}img,a{-webkit-user-drag:none}";
  document.head.appendChild(st);
  function allowed(t) { return t && t.closest && t.closest(OK); }
  document.addEventListener("contextmenu", function (e) { if (!allowed(e.target)) e.preventDefault(); });
  document.addEventListener("dragstart", function (e) { e.preventDefault(); });
  ["copy", "cut"].forEach(function (n) {
    document.addEventListener(n, function (e) {
      var sel = window.getSelection && window.getSelection();
      var node = sel && sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      if (!allowed(e.target) && !allowed(node) && !allowed(document.activeElement)) e.preventDefault();
    });
  });
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), c = e.ctrlKey || e.metaKey;
    var block = k === "f12"
      || (c && !e.shiftKey && (k === "u" || k === "s"))
      || (c && e.shiftKey && (k === "i" || k === "j" || k === "c"))
      || (e.metaKey && e.altKey && (k === "i" || k === "u" || k === "j"));
    if (block) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
