// Home page (no login): banners and Recommended websites; every other feature is a heading that opens the sign-up dialog.
import { activateAppCheck } from "./appcheck.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { setupAdsense } from "./adsense.js";
import { startUpdates } from "./updates-bar.js";
import { startTutorials } from "./tutorials.js";
import { startPublicReviews } from "./reviews.js";
import { startNewsTicker } from "./news-ticker.js";
import { loadHomeShowcase } from "./public-showcase.js";
import { normalizeBilling, bn } from "./billing.js";

setupAdsense();
startNewsTicker();
startUpdates();
startTutorials(true);
startPublicReviews();
loadHomeShowcase().catch(e => console.warn("showcase:", e.message));

// The sign-up dialog shows the trial and price the admin has set.
const dlg = document.getElementById("trialDialog");
const $ = id => document.getElementById(id);
function showTerms(b) {
  $("trialTerms").classList.toggle("hidden", !b.enabled);
  $("trialTitle").textContent = b.enabled ? `🎁 ${bn(b.trialDays)} দিনের ফ্রি ট্রায়াল` : "লগইন বা একাউন্ট";
  $("trialDays").textContent = bn(b.trialDays);
  const ad = $("aboutDays"); if (ad) ad.textContent = bn(b.trialDays);
  $("trialPrice").textContent = `৳${bn(b.price)}`;
  $("trialBkash").textContent = bn(b.bkash);
}
showTerms(normalizeBilling({ enabled: false }));
const pubApp = initializeApp(firebaseConfig);
await activateAppCheck(pubApp);
getDoc(doc(getFirestore(pubApp), "config", "billing"))
  .then(s => { const b = normalizeBilling(s.exists() ? s.data() : {}); showTerms(b); startVisitorFlash(b); })
  .catch(e => console.warn("billing:", e.message));
document.querySelectorAll("[data-trial]").forEach(b => b.addEventListener("click", () => dlg.showModal()));
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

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
const openContact = () => { if (!cd.open) cd.showModal(); loadContact(); };
window.addEventListener("sb:contact", e => { e.preventDefault(); openContact(); });
window.addEventListener("sb:login", e => { e.preventDefault(); dlg.showModal(); });
if (location.hash === "#contact") openContact();
cd.addEventListener("click", e => { if (e.target === cd) cd.close(); });

// Visitors without an account: a while after they start scrolling, offer the free trial / subscription (once a day at most).
function startVisitorFlash(b) {
  try {
    if (!b.enabled) return;
    if (localStorage.getItem("mlp_signed_in") === "1") return;
    if (Date.now() - (+localStorage.getItem("mlp_vf") || 0) < 864e5) return;
  } catch (e) {}
  $("visitDays").textContent = $("visitDays2").textContent = bn(b.trialDays);
  const vd = $("visitDialog"); let timer = 0;
  const done = () => { try { localStorage.setItem("mlp_vf", String(Date.now())); } catch (e) {} };
  vd.addEventListener("close", done);
  vd.addEventListener("click", e => { if (e.target === vd) vd.close(); });
  const onScroll = () => {
    if (window.scrollY < 250 || timer) return;
    window.removeEventListener("scroll", onScroll);
    timer = setTimeout(() => { if (!document.querySelector("dialog[open]")) vd.showModal(); }, 8000);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
}
