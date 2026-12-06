// install.html: shows the right install instructions for this phone.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var btn = $("installBtn"), txt = $("nowText");
  function refresh() {
    var I = window.MLPInstall;
    if (I.standalone()) { txt.textContent = "✅ আপনি ইতিমধ্যে অ্যাপ হিসেবে ব্যবহার করছেন।"; txt.className = "ok"; btn.classList.add("hidden"); return; }
    if (I.prompt) { txt.textContent = "নিচের বোতাম চাপলেই ইনস্টল হবে।"; btn.classList.remove("hidden"); return; }
    if (I.ios()) { txt.textContent = "iPhone/iPad-এ নিচের \"Safari\" নিয়ম অনুসরণ করুন (শেয়ার → Add to Home Screen)।"; btn.classList.add("hidden"); return; }
    txt.textContent = "বোতাম না এলে Chrome মেনু (⋮) → Install app চাপুন (Add to Home screen নয়)।"; btn.classList.add("hidden");
  }
  btn.addEventListener("click", function () { window.MLPInstall.install().then(function (ok) { if (ok) { txt.textContent = "✅ ইনস্টল হচ্ছে…"; btn.classList.add("hidden"); } }); });
  document.addEventListener("mlp-installable", refresh); document.addEventListener("mlp-installed", refresh);
  window.addEventListener("load", function () { setTimeout(refresh, 400); });
  $("copyBtn").addEventListener("click", function () {
    var u = $("appUrl").value;
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { $("copyBtn").textContent = "কপি হয়েছে"; }).catch(function () { $("appUrl").select(); });
  });
  if (navigator.share) { $("shareBtn").classList.remove("hidden"); $("shareBtn").addEventListener("click", function () { navigator.share({ title: "My Portal", url: $("appUrl").value }).catch(function () {}); }); }
  // Separate Android / iPhone buttons: Android installs directly when Chrome allows it, otherwise shows the steps.
  $("goAndroid").addEventListener("click", function (e) {
    if (window.MLPInstall.prompt) { e.preventDefault(); btn.click(); }
  });
  refresh();
})();
