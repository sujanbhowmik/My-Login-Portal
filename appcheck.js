import { APPCHECK_SITE_KEY } from "./appcheck-config.js";
export async function activateAppCheck(app) {
  if (!/^[\w-]{20,}$/.test(APPCHECK_SITE_KEY || "")) return;
  try {
    const m = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js");
    m.initializeAppCheck(app, { provider: new m.ReCaptchaV3Provider(APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.warn("App Check:", e.message); }
}
