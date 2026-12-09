// My Login Portal - Firebase modular browser SDK
// 1) Copy your Firebase web-app config into firebase-config.js.
// 2) Enable Google + Email/Password providers and create a Firestore database.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence,
  signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, verifyBeforeUpdateEmail,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, addDoc, getDocs, updateDoc, deleteDoc,
  query, orderBy, where, serverTimestamp, setDoc, getDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { startUpdates } from "./updates-bar.js";
import { startTutorials } from "./tutorials.js";
import { maybeAskReview } from "./reviews.js";
import { startNewsTicker, stopNewsTicker, setNewsCountry } from "./news-ticker.js";
import { mountProfileFields } from "./profile.js";
import { activateAppCheck } from "./appcheck.js";
import { addHoneypot, isBot, waitLeft, touch } from "./antispam.js";
import { renderEmergencyContacts } from "./emergency-contacts.js";
import { validUrl } from "./url-helper.js";
import { renderNewspapers } from "./newspapers.js";
import { setupVideoDownloader } from "./video-download.js";
import { setupHospitals, setupTravel } from "./hospitals.js";
import { setupAdsense } from "./adsense.js";
import { accessState, normalizeBilling, bn } from "./billing.js";

const app = initializeApp(firebaseConfig);
await activateAppCheck(app);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
await setPersistence(auth, browserLocalPersistence);

const $ = (id) => document.getElementById(id);
let currentUser = null;
let sites = [];
let presets = [];
let ads = [];
let authMode = "signin";
let signupFields = null;
let pendingProfile = null;   // WhatsApp + location typed at signup, saved with the first profile write
let myProfile = null;
let toastTimer = null;
let settings = { footerText: "© 2026 My Portal" };
let contactInfo = null;
let logoData = localStorage.getItem("mlp_custom_logo") || "./assets/default-icon.svg";

function toast(message, type = "success") {
  const el = $("toast");
  el.textContent = message;
  el.className = `toast show ${type === "error" ? "error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.className = "toast", 3600);
}
function friendlyError(error) {
  const map = {
    "auth/email-already-in-use": "This email is already registered. Try signing in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account found for this email.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/popup-closed-by-user": "Google sign-in was closed before completion.",
    "auth/popup-blocked": "Your browser blocked the sign-in popup. Allow popups and try again.",
    "auth/requires-recent-login": "For security, sign out and sign in again, then retry.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase Authentication.",
    "permission-denied": "Firestore denied access. Publish firestore.rules in Firebase Console → Firestore → Rules.",
    "not-found": "Firestore database not found. Create it in Firebase Console → Firestore Database.",
    "failed-precondition": "Firestore is not set up yet. Create the database in Firebase Console.",
    "unavailable": "The service is temporarily unavailable. Check your connection and try again."
  };
  return map[error?.code] || error?.message || "Something went wrong. Please try again.";
}
function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  $("authTitle").textContent = signup ? "Create your account" : "Welcome back";
  $("authDescription").textContent = signup ? "Create a secure account to get started." : "Sign in to open your personal website dashboard.";
  $("emailSubmitBtn").textContent = signup ? "Create account" : "Sign in";
  $("authSwitchText").textContent = signup ? "Already registered?" : "New here?";
  $("authSwitchBtn").textContent = signup ? "Sign in" : "Create account";
  $("authPassword").autocomplete = signup ? "new-password" : "current-password";
  $("signupExtra").classList.toggle("hidden", !signup);
  if (signup && !signupFields) {
    signupFields = mountProfileFields($("signupExtra"), "su");
    signupFields.autodetect();
  }
}
function applyBranding() {
  $("authLogo").src = logoData;
  $("sideLogo").src = logoData;
  $("settingsLogoPreview").src = logoData;
  $("footerLabel").textContent = settings.footerText || "© 2026 My Portal · All rights reserved by Creative71 (Sister Concern of Raindrop Group)";
}
function switchView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  $(`view-${view}`).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  $("pageHeading").textContent = ({home:"Dashboard",websites:"My websites",settings:"Settings"})[view] || "Dashboard";
  $("sidebar").classList.remove("open");
  if (view === "websites") renderSites();
  if (view === "settings") fillSettings();
}
function showApp(user) {
  document.body.classList.add("signed-in");
  startNewsTicker();
  startUpdates();
  startTutorials();
  renderEmergencyContacts();
  setupHospitals();
  setupTravel();
  setupAdsense();
  renderNewspapers();
  setupVideoDownloader();
  $("authScreen").classList.add("hidden");
  $("appShell").classList.remove("hidden");
  const name = user.displayName || (user.email || "User").split("@")[0];
  $("welcomeName").textContent = name.split(" ")[0];
  $("sideUserName").textContent = name;
  $("sideUserEmail").textContent = user.email || "Google account";
  $("settingsCurrentEmail").textContent = user.email || "—";
  $("resetEmail").value = user.email || "";
  $("userAvatar").textContent = (name[0] || "U").toUpperCase();
  applyBranding();
  switchView("home");
}
function hideApp() {
  document.body.classList.remove("signed-in");
  $("paywall").classList.add("hidden");
  stopNewsTicker();
  $("appShell").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
  $("contactModal").classList.add("hidden");
  $("profileModal").classList.add("hidden");
  $("siteModal").classList.add("hidden");
  sites = [];
  presets = [];
  ads = [];
  adStop();
  $("adTrack").innerHTML = "";
  $("adDots").innerHTML = "";
  $("adSection").classList.add("hidden");
  $("homePresetGrid").innerHTML = "";
  $("allPresetGrid").innerHTML = "";
  $("homeSiteGrid").innerHTML = "";
  $("allSiteGrid").innerHTML = "";
}
function sitesRef() { return collection(db, "users", currentUser.uid, "sites"); }
async function loadSettings() {
  const ref = doc(db, "users", currentUser.uid, "private", "settings");
  const snap = await getDoc(ref);
  settings = snap.exists() ? { ...settings, ...snap.data() } : settings;
  $("footerText").value = settings.footerText || "";
  if (settings.textSize) window.MLPTextSize?.set(settings.textSize, true);
  applyBranding();
}
async function loadSites() {
  const q = query(sitesRef(), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  sites = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderSites();
}
// Ad banners set by the admin (up to 10, shown as a slider above the recommended websites).
function adImageSrc(ad) {
  if (typeof ad.imageData === "string" && ad.imageData.startsWith("data:image/")) return ad.imageData;
  if (isWebUrl(ad.imageUrl)) return ad.imageUrl;
  return "";
}
async function loadAds() {
  const snap = await getDocs(collection(db, "ads"));
  const slotNo = id => parseInt(String(id).replace("slot", ""), 10) || 99;
  ads = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(a => a.active !== false && adImageSrc(a))
    .sort((a, b) => slotNo(a.id) - slotNo(b.id))
    .slice(0, 10);
  renderAds();
}

// ---- Banner slider: 3 banners visible, slides when there are more than 3 ----
const AD_VISIBLE = 3;
const AD_INTERVAL = 4000;
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let adTimer = null, adPaused = false, adResume = null;
function renderAds() {
  const box = $("adSection"), track = $("adTrack"), dots = $("adDots");
  track.innerHTML = ""; dots.innerHTML = "";
  ads.forEach((ad, i) => {
    const link = isWebUrl(ad.link);
    const el = document.createElement(link ? "a" : "div");
    el.className = "ad-banner";
    el.setAttribute("role", "group");
    el.setAttribute("aria-roledescription", "slide");
    el.setAttribute("aria-label", `${i + 1} of ${ads.length}`);
    if (link) { el.href = ad.link; el.target = "_blank"; el.rel = "noopener noreferrer sponsored"; }
    const img = document.createElement("img");
    img.src = adImageSrc(ad); img.alt = ad.title || "Advertisement"; img.loading = i < AD_VISIBLE ? "eager" : "lazy";
    img.onerror = () => { el.remove(); };
    const tag = document.createElement("span"); tag.className = "ad-tag"; tag.textContent = "Ad";
    el.append(img, tag);
    track.append(el);
  });
  const sliding = ads.length > AD_VISIBLE;
  box.style.setProperty("--ad-count", Math.min(AD_VISIBLE, Math.max(1, ads.length)));
  box.classList.toggle("is-sliding", sliding);
  box.classList.toggle("hidden", ads.length === 0);
  if (sliding) {
    for (let i = 0; i <= ads.length - AD_VISIBLE; i++) {
      const dot = document.createElement("button");
      dot.type = "button"; dot.className = "ad-dot"; dot.setAttribute("aria-label", `Go to banner ${i + 1}`);
      dot.addEventListener("click", () => { adGoTo(i); adRestart(); });
      dots.append(dot);
    }
  }
  track.scrollLeft = 0;
  adUpdateDots();
  adRestart();
}
function adStep() {
  const track = $("adTrack"), first = track.children[0];
  if (!first) return 0;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  return first.getBoundingClientRect().width + gap;
}
function adIndex() { const s = adStep(); return s ? Math.round($("adTrack").scrollLeft / s) : 0; }
function adMax() { return Math.max(0, $("adTrack").children.length - AD_VISIBLE); }
function adGoTo(i) {
  const max = adMax();
  if (i > max) i = 0;
  if (i < 0) i = max;
  $("adTrack").scrollTo({ left: i * adStep(), behavior: reduceMotion ? "auto" : "smooth" });
}
function adUpdateDots() {
  const i = adIndex();
  [...$("adDots").children].forEach((d, n) => { d.classList.toggle("active", n === i); d.setAttribute("aria-current", n === i ? "true" : "false"); });
}
function adStop() { clearInterval(adTimer); adTimer = null; }
function adRestart() {
  adStop();
  if (reduceMotion || ads.length <= AD_VISIBLE) return;
  adTimer = setInterval(() => { if (!adPaused && !document.hidden) adGoTo(adIndex() + 1); }, AD_INTERVAL);
}
function adPause(ms) {
  adPaused = true; clearTimeout(adResume);
  if (ms) adResume = setTimeout(() => { adPaused = false; }, ms);
}
(function setupAdSlider() {
  const box = $("adSection"), track = $("adTrack");
  $("adPrev").addEventListener("click", () => { adGoTo(adIndex() - 1); adRestart(); });
  $("adNext").addEventListener("click", () => { adGoTo(adIndex() + 1); adRestart(); });
  let raf = 0;
  track.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(adUpdateDots); }, { passive: true });
  box.addEventListener("mouseenter", () => adPause());
  box.addEventListener("mouseleave", () => { adPaused = false; });
  box.addEventListener("focusin", () => adPause());
  box.addEventListener("focusout", () => { adPaused = false; });
  track.addEventListener("touchstart", () => adPause(6000), { passive: true });
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => adGoTo(adIndex())); });
})();

// Websites added by the admin for every user (read-only for users).
async function loadPresets() {
  const snap = await getDocs(collection(db, "presetSites"));
  presets = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(s => isWebUrl(s.url))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(String(b.name)));
  renderSites();
}
function faviconFor(url) {
  return `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(url)}&sz=128`;
}
function safeHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}
function isWebUrl(url) { return /^https?:\/\//i.test(String(url || "")); }
// Compact tile for admin-recommended websites: logo, name and a View button only.
function presetCard(site) {
  const card = document.createElement("article");
  card.className = "preset-tile";
  const img = document.createElement("img"); img.className = "preset-tile-logo"; img.alt = ""; img.loading = "lazy";
  img.src = site.iconUrl || faviconFor(site.url);
  img.onerror = () => { img.src = "./assets/default-icon.svg"; };
  const name = document.createElement("div"); name.className = "preset-tile-name"; name.textContent = site.name; name.title = site.name;
  const view = document.createElement("a"); view.className = "preset-tile-btn";
  view.href = isWebUrl(site.url) ? site.url : "#"; view.target = "_blank"; view.rel = "noopener noreferrer";
  view.setAttribute("aria-label", `View ${site.name}`);
  const label = document.createElement("span"); label.textContent = "View";
  const arrow = document.createElement("span"); arrow.className = "preset-tile-arrow"; arrow.setAttribute("aria-hidden", "true"); arrow.textContent = "↗";
  view.append(label, arrow);
  const logoWrap = document.createElement("div"); logoWrap.className = "preset-tile-logo-wrap"; logoWrap.append(img);
  card.append(logoWrap, name, view);
  return card;
}
function siteCard(site, preset = false) {
  const card = document.createElement("article");
  card.className = preset ? "site-card preset-card" : "site-card";
  const top = document.createElement("div"); top.className = "site-card-top";
  const img = document.createElement("img"); img.className = "site-favicon"; img.alt = ""; img.loading = "lazy";
  img.src = site.iconUrl || faviconFor(site.url);
  img.onerror = () => { img.src = "./assets/default-icon.svg"; };
  const info = document.createElement("div"); info.style.minWidth = "0";
  const name = document.createElement("div"); name.className = "site-name"; name.textContent = site.name;
  const domain = document.createElement("div"); domain.className = "site-domain"; domain.textContent = safeHost(site.url);
  info.append(name, domain); top.append(img, info);
  if (preset) { const badge = document.createElement("span"); badge.className = "preset-badge"; badge.textContent = "★ Admin"; badge.title = "Added by the portal admin"; top.append(badge); }
  const note = document.createElement("div"); note.className = "site-note"; note.textContent = site.note || "Website login shortcut";
  const actions = document.createElement("div"); actions.className = "site-actions";
  const open = document.createElement("a"); open.className = "open-site"; open.href = isWebUrl(site.url) ? site.url : "#"; open.target = "_blank"; open.rel = "noopener noreferrer"; open.textContent = "Open website ↗";
  if (preset) { actions.append(open); card.append(top, note, actions); return card; }
  const edit = document.createElement("button"); edit.className = "small-action"; edit.type = "button"; edit.title = "Edit website"; edit.textContent = "✎"; edit.addEventListener("click", () => openSiteModal(site));
  const del = document.createElement("button"); del.className = "small-action"; del.type = "button"; del.title = "Delete website"; del.textContent = "⌫"; del.addEventListener("click", () => removeSite(site));
  actions.append(open, edit, del);
  card.append(top, note, actions);
  return card;
}
function renderSites() {
  const search = ($("siteSearch")?.value || "").trim().toLowerCase();
  const filtered = sites.filter(s => `${s.name} ${s.url} ${s.note || ""}`.toLowerCase().includes(search));
  $("siteCount").textContent = sites.length;
  $("homeSiteGrid").innerHTML = "";
  $("allSiteGrid").innerHTML = "";
  sites.slice(0, 6).forEach(s => $("homeSiteGrid").append(siteCard(s)));
  filtered.forEach(s => $("allSiteGrid").append(siteCard(s)));
  $("homeEmpty").classList.toggle("hidden", sites.length > 0);
  $("listEmpty").classList.toggle("hidden", filtered.length > 0);
  const presetMatches = presets.filter(s => `${s.name} ${s.url} ${s.note || ""}`.toLowerCase().includes(search));
  $("homePresetGrid").innerHTML = "";
  $("allPresetGrid").innerHTML = "";
  presets.forEach(s => $("homePresetGrid").append(presetCard(s)));
  presetMatches.forEach(s => $("allPresetGrid").append(presetCard(s)));
  $("homePresetSection").classList.toggle("hidden", presets.length === 0);
  $("listPresetSection").classList.toggle("hidden", presetMatches.length === 0);
  $("ownSitesHeading").classList.toggle("hidden", presetMatches.length === 0 || filtered.length === 0);
  $("listEmpty").classList.toggle("hidden", filtered.length > 0 || (search === "" && presets.length > 0) || presetMatches.length > 0);
  $("resultCount").textContent = `${filtered.length} website${filtered.length === 1 ? "" : "s"}${presetMatches.length ? ` + ${presetMatches.length} recommended` : ""}`;
}
function openSiteModal(site = null) {
  $("siteForm").reset();
  $("editSiteId").value = site?.id || "";
  $("modalTitle").textContent = site ? "Edit website" : "Add a website";
  $("saveSiteBtn").textContent = site ? "Update website" : "Save website";
  if (site) { $("siteName").value = site.name; $("siteUrl").value = site.url; $("siteNote").value = site.note || ""; }
  $("siteModal").classList.remove("hidden");
  $("siteName").focus();
}
function closeSiteModal() { $("siteModal").classList.add("hidden"); }
async function removeSite(site) {
  if (!confirm(`Delete "${site.name}" from your portal?`)) return;
  try {
    await deleteDoc(doc(db, "users", currentUser.uid, "sites", site.id));
    sites = sites.filter(s => s.id !== site.id);
    renderSites(); toast("Website deleted.");
  } catch (e) { toast(friendlyError(e), "error"); }
}
function fillSettings() {
  $("settingsCurrentEmail").textContent = currentUser.email || "—";
  $("resetEmail").value = currentUser.email || "";
  $("footerText").value = settings.footerText || "";
  $("settingsLogoPreview").src = logoData;
}
// ---- Text size (saved per browser by textsize.js, and to the account here) ----
window.addEventListener("mlp:textsize", async e => {
  const labels = { small: "Small", medium: "Medium", large: "Large" };
  toast(`Text size: ${labels[e.detail] || e.detail}`);
  if (!currentUser) return;
  settings.textSize = e.detail;
  try { await setDoc(doc(db, "users", currentUser.uid, "private", "settings"), { textSize: e.detail }, { merge: true }); }
  catch (err) { console.warn("Could not save text size:", err); }
});

// ---- Contact admin ----
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
async function loadContactInfo() {
  try {
    const snap = await getDoc(doc(db, "config", "contact"));
    contactInfo = snap.exists() ? snap.data() : null;
  } catch (e) { contactInfo = null; console.warn("Contact info unavailable:", e); }
  renderContactLinks();
}
function renderContactLinks() {
  const email = String(contactInfo?.email || "").trim();
  const wa = String(contactInfo?.whatsapp || "").replace(/\D/g, "");
  const hasEmail = EMAIL_RE.test(email);
  const hasWa = wa.length >= 8;
  $("contactEmailLink").classList.toggle("hidden", !hasEmail);
  $("contactWhatsappLink").classList.toggle("hidden", !hasWa);
  $("contactDirect").classList.toggle("hidden", !hasEmail && !hasWa);
  if (hasEmail) $("contactEmailLink").href = `mailto:${email}?subject=${encodeURIComponent("My Portal - Support")}`;
  if (hasWa) $("contactWhatsappLink").href = `https://wa.me/${wa}`;
}
function toDate(v) { return v && typeof v.toDate === "function" ? v.toDate() : null; }
async function loadMyMessages() {
  const box = $("myMessages");
  try {
    const snap = await getDocs(query(collection(db, "messages"), where("uid", "==", currentUser.uid)));
    const list = snap.docs.map(d => d.data())
      .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
      .slice(0, 5);
    box.innerHTML = "";
    if (!list.length) { box.innerHTML = '<p class="muted">No messages yet.</p>'; return; }
    list.forEach(m => {
      const item = document.createElement("div"); item.className = "my-message";
      const top = document.createElement("div"); top.className = "my-message-top";
      const subj = document.createElement("strong"); subj.textContent = m.subject || "(No subject)";
      const status = document.createElement("span");
      status.className = `msg-status ${m.read ? "seen" : ""}`;
      status.textContent = m.read ? "✓ Seen by admin" : "Sent";
      top.append(subj, status);
      const body = document.createElement("p"); body.textContent = m.body;
      const date = document.createElement("small");
      date.textContent = toDate(m.createdAt)?.toLocaleString() || "Just now";
      item.append(top, body, date); box.append(item);
    });
  } catch (e) {
    console.warn(e);
    box.innerHTML = '<p class="muted">Could not load your messages.</p>';
  }
}
function openContactModal() {
  $("contactForm").reset();
  $("sidebar").classList.remove("open");
  $("contactModal").classList.remove("hidden");
  $("contactBody").focus();
  loadMyMessages();
  loadContactInfo();
}
function closeContactModal() { $("contactModal").classList.add("hidden"); }

// Saves a small public profile so the admin panel can count and list users.
// Only these fields are allowed by firestore.rules; no role/admin flag lives here.
async function saveUserProfile(user, extra = null) {
  extra = extra || pendingProfile;
  const provider = user.providerData?.[0]?.providerId === "google.com" ? "google" : "email";
  const joined = user.metadata?.creationTime ? new Date(user.metadata.creationTime) : new Date();
  await setDoc(doc(db, "users", user.uid), {
    email: user.email || "",
    name: user.displayName || "",
    provider,
    emailVerified: !!user.emailVerified,
    joinedAt: joined,
    lastLoginAt: serverTimestamp(),
    ...(extra || {})
  }, { merge: true });
  if (extra) { myProfile = { ...(myProfile || {}), ...extra }; pendingProfile = null; }
}

// Country decides which features are shown (Bangladesh services only for Bangladesh).
function applyCountry(cc) {
  cc = /^[A-Z]{2}$/.test(cc || "") ? cc : "BD";
  document.body.dataset.country = cc;
  setNewsCountry(cc);
  window.MLPLang?.autoFromCountry(cc);
  const a = document.querySelector(".news-attrib");
  if (a && cc !== "BD") { a.href = `https://news.google.com/?hl=en&gl=${cc}&ceid=${cc}:en`; a.title = "Google News"; }
}
// Every account needs a WhatsApp number and location. Google sign-ins and older accounts are asked once.
async function ensureProfile(user) {
  myProfile = null;
  if (pendingProfile) { await saveUserProfile(user); return; }
  let p = null;
  try { const snap = await getDoc(doc(db, "users", user.uid)); p = snap.exists() ? snap.data() : null; } catch (e) { console.warn("profile:", e.message); return; }
  if (p?.whatsapp && p?.countryCode) { myProfile = p; return; }
  $("authScreen").classList.add("hidden");
  const fields = mountProfileFields($("profileFields"), "pf");
  fields.fill(p);
  $("profileModal").classList.remove("hidden");
  fields.autodetect();
  await new Promise(resolve => {
    $("profileForm").onsubmit = async e => {
      e.preventDefault();
      const r = fields.read();
      if (r.error) return toast(r.error, "error");
      $("profileSaveBtn").disabled = true;
      try { await saveUserProfile(user, r.profile); $("profileModal").classList.add("hidden"); resolve(); }
      catch (err) { toast(friendlyError(err), "error"); }
      finally { $("profileSaveBtn").disabled = false; }
    };
  });
}

// ---- Subscription: free trial, then bKash payment approved by the admin ----
let billing = normalizeBilling();
let access = { mode: "free" };

async function loadAccess(user) {
  const [b, sub, adm] = await Promise.allSettled([
    getDoc(doc(db, "config", "billing")),
    getDoc(doc(db, "subscriptions", user.uid)),
    getDoc(doc(db, "admins", user.uid))
  ]);
  billing = normalizeBilling(b.status === "fulfilled" && b.value.exists() ? b.value.data() : {});
  const paidUntil = sub.status === "fulfilled" && sub.value.exists() ? sub.value.data().paidUntil?.toDate?.() : null;
  const isAdmin = adm.status === "fulfilled" && adm.value.exists();
  // If the lookups fail (offline), don't lock people out.
  if (b.status === "rejected") { access = { mode: "free" }; return access; }
  access = accessState({ billing, joinedAt: user.metadata?.creationTime, paidUntil, isAdmin });
  return access;
}
function payStatus(text, type = "") {
  const el = $("payStatus"); el.textContent = text; el.className = `video-status ${type}`; el.classList.toggle("hidden", !text);
}
// Watches the user's submitted payment. The moment the admin approves it, show the success message and open the dashboard.
let payUnsub = null;
function stopPayWatch() { if (payUnsub) { payUnsub(); payUnsub = null; } }
function watchPayment(trx) {
  stopPayWatch();
  payUnsub = onSnapshot(doc(db, "payments", trx), async snap => {
    const st = snap.exists() ? snap.data().status : "";
    if (st === "approved") {
      stopPayWatch();
      $("payForm").classList.add("hidden"); $("payStatus").classList.add("hidden");
      document.querySelector(".pay-cols").classList.add("hidden"); $("payLead").classList.add("hidden");
      $("paySuccess").classList.remove("hidden");
      await new Promise(r => setTimeout(r, 2600));
      $("paywall").classList.add("hidden");
      $("paySuccess").classList.add("hidden"); $("payForm").classList.remove("hidden");
      document.querySelector(".pay-cols").classList.remove("hidden"); $("payLead").classList.remove("hidden");
      await refreshUserData();
    } else if (st === "rejected") {
      stopPayWatch();
      payStatus(`TrxID ${trx} গ্রহণ করা হয়নি। সঠিক TrxID দিয়ে আবার চেষ্টা করুন, অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।`, "error");
    }
  }, e => console.warn("payment watch:", e.message));
}
async function openPaywall(locked) {
  $("payAmount").textContent = `৳${window.MLPLang?.get() === "en" ? billing.price : bn(billing.price)}`;
  $("payNumber").textContent = billing.bkash;   // Latin digits: easy to type into bKash and never touched by the translator
  const lk = billing.linkOn && billing.payLink, qr = billing.qrOn && billing.qrImage;
  $("payLinkBtn").classList.toggle("hidden", !lk); if (lk) $("payLinkBtn").href = billing.payLink;
  $("payQrBox").classList.toggle("hidden", !qr); if (qr) $("payQrImg").src = billing.qrImage;
  $("payAlt").classList.toggle("hidden", !(lk || qr));
  $("payTitle").textContent = locked ? "ট্রায়াল শেষ — সাবস্ক্রিপশন নিন" : "সাবস্ক্রিপশন";
  $("payLead").textContent = locked
    ? `আপনার ${bn(billing.trialDays)} দিনের ফ্রি ট্রায়াল শেষ হয়েছে। সব ফিচার আবার চালু করতে মাসিক ৳${bn(billing.price)} দিন। পেমেন্ট না করা পর্যন্ত শুধু খোলা পাতা দেখা যাবে।`
    : `প্রতি মাসে ৳${bn(billing.price)}। বিকাশে পেমেন্ট করে TrxID জমা দিলে আপনার সময় ৩০ দিন বাড়বে।`;
  $("payClose").classList.toggle("hidden", locked);
  payStatus("");
  $("paywall").classList.remove("hidden");
  try {
    const snap = await getDocs(query(collection(db, "payments"), where("uid", "==", currentUser.uid)));
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    const pending = list.find(p => p.status === "pending");
    const rejected = !pending && list[0]?.status === "rejected";
    if (pending) watchPayment(pending.id);
    if (pending) payStatus(`TrxID ${pending.id} জমা হয়েছে, অ্যাডমিনের যাচাইয়ের অপেক্ষায়। যাচাই হলে পাতা রিফ্রেশ করুন।`, "info");
    else if (rejected) payStatus(`TrxID ${list[0].id} গ্রহণ করা হয়নি। সঠিক TrxID দিয়ে আবার চেষ্টা করুন, অথবা অ্যাডমিনের সঙ্গে যোগাযোগ করুন।`, "error");
  } catch (e) { console.warn("payments:", e.message); }
}
function renderSubBar() {
  const bar = $("subBar");
  const m = access.mode;
  bar.classList.toggle("hidden", !(m === "trial" || m === "paid"));
  if (m === "trial") {
    bar.className = `sub-bar ${access.daysLeft <= 2 ? "warn" : ""}`;
    $("subBarText").textContent = `ফ্রি ট্রায়ালের আর ${bn(access.daysLeft)} দিন বাকি। এরপর প্রতি মাসে ৳${bn(billing.price)}।`;
    $("subBarBtn").textContent = "এখনই পেমেন্ট করুন";
  } else if (m === "paid") {
    bar.className = `sub-bar ${access.daysLeft <= 5 ? "warn" : "ok"}`;
    $("subBarText").textContent = `সাবস্ক্রিপশন চালু আছে, আর ${bn(access.daysLeft)} দিন (${access.until.toLocaleDateString("bn-BD")} পর্যন্ত)।`;
    $("subBarBtn").textContent = "মেয়াদ বাড়ান";
  }
}
$("subBarBtn").addEventListener("click", () => openPaywall(false));
$("payClose").addEventListener("click", () => { stopPayWatch(); $("paywall").classList.add("hidden"); });
$("paySignOut").addEventListener("click", () => doSignOut());
$("payCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(billing.bkash); $("payCopy").textContent = "কপি হয়েছে"; } catch { /* ignore */ }
});
$("payForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (isBot($("payForm"))) return;
  const payWait = waitLeft("pay", 10000);
  if (payWait) return payStatus(`${payWait} সেকেন্ড পরে আবার চেষ্টা করুন।`, "error");
  const trx = $("payTrx").value.trim().toUpperCase();
  const sender = $("paySender").value.replace(/[^\d+]/g, "");
  if (!/^[A-Z0-9]{6,20}$/.test(trx)) return payStatus("TrxID সঠিক নয় (৬-২০টি ইংরেজি অক্ষর/সংখ্যা)।", "error");
  if (!/^[0-9+]{8,16}$/.test(sender)) return payStatus("বিকাশ নম্বর সঠিক নয়।", "error");
  $("paySubmit").disabled = true;
  try {
    await setDoc(doc(db, "payments", trx), {
      uid: currentUser.uid, email: currentUser.email || "", name: (currentUser.displayName || "").slice(0, 100),
      sender, amount: billing.price, status: "pending",
      method: (document.querySelector("input[name=payMethod]:checked")?.value) || "bkash_number", createdAt: serverTimestamp()
    });
    $("payTrx").value = "";
    watchPayment(trx);
    payStatus(`ধন্যবাদ! TrxID ${trx} জমা হয়েছে। অ্যাডমিন যাচাই করলে আপনার সাবস্ক্রিপশন চালু হবে। পরে পাতা রিফ্রেশ করুন।`, "success");
  } catch (err) {
    payStatus(err.code === "permission-denied" ? "এই TrxID আগেই জমা দেওয়া হয়েছে, অথবা তথ্য সঠিক নয়।" : friendlyError(err), "error");
  } finally { $("paySubmit").disabled = false; }
});
async function refreshUserData() {
  // Check the subscription first; when the trial is over, only the paywall (and the public page) is shown.
  await loadAccess(currentUser).catch(e => console.warn("access:", e.message));
  if (access.mode === "locked") {
    $("authScreen").classList.add("hidden");
    saveUserProfile(currentUser).catch(() => {});
    await openPaywall(true);
    return;
  }
  await ensureProfile(currentUser);
  applyCountry(myProfile?.countryCode);
  // Show the dashboard immediately; load data in the background.
  showApp(currentUser);
  renderSubBar();
  loadContactInfo();
  let wantSub = false; try { wantSub = sessionStorage.getItem("mlp_want_sub") === "1"; sessionStorage.removeItem("mlp_want_sub"); } catch (e) {}
  if (wantSub) openPaywall(false); else maybeAskReview(currentUser);
  const results = await Promise.allSettled([loadSettings(), loadSites(), loadPresets(), loadAds(), saveUserProfile(currentUser)]);
  const failed = results.find(r => r.status === "rejected");
  if (failed) {
    console.error("Firestore load failed:", failed.reason);
    renderSites();
    toast(friendlyError(failed.reason), "error");
  }
}
if (location.hash === "#signup-subscribe") { try { sessionStorage.setItem("mlp_want_sub", "1"); } catch (e) {} }
if (location.hash === "#signup" || location.hash === "#signup-subscribe") setAuthMode("signup");   // from the public page
$("authSwitchBtn").addEventListener("click", () => setAuthMode(authMode === "signin" ? "signup" : "signin"));
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (isBot($("authForm"))) return;
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast("সঠিক ইমেইল ঠিকানা দিন।", "error");
  if (password.length < 6) return toast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "error");
  if (authMode === "signup") {
    const w = waitLeft("signup", 15000);
    if (w) return toast(`${w} সেকেন্ড পরে আবার চেষ্টা করুন।`, "error");
  }
  $("emailSubmitBtn").disabled = true;
  try {
    if (authMode === "signup") {
      const r = signupFields.read();
      if (r.error) { toast(r.error, "error"); return; }
      pendingProfile = r.profile;
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      touch("signup");
      await sendEmailVerification(cred.user);
      toast("Account created. A verification email has been sent.");
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      toast("Signed in successfully.");
    }
  } catch (err) { pendingProfile = null; toast(friendlyError(err), "error"); }
  finally { $("emailSubmitBtn").disabled = false; }
});
$("googleBtn").addEventListener("click", async () => {
  try { await signInWithPopup(auth, googleProvider); }
  catch (e) { toast(friendlyError(e), "error"); }
});
$("forgotBtn").addEventListener("click", async () => {
  const email = $("authEmail").value.trim();
  if (!email) return toast("Enter your email address first.", "error");
  try { await sendPasswordResetEmail(auth, email); toast("Password reset email sent. Check your inbox."); }
  catch (e) { toast(friendlyError(e), "error"); }
});
document.querySelectorAll(".nav-item[data-view]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.go)));
$("topSettingsBtn").addEventListener("click", () => switchView("settings"));
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("addSiteBtn").addEventListener("click", () => openSiteModal());
$("quickAddBtn").addEventListener("click", () => openSiteModal());
$("emptyAddBtn").addEventListener("click", () => openSiteModal());
$("closeModalBtn").addEventListener("click", closeSiteModal);
$("cancelModalBtn").addEventListener("click", closeSiteModal);
$("siteModal").addEventListener("click", e => { if (e.target === $("siteModal")) closeSiteModal(); });
$("siteSearch").addEventListener("input", renderSites);
["navContactBtn", "topContactBtn", "settingsContactBtn"].forEach(id => $(id).addEventListener("click", openContactModal));
window.addEventListener("sb:contact", e => { if (currentUser) { e.preventDefault(); openContactModal(); } });
window.addEventListener("sb:login", e => { e.preventDefault(); if (!currentUser) setAuthMode("signup"); });
$("closeContactBtn").addEventListener("click", closeContactModal);
$("cancelContactBtn").addEventListener("click", closeContactModal);
$("contactModal").addEventListener("click", e => { if (e.target === $("contactModal")) closeContactModal(); });
addHoneypot($("contactForm")); addHoneypot($("payForm")); addHoneypot($("authForm"));
$("contactForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (isBot($("contactForm"))) return;
  const wait = waitLeft("msg", 30000);
  if (wait) return toast(`আরেকটি বার্তা পাঠাতে ${wait} সেকেন্ড অপেক্ষা করুন।`, "error");
  const subject = $("contactSubject").value.trim().slice(0, 120);
  const body = $("contactBody").value.trim().slice(0, 2000);
  if (!body) return toast("Please write a message.", "error");
  const btn = $("sendMessageBtn");
  btn.disabled = true; btn.textContent = "Sending…";
  try {
    await addDoc(collection(db, "messages"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      name: (currentUser.displayName || (currentUser.email || "User").split("@")[0]).slice(0, 100),
      subject, body, read: false, createdAt: serverTimestamp()
    });
    touch("msg");
    $("contactForm").reset();
    toast("Message sent to the admin.");
    loadMyMessages();
  } catch (err) { toast(friendlyError(err), "error"); }
  finally { btn.disabled = false; btn.textContent = "Send message"; }
});
$("siteForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("siteName").value.trim();
  const url = validUrl($("siteUrl").value);
  const note = $("siteNote").value.trim();
  if (!url) { $("siteUrl").focus(); return toast("Please enter a valid website address, e.g. example.com/login", "error"); }
  $("siteUrl").value = url;
  try {
    const payload = { name, url, note, updatedAt: serverTimestamp() };
    const id = $("editSiteId").value;
    if (id) {
      await updateDoc(doc(db, "users", currentUser.uid, "sites", id), payload);
      sites = sites.map(s => s.id === id ? { ...s, ...payload } : s);
      toast("Website updated.");
    } else {
      const ref = await addDoc(sitesRef(), { ...payload, createdAt: serverTimestamp() });
      sites.unshift({ id: ref.id, ...payload });
      toast("Website added.");
    }
    closeSiteModal(); renderSites();
  } catch (err) { toast(friendlyError(err), "error"); }
});
$("logoUpload").addEventListener("change", e => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return toast("Please choose an image file.", "error");
  if (file.size > 500 * 1024) return toast("Please use a logo smaller than 500 KB.", "error");
  const reader = new FileReader();
  reader.onload = () => { logoData = reader.result; $("settingsLogoPreview").src = logoData; };
  reader.readAsDataURL(file);
});
$("saveAppearanceBtn").addEventListener("click", async () => {
  try {
    settings.footerText = $("footerText").value.trim() || "© 2026 My Portal";
    await setDoc(doc(db, "users", currentUser.uid, "private", "settings"), { footerText: settings.footerText }, { merge: true });
    localStorage.setItem("mlp_custom_logo", logoData);
    applyBranding(); toast("Appearance settings saved.");
  } catch (e) { toast(friendlyError(e), "error"); }
});
$("changeEmailBtn").addEventListener("click", async () => {
  const newEmail = $("newAccountEmail").value.trim();
  if (!newEmail) return toast("Enter your new email address.", "error");
  if (newEmail.toLowerCase() === (currentUser.email || "").toLowerCase()) return toast("This is already your current email.", "error");
  try {
    await verifyBeforeUpdateEmail(currentUser, newEmail);
    toast("Verification link sent to your new email. Complete it before using the new address.");
  } catch (e) { toast(friendlyError(e), "error"); }
});
$("resetPasswordBtn").addEventListener("click", async () => {
  const email = $("resetEmail").value.trim();
  if (!email) return toast("Enter your account email.", "error");
  try { await sendPasswordResetEmail(auth, email); toast("Password reset email sent."); }
  catch (e) { toast(friendlyError(e), "error"); }
});
async function doSignOut() { try { await signOut(auth); location.replace("./"); } catch (e) { toast(friendlyError(e), "error"); } }
$("sidebarSignOut").addEventListener("click", doSignOut);
$("settingsSignOut").addEventListener("click", doSignOut);

onAuthStateChanged(auth, async user => {
  currentUser = user;
  try { if (user) localStorage.setItem("mlp_signed_in", "1"); else localStorage.removeItem("mlp_signed_in"); } catch (e) {}
  if (!user) {
    // The open (public) page is always the front door; the login form only shows when asked for (#signup).
    var fromSite = false; try { fromSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
         if (!fromSite && !/#(signup|login)/.test(location.hash)) { location.replace("./"); return; }
    hideApp(); return;
  }
  try {
    await refreshUserData();
  } catch (e) {
    console.error(e);
    toast(friendlyError(e), "error");
  }
});
