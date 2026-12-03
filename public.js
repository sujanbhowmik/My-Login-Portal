// Home page (no login): banners and Recommended websites; every other feature is a heading that opens the sign-up dialog.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { setupAdsense } from "./adsense.js";
import { startNewsTicker } from "./news-ticker.js";
import { loadHomeShowcase } from "./public-showcase.js";
import { normalizeBilling, bn } from "./billing.js";

setupAdsense();
startNewsTicker();
loadHomeShowcase().catch(e => console.warn("showcase:", e.message));

// The sign-up dialog shows the trial and price the admin has set.
const dlg = document.getElementById("trialDialog");
const $ = id => document.getElementById(id);
function showTerms(b) {
  $("trialTerms").classList.toggle("hidden", !b.enabled);
  $("trialTitle").textContent = b.enabled ? `🎁 ${bn(b.trialDays)} দিনের ফ্রি ট্রায়াল` : "লগইন বা একাউন্ট";
  $("trialDays").textContent = bn(b.trialDays);
  $("trialPrice").textContent = `৳${bn(b.price)}`;
  $("trialBkash").textContent = bn(b.bkash);
}
showTerms(normalizeBilling({ enabled: false }));
getDoc(doc(getFirestore(initializeApp(firebaseConfig)), "config", "billing"))
  .then(s => showTerms(normalizeBilling(s.exists() ? s.data() : {})))
  .catch(e => console.warn("billing:", e.message));
document.querySelectorAll("[data-trial]").forEach(b => b.addEventListener("click", () => dlg.showModal()));
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

// Language: Google Website Translator (any language). The page is written in Bangla.
window.gtInit = () => {
  try { new google.translate.TranslateElement({ pageLanguage: "bn", layout: google.translate.TranslateElement.InlineLayout.SIMPLE, autoDisplay: false }, "gtranslate"); }
  catch (e) { console.warn("translate:", e.message); }
};
const gt = document.createElement("script");
gt.src = "https://translate.google.com/translate_a/element.js?cb=gtInit"; gt.async = true;
document.head.append(gt);

// Contact admin: email / WhatsApp from the admin's contact settings (messages can be typed after login).
const cd = document.getElementById("contactDialog");
let contactLoaded = false;
async function loadContact() {
  if (contactLoaded) return; contactLoaded = true;
  const box = document.getElementById("contactLinks");
  try {
    const { getFirestore, doc, getDoc } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js");
    const { getApps, initializeApp } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js");
    const snap = await getDoc(doc(getFirestore(getApps()[0] || initializeApp(firebaseConfig)), "config", "contact"));
    const d = snap.exists() ? snap.data() : {};
    box.innerHTML = "";
    const email = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(d.email || "") ? d.email : "";
    const wa = String(d.whatsapp || "").replace(/\D/g, "");
    if (email) { const a = document.createElement("a"); a.className = "trial-primary"; a.href = `mailto:${email}`; a.textContent = "✉ ইমেইল করুন"; box.append(a); }
    if (wa.length >= 8) { const a = document.createElement("a"); a.className = "trial-secondary"; a.href = `https://wa.me/${wa}`; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "💬 WhatsApp"; box.append(a); }
    document.getElementById("contactNone").classList.toggle("hidden", box.children.length > 0);
  } catch (e) { box.innerHTML = ""; document.getElementById("contactNone").classList.remove("hidden"); contactLoaded = false; }
}
document.getElementById("contactOpen").addEventListener("click", () => { cd.showModal(); loadContact(); });
cd.addEventListener("click", e => { if (e.target === cd) cd.close(); });
