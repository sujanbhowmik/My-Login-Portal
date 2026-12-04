// Google Analytics 4 — loads only after the visitor consents to analytics (see consent.js).
// Measurement ID comes from firebase-config.js (measurementId, "G-XXXXXXXXXX").
import { firebaseConfig } from "./firebase-config.js";

const ID = firebaseConfig.measurementId;
let started = false;
function start() {
  if (started || !/^G-[A-Z0-9]{6,12}$/.test(ID || "")) return;
  if (!window.MLPConsent?.get()?.analytics) return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", ID, { anonymize_ip: true, send_page_view: true });
  const s = document.createElement("script"); s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.appendChild(s);
}
start();
window.addEventListener("mlp:consent", start);
