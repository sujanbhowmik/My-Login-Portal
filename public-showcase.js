// Home page: ad banner slider and Recommended websites (both set by the admin; read without login).
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const toBnNum = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const isWebUrl = u => /^https?:\/\//i.test(String(u || ""));
const AD_VISIBLE = 3, AD_INTERVAL = 4000;
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let ads = [], adTimer = null, adPaused = false;

function adSrc(a) {
  if (typeof a.imageData === "string" && a.imageData.startsWith("data:image/")) return a.imageData;
  return isWebUrl(a.imageUrl) ? a.imageUrl : "";
}
const adStep = () => {
  const track = $("adTrack"), first = track.children[0];
  return first ? first.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0) : 0;
};
const adIndex = () => { const s = adStep(); return s ? Math.round($("adTrack").scrollLeft / s) : 0; };
function adGoTo(i) {
  const max = Math.max(0, $("adTrack").children.length - AD_VISIBLE);
  if (i > max) i = 0; if (i < 0) i = max;
  $("adTrack").scrollTo({ left: i * adStep(), behavior: reduceMotion ? "auto" : "smooth" });
}
function adDots() {
  const i = adIndex();
  [...$("adDots").children].forEach((d, n) => d.classList.toggle("active", n === i));
}
function adRestart() {
  clearInterval(adTimer);
  if (reduceMotion || ads.length <= AD_VISIBLE) return;
  adTimer = setInterval(() => { if (!adPaused && !document.hidden) adGoTo(adIndex() + 1); }, AD_INTERVAL);
}
function renderAds() {
  const box = $("adSection"), track = $("adTrack"), dots = $("adDots");
  ads.forEach((ad, i) => {
    const link = isWebUrl(ad.link);
    const el = document.createElement(link ? "a" : "div");
    el.className = "ad-banner";
    if (link) { el.href = ad.link; el.target = "_blank"; el.rel = "noopener noreferrer sponsored"; }
    const img = document.createElement("img");
    img.src = adSrc(ad); img.alt = ad.title || "Advertisement"; img.loading = i < AD_VISIBLE ? "eager" : "lazy";
    img.onerror = () => el.remove();
    const tag = document.createElement("span"); tag.className = "ad-tag"; tag.textContent = "Ad";
    el.append(img, tag); track.append(el);
  });
  const sliding = ads.length > AD_VISIBLE;
  box.style.setProperty("--ad-count", Math.min(AD_VISIBLE, Math.max(1, ads.length)));
  box.classList.toggle("is-sliding", sliding);
  box.classList.toggle("hidden", ads.length === 0);
  if (sliding) for (let i = 0; i <= ads.length - AD_VISIBLE; i++) {
    const d = document.createElement("button"); d.type = "button"; d.className = "ad-dot"; d.setAttribute("aria-label", `Go to banner ${i + 1}`);
    d.addEventListener("click", () => { adGoTo(i); adRestart(); }); dots.append(d);
  }
  adDots(); adRestart();
  $("adPrev").addEventListener("click", () => { adGoTo(adIndex() - 1); adRestart(); });
  $("adNext").addEventListener("click", () => { adGoTo(adIndex() + 1); adRestart(); });
  track.addEventListener("scroll", () => requestAnimationFrame(adDots), { passive: true });
  box.addEventListener("mouseenter", () => { adPaused = true; });
  box.addEventListener("mouseleave", () => { adPaused = false; });
  track.addEventListener("touchstart", () => { adPaused = true; setTimeout(() => { adPaused = false; }, 6000); }, { passive: true });
}

function presetTile(site) {
  const card = document.createElement("article"); card.className = "preset-tile";
  const img = document.createElement("img"); img.className = "preset-tile-logo"; img.alt = ""; img.loading = "lazy";
  img.src = site.iconUrl || `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(site.url)}&sz=128`;
  img.onerror = () => { img.src = "./assets/default-icon.svg"; };
  const name = document.createElement("div"); name.className = "preset-tile-name"; name.textContent = site.name; name.title = site.name;
  const view = document.createElement("a"); view.className = "preset-tile-btn";
  view.href = site.url; view.target = "_blank"; view.rel = "noopener noreferrer"; view.setAttribute("aria-label", `View ${site.name}`);
  const label = document.createElement("span"); label.textContent = "View";
  const arrow = document.createElement("span"); arrow.className = "preset-tile-arrow"; arrow.setAttribute("aria-hidden", "true"); arrow.textContent = "↗";
  view.append(label, arrow);
  const wrap = document.createElement("div"); wrap.className = "preset-tile-logo-wrap"; wrap.append(img);
  card.append(wrap, name, view);
  return card;
}

export async function loadHomeShowcase() {
  const db = getFirestore(getApps()[0] || initializeApp(firebaseConfig));
  const [a, p] = await Promise.allSettled([getDocs(collection(db, "ads")), getDocs(collection(db, "presetSites"))]);
  if (a.status === "fulfilled") {
    const no = id => parseInt(String(id).replace("slot", ""), 10) || 99;
    ads = a.value.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.active !== false && adSrc(x))
      .sort((x, y) => no(x.id) - no(y.id)).slice(0, 10);
    renderAds();
  } else console.warn("ads:", a.reason?.message);
  if (p.status === "fulfilled") {
    const presets = p.value.docs.map(d => d.data()).filter(s => isWebUrl(s.url))
      .sort((x, y) => (x.order ?? 999) - (y.order ?? 999) || String(x.name).localeCompare(String(y.name)));
    // Public page: only the 6 the admin ticked (or the first 6 if none is ticked); the rest need a subscription.
    const picked = presets.filter(s => s.showPublic);
    const shown = (picked.length ? picked : presets).slice(0, 6);
    shown.forEach(s => $("homePresetGrid").append(presetTile(s)));
    $("homePresetSection").classList.toggle("hidden", shown.length === 0);
    const more = presets.length - shown.length;
    if (more > 0) {
      const b = document.createElement("button"); b.type = "button"; b.className = "preset-more"; b.setAttribute("data-trial", "");
      b.textContent = `🔒 আরও ${toBnNum(more)}টি সাইট দেখতে সাবস্ক্রাইব করুন`;
      b.addEventListener("click", () => document.getElementById("trialDialog")?.showModal());
      $("homePresetSection").append(b);
    }
  } else console.warn("presets:", p.reason?.message);
}
