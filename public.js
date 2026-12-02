// Public page (no login): emergency numbers, district services, TV/newspaper lists, news ticker.
import { startNewsTicker } from "./news-ticker.js";
import { renderEmergencyContacts } from "./emergency-contacts.js";
import { setupHospitals } from "./hospitals.js";
import { renderNewspapers } from "./newspapers.js";
import { setupAdsense } from "./adsense.js";

startNewsTicker();
renderEmergencyContacts();
setupHospitals();
renderNewspapers();
setupAdsense();

import { BILLING } from "./billing-config.js";
const dlg = document.getElementById("trialDialog");
if (BILLING.price) document.getElementById("trialPrice").textContent = ` (${BILLING.price})`;
document.querySelectorAll("[data-trial]").forEach(b => b.addEventListener("click", () => dlg.showModal()));
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
