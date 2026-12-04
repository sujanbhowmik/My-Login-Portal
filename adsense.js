// Loads Google AdSense and fills the .ad-slot[data-slot] placeholders, only when adsense-config.js is filled in.
import { ADSENSE } from "./adsense-config.js";

const ID_RE = /^ca-pub-\d{10,20}$/;
let loaded = false;

let waiting = false;
export function setupAdsense() {
  const id = ADSENSE.publisherId;
  // Ads only after the visitor accepted ads cookies (consent.js).
  if (window.MLPConsent && !window.MLPConsent.get()?.ads) {
    if (!waiting) { waiting = true; window.addEventListener("mlp:consent", () => { if (window.MLPConsent.get()?.ads) setupAdsense(); }); }
    return;
  }
  const slots = [...document.querySelectorAll(".ad-slot[data-slot]")];
  if (!ID_RE.test(id)) return;                       // not configured: slots stay hidden
  if (!loaded) {
    loaded = true;
    const s = document.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${id}`;
    document.head.append(s);
  }
  slots.forEach(box => {
    const slot = ADSENSE.slots[box.dataset.slot];
    if (!/^\d{6,15}$/.test(slot || "") || box.dataset.ready) return;
    box.dataset.ready = "1";
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle"; ins.style.display = "block";
    ins.dataset.adClient = id; ins.dataset.adSlot = slot;
    ins.dataset.adFormat = "auto"; ins.dataset.fullWidthResponsive = "true";
    box.append(ins);
    box.classList.remove("hidden");
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { console.warn("AdSense:", e.message); }
  });
}
