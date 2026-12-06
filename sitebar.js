// Fixed top bar shared by every page: "My Portal" + ☰ menu (login / sign up, contact admin),
// and — pinned to the very top on phones — language switch and A / A / A text size.
(function () {
  var page = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  if (page === "") page = "index";
  var css = ':root{--sb-tools-h:0px;--sb-main-h:56px;--sb-h:calc(var(--sb-tools-h) + var(--sb-main-h))}'
    + 'body{padding-top:var(--sb-h)!important;top:0!important}'
    + '#siteBar{position:fixed;top:0;left:0;right:0;z-index:1000;background:#101828;color:#fff;font-family:"Anek Bangla","Hind Siliguri","DM Sans",system-ui,sans-serif;box-shadow:0 2px 14px rgba(0,0,0,.22)}'
    + '#siteBar *{box-sizing:border-box}'
    + '#siteBar{display:flex;align-items:center;height:var(--sb-main-h);padding:0 16px;gap:12px}.sb-main{display:contents}'
    + '.sb-brand{color:#fff;text-decoration:none;font-weight:800;font-size:calc(17px*var(--fs,1));white-space:nowrap}'
    + '.sb-brand{order:1}.sb-tools{display:flex;align-items:center;gap:10px;margin-left:auto;order:2}.sb-burger{order:3}'
    + '.sb-lang{display:inline-flex;background:rgba(255,255,255,.14);border-radius:10px;padding:3px;gap:2px}'
    + '.sb-lang button{border:0;background:transparent;color:#fff;border-radius:7px;height:28px;min-width:44px;padding:0 8px;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit}'
    + '.sb-lang button[aria-pressed=true]{background:#fff;color:#101828}'
    + '#google_translate_element{display:none}'
    + '.skiptranslate>iframe.skiptranslate,.goog-te-banner-frame{display:none!important}'
    + '#siteBar .text-size-switch{background:rgba(255,255,255,.14);display:inline-flex;border-radius:10px;padding:3px;gap:2px}'
    + '#siteBar .text-size-switch button{border:0;background:transparent;color:#fff;border-radius:7px;width:30px;height:28px;font-weight:800;cursor:pointer;padding:0;font-family:inherit}'
    + '#siteBar .text-size-switch button:nth-child(1){font-size:12px}#siteBar .text-size-switch button:nth-child(2){font-size:15px}#siteBar .text-size-switch button:nth-child(3){font-size:19px}'
    + '#siteBar .text-size-switch button[aria-pressed=true]{background:#fff;color:#101828}'
    + '.sb-burger{border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff;width:42px;height:40px;border-radius:10px;font-size:22px;line-height:1;cursor:pointer}'
    + '.sb-menu{position:absolute;right:12px;top:calc(100% + 6px);width:min(300px,calc(100vw - 24px));background:#fff;color:#1c2437;border-radius:14px;box-shadow:0 20px 50px -12px rgba(15,23,42,.45);padding:8px;display:none}'
    + '.sb-menu.open{display:block}.sb-store{width:20px;height:20px;flex:none;display:block}'
    + '.sb-menu a,.sb-menu button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;background:none;color:#1c2437;text-decoration:none;font:600 calc(15px*var(--fs,1)) "Anek Bangla","Hind Siliguri","DM Sans",sans-serif;padding:12px;border-radius:10px;cursor:pointer}'
    + '.sb-menu a:hover,.sb-menu button:hover{background:#f1f4fb}.sb-menu .sb-primary{background:#5369e8;color:#fff;justify-content:center;margin-bottom:4px}.sb-menu .sb-primary:hover{background:#4a5fd6}'
    + 'body.signed-in .sb-guest{display:none!important}'
    + '@media(max-width:700px){:root{--sb-tools-h:42px;--sb-main-h:50px}#siteBar{display:block;height:var(--sb-h);padding:0}.sb-main{display:flex;align-items:center;gap:12px;height:var(--sb-main-h)}'
    + '.sb-tools{position:absolute;top:0;left:0;right:0;height:var(--sb-tools-h);margin:0;padding:0 12px;justify-content:space-between;background:#0b1220;border-bottom:1px solid rgba(255,255,255,.08)}'
    + '.sb-main{margin-top:var(--sb-tools-h);padding:0 12px}.sb-burger{margin-left:auto}}'
        + '.sidebar{top:var(--sb-h)}'
    + '@media(max-width:700px){.sidebar{top:var(--sb-h)!important;bottom:0!important;inset:var(--sb-h) auto 0 0!important}}';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var bar = document.createElement("div"); bar.id = "siteBar"; bar.setAttribute("translate", "no");
  bar.innerHTML =
    '<div class="sb-tools">'
    + '<div class="sb-lang" role="group" aria-label="Language / ভাষা"><button type="button" data-lang="bn" title="বাংলা">বাংলা</button><button type="button" data-lang="en" title="English">English</button></div><div id="google_translate_element" aria-hidden="true"></div>'
    + '<div class="text-size-switch" role="group" aria-label="লেখার আকার"><button type="button" data-text-size-btn="small" title="ছোট লেখা" aria-label="ছোট লেখা">A</button><button type="button" data-text-size-btn="medium" title="মাঝারি লেখা" aria-label="মাঝারি লেখা">A</button><button type="button" data-text-size-btn="large" title="বড় লেখা" aria-label="বড় লেখা">A</button></div>'
    + '</div>'
    + '<div class="sb-main"><a class="sb-brand" href="./">🇧🇩 My Portal</a>'
    + '<button type="button" class="sb-burger" id="sbBurger" aria-label="মেনু" aria-haspopup="true" aria-expanded="false" aria-controls="sbMenu">☰</button></div>'
    + '<nav class="sb-menu" id="sbMenu" aria-label="মেনু">'
    + (page === "app" || page === "admin" ? '' : '<a class="sb-primary sb-guest" id="sbLogin" href="./app.html#signup">🔑 লগইন / সাইন আপ</a>')
    + (page === "index" ? '' : '<a href="./">🏠 হোম পাতা</a>')
    + (page === "app" ? '<a class="sb-guest" id="sbLogin" href="./app.html#signup">🔑 লগইন / সাইন আপ</a>' : '')
    + (page === "admin" ? '<a href="./app.html">👤 ব্যবহারকারী পোর্টাল</a>' : '<button type="button" id="sbContact">✉ অ্যাডমিনকে বার্তা / যোগাযোগ</button>')
    + (page === "admin" ? '' : '<a href="./install.html#android"><svg class="sb-store" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFD500" d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594z"/><path fill="#00A0FF" d="M1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924z"/><path fill="#00F076" d="M13.544 10.989l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973z"/><path fill="#FF3A44" d="M13.544 13.056l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/></svg>Android-এ অ্যাপ ইনস্টল</a><a href="./install.html#ios"><svg class="sb-store" viewBox="0 0 24 24" aria-hidden="true"><path fill="#101828" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>iPhone-এ অ্যাপ ইনস্টল</a>')
    + '<a href="./privacy.html">🔒 গোপনীয়তা নীতি</a>'
    + '<a href="./terms.html">📄 শর্তাবলি</a>'
    + (page === "admin" ? '' : '<button type="button" id="sbCookies">🍪 কুকি সেটিংস</button>')
    + '</nav>';
  document.body.insertBefore(bar, document.body.firstChild);

  var menu = bar.querySelector("#sbMenu"), burger = bar.querySelector("#sbBurger");
  function toggle(open) { menu.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); }
  burger.addEventListener("click", function (e) { e.stopPropagation(); toggle(!menu.classList.contains("open")); });
  document.addEventListener("click", function (e) { if (!bar.contains(e.target)) toggle(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
  var login = bar.querySelector("#sbLogin");
  // Signed-in visitors (flag set by the app) see "Dashboard" instead of "Login / Sign up" on the public pages.
  var signedIn = false; try { signedIn = localStorage.getItem("mlp_signed_in") === "1"; } catch (e) {}
  if (login && signedIn && page === "index") { login.href = "./app.html#login"; login.textContent = "📊 ড্যাশবোর্ডে যান"; }
  if (login) login.addEventListener("click", function (e) { toggle(false); var ev = new CustomEvent("sb:login", { cancelable: true }); window.dispatchEvent(ev); if (ev.defaultPrevented) e.preventDefault(); });
  var ck = bar.querySelector("#sbCookies");
  if (ck) ck.addEventListener("click", function () { toggle(false); if (window.MLPConsent) window.MLPConsent.open(); });
  var contact = bar.querySelector("#sbContact");
  if (contact) contact.addEventListener("click", function () {
    toggle(false);
    var ev = new CustomEvent("sb:contact", { cancelable: true }); window.dispatchEvent(ev);
    if (!ev.defaultPrevented) location.href = "./#contact";   // pages without a contact dialog
  });
  if (window.MLPTextSize) window.MLPTextSize.set(window.MLPTextSize.get(), true);

  // Language: only Bangla and English.
  // Default: Bangladesh (time zone / browser language / saved profile country) → Bangla, everyone else → English.
  // The visitor's own choice always wins. Translation is done by Google Website Translator (Bangla→English or English→Bangla).
  var L = { cur: "bn" };
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guess() {
    var manual = load("mlp_lang_manual");
    if (manual === "bn" || manual === "en") return manual;
    var cc = load("mlp_country");
    if (cc) return cc === "BD" ? "bn" : "en";
    var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    var nav = (navigator.language || "").toLowerCase();
    return tz === "Asia/Dhaka" || nav.indexOf("bn") === 0 ? "bn" : "en";
  }
  function setCookie(lang) {
    var v = (lang === "en" ? "/bn/en" : "/en/bn"), host = location.hostname;   // explicit source/target is more reliable than "auto"
    document.cookie = "googtrans=" + v + ";path=/";
    if (host.indexOf(".") > -1) document.cookie = "googtrans=" + v + ";path=/;domain=." + host;
  }
  L.cur = guess();
  // These pages are written in Bangla, so no translation is needed (or loaded) in Bangla mode.
  var noTranslate = L.cur === "bn" && ["index", "privacy", "terms", "404"].indexOf(page) > -1;
  if (noTranslate) { var past = "=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT"; document.cookie = "googtrans" + past; document.cookie = "googtrans" + past + ";domain=." + location.hostname; }
  else setCookie(L.cur);
  document.documentElement.setAttribute("lang", L.cur);
  Array.prototype.forEach.call(bar.querySelectorAll("[data-lang]"), function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === L.cur));
    b.addEventListener("click", function () {
      if (b.dataset.lang === L.cur) return;
      store("mlp_lang_manual", b.dataset.lang); setCookie(b.dataset.lang); location.reload();
    });
  });
  // In Bangla mode the translator runs English→Bangla; Bangla blocks (lang="bn") must be left alone or numbers/text get mangled.
  if (!noTranslate && L.cur === "bn") Array.prototype.forEach.call(document.querySelectorAll('[lang="bn"]'), function (e) { e.setAttribute("translate", "no"); });
  // Called by app.js once the signed-in user's country is known (BD → Bangla, others → English) unless they chose a language themselves.
  window.MLPLang = {
    get: function () { return L.cur; },
    autoFromCountry: function (cc) {
      store("mlp_country", cc);
      if (load("mlp_lang_manual")) return;
      var want = cc === "BD" ? "bn" : "en";
      var done = false; try { done = !!sessionStorage.getItem("mlp_lang_reloaded"); } catch (e) {}
      if (want !== L.cur && !done) {
        try { sessionStorage.setItem("mlp_lang_reloaded", "1"); } catch (e) {}
        setCookie(want); location.reload();
      }
    }
  };
  window.gtInit = function () {
    try { new google.translate.TranslateElement({ pageLanguage: L.cur === "en" ? "bn" : "en", includedLanguages: "bn,en", autoDisplay: false }, "google_translate_element"); }
    catch (e) { console.warn("translate:", e.message); }
  };
  if (!noTranslate) {
    var gt = document.createElement("script");
    gt.src = "https://translate.google.com/translate_a/element.js?cb=gtInit"; gt.async = true;
    document.head.appendChild(gt);
  }
})();
