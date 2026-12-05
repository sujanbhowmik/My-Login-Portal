// "অ্যাপ টিউটোরিয়াল" — videos (YouTube / Facebook / Vimeo / any link) the admin adds; viewed inside the dashboard.
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { parseVideo } from "./video-embed.js";

const $ = id => document.getElementById(id);
let loaded = false;

function ensureDialog() {
  let d = $("tutDialog"); if (d) return d;
  d = document.createElement("dialog"); d.id = "tutDialog"; d.className = "tut-dialog";
  d.innerHTML = '<div class="tut-card"><div class="tut-head"><h2 id="tutTitle"></h2><button type="button" class="update-x" id="tutClose" aria-label="বন্ধ করুন">✕</button></div>'
    + '<div id="tutFrame" class="tut-frame"></div><p id="tutNote" class="tut-note"></p><a id="tutOpen" class="tut-open" target="_blank" rel="noopener noreferrer">↗ মূল সাইটে দেখুন</a></div>';
  document.body.append(d);
  const close = () => { d.close(); $("tutFrame").textContent = ""; };
  $("tutClose").addEventListener("click", close);
  d.addEventListener("click", e => { if (e.target === d) close(); });
  d.addEventListener("cancel", () => { $("tutFrame").textContent = ""; });
  return d;
}
function play(t, v) {
  if (!v.embed) { window.open(v.open, "_blank", "noopener"); return; }
  const d = ensureDialog();
  $("tutTitle").textContent = t.title; $("tutNote").textContent = t.note || ""; $("tutOpen").href = v.open;
  const f = document.createElement("iframe");
  f.src = v.embed; f.title = t.title; f.allowFullscreen = true; f.loading = "lazy";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.referrerPolicy = "strict-origin-when-cross-origin";
  $("tutFrame").textContent = ""; $("tutFrame").append(f);
  d.showModal();
}
// publicOnly: home page (no login) shows only the videos the admin marked "app introduction"; the dashboard shows all.
export async function startTutorials(publicOnly = false) {
  const box = $("tutSection"), grid = $("tutGrid");
  if (!box || loaded) return;
  loaded = true;
  let list = [];
  try {
    const db = getFirestore(getApps()[0] || initializeApp(firebaseConfig));
    const col = collection(db, "tutorials");
    const snap = await getDocs(publicOnly ? query(col, where("showPublic", "==", true)) : col);
    list = snap.docs.map(d => d.data()).map(x => ({ title: String(x.title || ""), note: String(x.note || ""), order: x.order ?? 999, v: parseVideo(x.url) }))
      .filter(x => x.title && x.v).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (e) { console.warn("tutorials:", e.message); loaded = false; return; }
  grid.textContent = "";
  const track = document.createElement("div"); track.className = "tut-track";
  list.forEach(t => {
    const b = document.createElement("button"); b.type = "button"; b.className = "tut-card-btn";
    const th = document.createElement("div"); th.className = "tut-thumb tut-" + t.v.platform.toLowerCase();
    if (t.v.thumb) { const i = document.createElement("img"); i.src = t.v.thumb; i.alt = ""; i.loading = "lazy"; i.onerror = () => i.remove(); th.append(i); }
    const pl = document.createElement("span"); pl.className = "tut-play"; pl.textContent = t.v.embed ? "▶" : "↗"; pl.setAttribute("aria-hidden", "true"); th.append(pl);
    const tag = document.createElement("span"); tag.className = "tut-tag"; tag.textContent = t.v.platform; th.append(tag);
    const n = document.createElement("div"); n.className = "tut-name"; n.textContent = t.title;
    b.append(th, n); b.addEventListener("click", () => play(t, t.v));
    const slide = document.createElement("div"); slide.className = "tut-slide"; slide.append(b); track.append(slide);
  });
  grid.append(track);
  if (list.length > 1) {
    const prev = document.createElement("button"), next = document.createElement("button"), dots = document.createElement("div");
    prev.type = next.type = "button"; prev.className = "tut-nav tut-prev"; next.className = "tut-nav tut-next";
    prev.textContent = "‹"; next.textContent = "›"; prev.setAttribute("aria-label", "আগের ভিডিও"); next.setAttribute("aria-label", "পরের ভিডিও");
    dots.className = "tut-dots";
    const ds = list.map((_, i) => { const d = document.createElement("button"); d.type = "button"; d.className = "tut-dot"; d.setAttribute("aria-label", `ভিডিও ${i + 1}`); d.addEventListener("click", () => go(i)); dots.append(d); return d; });
    const idx = () => Math.round(track.scrollLeft / track.clientWidth);
    const go = i => track.scrollTo({ left: Math.max(0, Math.min(list.length - 1, i)) * track.clientWidth, behavior: "smooth" });
    const sync = () => { const i = idx(); ds.forEach((d, k) => d.classList.toggle("active", k === i)); };
    prev.addEventListener("click", () => go(idx() - 1)); next.addEventListener("click", () => go(idx() + 1));
    track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true }); sync();
    grid.append(prev, next, dots);
  }
  box.classList.toggle("hidden", list.length === 0);
}
