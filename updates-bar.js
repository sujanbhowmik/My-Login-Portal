// "আপডেটঃ" bar: admin-published posts that scroll vertically; tap one to read the full text.
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const toBn = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const fmtDate = d => d ? toBn(d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })) : "";
let loaded = false;

function ensureDialog() {
  let dlg = $("updateDialog");
  if (dlg) return dlg;
  dlg = document.createElement("dialog"); dlg.id = "updateDialog"; dlg.className = "update-dialog";
  dlg.innerHTML = '<form method="dialog" class="update-card"><div class="update-head"><div><span class="update-eyebrow">আপডেট</span><h2 id="updateTitle"></h2><small id="updateDate"></small></div>'
    + '<button class="update-x" aria-label="বন্ধ করুন" value="close">✕</button></div><div id="updateBody" class="update-body"></div></form>';
  document.body.append(dlg);
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  return dlg;
}
function linkify(box, text) {
  box.textContent = "";
  String(text || "").split(/(https?:\/\/[^\s<>"']+)/g).forEach((part, i) => {
    if (i % 2) { const a = document.createElement("a"); a.href = part; a.textContent = part; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; box.append(a); }
    else box.append(document.createTextNode(part));
  });
}
function openUpdate(u) {
  const dlg = ensureDialog();
  $("updateTitle").textContent = u.title; $("updateDate").textContent = fmtDate(u.date);
  linkify($("updateBody"), u.body);
  if (!dlg.open) dlg.showModal();
}

export async function startUpdates() {
  const bar = $("updatesBar"), track = $("updatesTrack");
  if (!bar || loaded) return;
  loaded = true;
  let list = [];
  try {
    const db = getFirestore(getApps()[0] || initializeApp(firebaseConfig));
    const snap = await getDocs(collection(db, "updates"));
    list = snap.docs.map(d => { const x = d.data(); return { title: String(x.title || ""), body: String(x.body || ""), date: x.createdAt?.toDate?.() || null }; })
      .filter(u => u.title).sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)).slice(0, 30);
  } catch (e) { console.warn("updates:", e.message); loaded = false; return; }
  track.textContent = "";
  if (!list.length) { bar.classList.add("hidden"); return; }
  const scrolling = list.length > 2;
  const makeGroup = hidden => {
    const g = document.createElement("div"); g.className = "updates-group"; if (hidden) g.setAttribute("aria-hidden", "true");
    list.forEach(u => {
      const b = document.createElement("button"); b.type = "button"; b.className = "update-item"; if (hidden) b.tabIndex = -1;
      const d = document.createElement("small"); d.textContent = fmtDate(u.date);
      const t = document.createElement("span"); t.textContent = u.title;
      b.append(d, t); b.addEventListener("click", () => openUpdate(u)); g.append(b);
    });
    return g;
  };
  track.append(makeGroup(false));
  if (scrolling) { track.append(makeGroup(true)); track.style.setProperty("--upd-duration", `${Math.max(12, list.length * 4)}s`); }
  bar.classList.toggle("is-scrolling", scrolling);
  bar.classList.remove("hidden");
}
