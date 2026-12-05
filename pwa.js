// Makes the site installable as an app (Android: Chrome "Install app"; iPhone/iPad: Safari "Add to Home Screen").
(function () {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("./sw.js").catch(function () {}); });
  }
  window.MLPInstall = {
    prompt: null,
    standalone: function () { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; },
    ios: function () { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); },
    install: function () {
      var p = window.MLPInstall.prompt; if (!p) return Promise.resolve(false);
      window.MLPInstall.prompt = null; p.prompt();
      return p.userChoice.then(function (c) { return c.outcome === "accepted"; });
    }
  };
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); window.MLPInstall.prompt = e; document.dispatchEvent(new Event("mlp-installable"));
  });
  window.addEventListener("appinstalled", function () { window.MLPInstall.prompt = null; document.dispatchEvent(new Event("mlp-installed")); });
})();
