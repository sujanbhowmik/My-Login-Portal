// App reviews: public list (approved only), review form, and the "please review" flash for signed-in users.
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const dbOf = () => getFirestore(getApps()[0] || initializeApp(firebaseConfig));
export const stars = n => "★".repeat(n) + "☆".repeat(5 - n);

function ensureDialog() {
  let d = $("rvDialog"); if (d) return d;
  d = document.createElement("dialog"); d.id = "rvDialog"; d.className = "trial-dialog rv-dialog"; d.lang = "bn";
  d.innerHTML = '<button type="button" class="rv-x" id="rvX" aria-label="বন্ধ করুন">✕</button>'
    + '<h2 id="rvTitle">⭐ অ্যাপ সম্পর্কে আপনার মতামত</h2><p id="rvLead" class="rv-lead"></p>'
    + '<div class="rv-pick" id="rvPick" role="radiogroup" aria-label="রেটিং"></div>'
    + '<textarea id="rvText" maxlength="500" rows="4" placeholder="অ্যাপটি কেমন লাগছে? কয়েক লাইনে লিখুন…"></textarea>'
    + '<p id="rvMsg" class="rv-msg" role="status"></p>'
    + '<div class="rv-actions"><button type="button" class="rv-primary" id="rvSend">রিভিউ জমা দিন</button><button type="button" class="rv-secondary" id="rvSkip">এখন নয়</button></div>';
  document.body.append(d);
  const pick = $("rvPick");
  for (let i = 1; i <= 5; i++) { const b = document.createElement("button"); b.type = "button"; b.dataset.v = i; b.textContent = "★"; b.setAttribute("aria-label", i + " তারা"); pick.append(b); }
  pick.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setRate(+b.dataset.v); });
  d.addEventListener("click", e => { if (e.target === d) d.close(); });
  $("rvX").addEventListener("click", () => d.close());
  return d;
}
let rate = 0;
function setRate(n) { rate = n; document.querySelectorAll("#rvPick button").forEach(b => b.classList.toggle("on", +b.dataset.v <= n)); }

// opts: { user, flash, onDone, onSkip }
export async function openReviewForm(opts) {
  const d = ensureDialog(), db = dbOf(), user = opts.user;
  $("rvTitle").textContent = opts.flash ? "⭐ অ্যাপটি কেমন লাগছে?" : "⭐ অ্যাপ সম্পর্কে আপনার মতামত";
  $("rvLead").textContent = opts.flash ? "আপনার রিভিউ আমাদের উন্নতিতে সাহায্য করবে। অ্যাডমিন দেখে অনুমোদন করলে তা প্রকাশ হবে।" : "অ্যাডমিন দেখে অনুমোদন করলে আপনার রিভিউ প্রকাশ হবে।";
  $("rvMsg").textContent = ""; $("rvText").value = ""; setRate(0);
  $("rvSkip").textContent = opts.flash ? "বাদ দিন" : "বাতিল";
  let old = null;
  try { const s = await getDoc(doc(db, "reviews", user.uid)); if (s.exists()) old = s.data(); } catch (e) {}
  if (old) { $("rvText").value = old.text || ""; setRate(old.rating || 0); $("rvMsg").textContent = old.status === "approved" ? "আগের রিভিউ প্রকাশিত আছে। বদলালে আবার অনুমোদনের জন্য যাবে।" : "আপনার আগের রিভিউ অনুমোদনের অপেক্ষায় আছে।"; }
  $("rvSkip").onclick = () => { d.close(); if (opts.onSkip) opts.onSkip(); };
  $("rvSend").onclick = async () => {
    const text = $("rvText").value.trim();
    if (!rate) { $("rvMsg").textContent = "তারা দিয়ে রেটিং বাছাই করুন।"; return; }
    if (text.length < 3) { $("rvMsg").textContent = "রিভিউ লিখুন (কমপক্ষে ৩ অক্ষর)।"; return; }
    $("rvSend").disabled = true;
    try {
      const name = (user.displayName || (user.email || "ব্যবহারকারী").split("@")[0]).slice(0, 60);
      const data = { uid: user.uid, name, rating: rate, text: text.slice(0, 500), status: "pending", createdAt: old?.createdAt || serverTimestamp(), updatedAt: serverTimestamp() };
      await setDoc(doc(db, "reviews", user.uid), data);
      deleteDoc(doc(db, "reviewRequests", user.uid)).catch(() => {});
      $("rvMsg").textContent = "✅ ধন্যবাদ! আপনার রিভিউ অনুমোদনের জন্য জমা হয়েছে।";
      setTimeout(() => d.close(), 1600); if (opts.onDone) opts.onDone();
    } catch (e) { $("rvMsg").textContent = "জমা হয়নি। আবার চেষ্টা করুন।"; console.warn("review:", e.message); }
    finally { $("rvSend").disabled = false; }
  };
  if (!d.open) d.showModal();
}

// Home page: approved reviews + button.
export async function startPublicReviews() {
  const box = $("rvSection"); if (!box) return;
  const list = $("rvList"), empty = $("rvEmpty");
  try {
    const snap = await getDocs(query(collection(dbOf(), "reviews"), where("status", "==", "approved")));
    const items = snap.docs.map(d => d.data()).sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0)).slice(0, 30);
    list.textContent = "";
    items.forEach(r => {
      const c = document.createElement("article"); c.className = "rv-card";
      const s = document.createElement("div"); s.className = "rv-stars"; s.textContent = stars(Math.min(5, Math.max(1, r.rating | 0))); s.setAttribute("aria-label", r.rating + " তারা");
      const p = document.createElement("p"); p.textContent = r.text || "";
      const n = document.createElement("strong"); n.textContent = r.name || "ব্যবহারকারী";
      c.append(s, p, n); list.append(c);
    });
    empty.classList.toggle("hidden", items.length > 0);
    if (items.length) { const avg = items.reduce((a, r) => a + (r.rating | 0), 0) / items.length; $("rvAvg").textContent = `${avg.toFixed(1).replace(/\d/g, x => "০১২৩৪৫৬৭৮৯"[x])} ★ · ${items.length.toString().replace(/\d/g, x => "০১২৩৪৫৬৭৮৯"[x])}টি রিভিউ`; }
  } catch (e) { console.warn("reviews:", e.message); empty.classList.remove("hidden"); }
  $("rvWrite").addEventListener("click", async () => {
    const { getAuth } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js");
    const auth = getAuth(getApps()[0]); await auth.authStateReady();
    if (auth.currentUser) openReviewForm({ user: auth.currentUser });
    else { const t = $("trialDialog"); if (t) t.showModal(); else location.href = "./app.html#login"; }
  });
}

// Dashboard: admin's request, or automatically up to 2 times a week, until the user has reviewed.
const weekKey = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.floor(((d - j) / 864e5 + j.getDay()) / 7); };
export async function maybeAskReview(user) {
  try {
    if (sessionStorage.getItem("mlp_rv_asked")) return;
    sessionStorage.setItem("mlp_rv_asked", "1");
    const db = dbOf();
    if ((await getDoc(doc(db, "reviews", user.uid))).exists()) { deleteDoc(doc(db, "reviewRequests", user.uid)).catch(() => {}); return; }
    const requested = (await getDoc(doc(db, "reviewRequests", user.uid))).exists();
    let st = { w: "", n: 0 }; try { st = JSON.parse(localStorage.getItem("mlp_rv") || "null") || st; } catch (e) {}
    const wk = weekKey(); if (st.w !== wk) st = { w: wk, n: 0 };
    if (!requested && st.n >= 2) return;
    if (!requested) { st.n++; try { localStorage.setItem("mlp_rv", JSON.stringify(st)); } catch (e) {} }
    setTimeout(() => openReviewForm({ user, flash: true, onSkip: () => deleteDoc(doc(db, "reviewRequests", user.uid)).catch(() => {}) }), 2500);
  } catch (e) { console.warn("review ask:", e.message); }
}
