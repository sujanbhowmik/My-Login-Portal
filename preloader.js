// Splash / preloader: logo + footer information, shown while the page loads.
(function () {
  var seen = false;
  try { seen = sessionStorage.getItem("mlp_splash") === "1"; sessionStorage.setItem("mlp_splash", "1"); } catch (e) {}
  var minMs = seen ? 350 : 1400, started = Date.now();
  var st = document.createElement("style");
  st.textContent = "#preloader{position:fixed;inset:0;z-index:3000;background:linear-gradient(160deg,#101828,#1e2a5a);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:'Anek Bangla','Hind Siliguri','DM Sans',system-ui,sans-serif;transition:opacity .5s ease,visibility .5s}"
    + "#preloader.done{opacity:0;visibility:hidden}#preloader img{width:104px;height:104px;border-radius:26px;box-shadow:0 18px 50px -10px rgba(0,0,0,.55);animation:plPulse 1.6s ease-in-out infinite}"
    + "#preloader h1{margin:0;font-size:28px;font-weight:800;letter-spacing:.3px}#preloader p{margin:0;color:#b9c3e6;font-size:14px;text-align:center;padding:0 24px}"
    + ".pl-bar{width:160px;height:4px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}.pl-bar i{display:block;height:100%;width:40%;background:#8ea0ff;border-radius:4px;animation:plBar 1.1s ease-in-out infinite}"
    + "#preloader footer{position:absolute;bottom:22px;left:0;right:0;text-align:center;color:#9aa6cf;font-size:12.5px;line-height:1.6;padding:0 16px}"
    + "@keyframes plPulse{50%{transform:scale(1.06)}}@keyframes plBar{0%{margin-left:-40%}100%{margin-left:100%}}"
    + "@media(prefers-reduced-motion:reduce){#preloader img,.pl-bar i{animation:none}}";
  document.head.appendChild(st);
  var el = document.createElement("div");
  el.id = "preloader"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); el.setAttribute("translate", "no");
  el.innerHTML = '<img src="./assets/logo.svg" alt="My Portal" width="104" height="104">'
    + '<h1>My Portal</h1><p>বাংলাদেশের জরুরি সেবা, টিভি, সংবাদপত্র ও ভ্রমণ তথ্য — এক জায়গায়</p>'
    + '<div class="pl-bar" aria-hidden="true"><i></i></div>'
    + '<footer>© 2026 My Portal<br>All rights reserved by Creative71 (Sister Concern of Raindrop Group)</footer>';
  document.documentElement.appendChild(el);
  function hide() { el.classList.add("done"); setTimeout(function () { el.remove(); }, 700); }
  function ready() { setTimeout(hide, Math.max(0, minMs - (Date.now() - started))); }
  if (document.readyState === "complete") ready(); else window.addEventListener("load", ready);
  setTimeout(hide, 6000);   // never block the page longer than this
})();
