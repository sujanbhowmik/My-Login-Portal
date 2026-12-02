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
