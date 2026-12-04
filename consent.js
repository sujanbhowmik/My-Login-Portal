// Cookie consent banner. Analytics and ads load ONLY after the visitor accepts.
// API: window.MLPConsent.get() → {analytics, ads} | null ; event "mlp:consent" fires on change; MLPConsent.open() re-opens the banner.
(function () {
  var KEY = "mlp_consent_v1";
  function read() { try { var v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? v : null; } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} window.dispatchEvent(new CustomEvent("mlp:consent", { detail: v })); }
  window.MLPConsent = { get: read, open: function () { show(true); } };

  var el;
  function show(force) {
    if (el) el.remove();
    if (!force && read()) return;
    var st = document.getElementById("consentCss");
    if (!st) {
      st = document.createElement("style"); st.id = "consentCss";
      st.textContent = "#cookieBanner{position:fixed;left:12px;right:12px;bottom:12px;z-index:2500;max-width:760px;margin:0 auto;background:#fff;color:#1c2437;border:1px solid #d7deee;border-radius:16px;box-shadow:0 20px 60px -14px rgba(15,23,42,.45);padding:16px 18px;font:14px/1.6 'Anek Bangla','Hind Siliguri','DM Sans',system-ui,sans-serif}"
        + "#cookieBanner h2{margin:0 0 4px;font-size:16px}#cookieBanner p{margin:0 0 12px;color:#3b465e}#cookieBanner a{color:#2447d6}"
        + "#cookieBanner .cb-opts{display:grid;gap:6px;margin:0 0 12px}#cookieBanner label{display:flex;gap:8px;align-items:flex-start}"
        + "#cookieBanner .cb-btns{display:flex;gap:8px;flex-wrap:wrap}#cookieBanner button{border:1px solid #c5cdea;background:#fff;color:#1c2437;border-radius:10px;padding:10px 14px;font:600 14px 'Anek Bangla','Hind Siliguri','DM Sans',sans-serif;cursor:pointer}"
        + "#cookieBanner button.cb-primary{background:#2447d6;border-color:#2447d6;color:#fff}";
      document.head.appendChild(st);
    }
    var cur = read() || { analytics: false, ads: false };
    el = document.createElement("div"); el.id = "cookieBanner"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "কুকি সম্মতি");
    el.innerHTML = '<h2>🍪 কুকি ও গোপনীয়তা</h2>'
      + '<p>এই সাইট লগইন ও ভাষা/লেখার আকার মনে রাখতে প্রয়োজনীয় কুকি/স্টোরেজ ব্যবহার করে। আপনার অনুমতি থাকলে ভিজিট পরিসংখ্যান (Google Analytics) ও বিজ্ঞাপন (Google AdSense) চালু হবে। বিস্তারিত: <a href="./privacy.html">গোপনীয়তা নীতি</a>।</p>'
      + '<div class="cb-opts"><label><input type="checkbox" checked disabled> প্রয়োজনীয় (সবসময় চালু)</label>'
      + '<label><input type="checkbox" id="cbAn"' + (cur.analytics ? " checked" : "") + '> পরিসংখ্যান (Google Analytics)</label>'
      + '<label><input type="checkbox" id="cbAds"' + (cur.ads ? " checked" : "") + '> বিজ্ঞাপন (Google AdSense)</label></div>'
      + '<div class="cb-btns"><button type="button" class="cb-primary" id="cbAll">সব গ্রহণ করুন</button><button type="button" id="cbSave">নির্বাচিতগুলো সংরক্ষণ</button><button type="button" id="cbNone">শুধু প্রয়োজনীয়</button></div>';
    document.body.appendChild(el);
    function done(v) { save(v); el.remove(); el = null; }
    el.querySelector("#cbAll").onclick = function () { done({ analytics: true, ads: true, at: Date.now() }); };
    el.querySelector("#cbNone").onclick = function () { done({ analytics: false, ads: false, at: Date.now() }); };
    el.querySelector("#cbSave").onclick = function () { done({ analytics: el.querySelector("#cbAn").checked, ads: el.querySelector("#cbAds").checked, at: Date.now() }); };
  }
  function init() { setTimeout(function () { show(false); }, 1600); }   // after the preloader
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
