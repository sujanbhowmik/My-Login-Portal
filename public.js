// Public page (no login): emergency numbers, district services, TV/newspaper lists, news ticker.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { startNewsTicker } from "./news-ticker.js";
import { renderEmergencyContacts } from "./emergency-contacts.js";
import { setupHospitals } from "./hospitals.js";
import { renderNewspapers } from "./newspapers.js";
import { setupAdsense } from "./adsense.js";
import { loadHomeShowcase } from "./public-showcase.js";
import { normalizeBilling, bn } from "./billing.js";

startNewsTicker();
renderEmergencyContacts();
setupHospitals();
renderNewspapers();
setupAdsense();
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
