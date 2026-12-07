// My Login Portal - Admin panel
// Access is controlled by Firestore rules: only users with a document at admins/{uid} can read the user list.
import { parseVideo } from "./video-embed.js";
import { activateAppCheck } from "./appcheck.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence,
  signInWithPopup, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { validUrl } from "./url-helper.js";
import { normalizeBilling } from "./billing.js";
import { dueReminders, reminderText, waLink, mailLink, buildSheets } from "./reminders.js";

const app = initializeApp(firebaseConfig);
await activateAppCheck(app);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
await setPersistence(auth, browserLocalPersistence);

const $ = (id) => document.getElementById(id);
let users = [];
let messages = [];
let presets = [];
let updates = [];
let tuts = [];
let messageFilter = "all";
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
let toastTimer = null;
const DAY = 24 * 60 * 60 * 1000;

function toast(message, type = "success") {
  const el = $("toast");
  el.textContent = message;
  el.className = `toast show ${type === "error" ? "error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.className = "toast", 4000);
}
function friendlyError(e) {
  const map = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/popup-closed-by-user": "Google sign-in was closed before completion.",
    "auth/popup-blocked": "Your browser blocked the sign-in popup. Allow popups and try again.",
    "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
    "permission-denied": "Firestore denied access. Publish the latest firestore.rules in Firebase Console.",
    "unavailable": "The service is temporarily unavailable. Check your connection."
  };
  return map[e?.code] || e?.message || "Something went wrong.";
}
function show(screen) {
  ["loadingScreen", "authScreen", "deniedScreen", "adminShell"].forEach(id => $(id).classList.toggle("hidden", id !== screen));
}
function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  const d = new Date(v);
  return isNaN(d) ? null : d;
}
function fmt(d) {
  if (!d) return "—";
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function loadUsers() {
  const snap = await getDocs(collection(db, "users"));
  users = snap.docs.map(d => {
    const data = d.data();
    return { id: d.id, ...data, joined: toDate(data.joinedAt), last: toDate(data.lastLoginAt) };
  }).sort((a, b) => (b.joined?.getTime() || 0) - (a.joined?.getTime() || 0));
  renderStats();
  renderLocation();
  renderUsers();
}
function renderStats() {
  const now = Date.now();
  const google = users.filter(u => u.provider === "google").length;
  $("statTotal").textContent = users.length;
  $("statNew").textContent = users.filter(u => u.joined && now - u.joined.getTime() < 7 * DAY).length;
  $("statActive").textContent = users.filter(u => u.last && now - u.last.getTime() < 7 * DAY).length;
  $("statProviders").textContent = `${google} / ${users.length - google}`;
}
let locFilter = { cc: "", div: "", dist: "" };
const locText = u => [u.district, u.division && u.division !== u.district ? u.division : "", u.country].filter(Boolean).join(", ");
function countBy(list, key) {
  const m = new Map();
  list.forEach(u => { const k = u[key] || ""; if (k) m.set(k, (m.get(k) || 0) + 1); });
  return [...m.entries()].sort((x, y) => y[1] - x[1]);
}
function chips(box, entries, current, onPick, label) {
  box.innerHTML = "";
  if (label) { const l = document.createElement("span"); l.textContent = label; box.append(l); }
  entries.forEach(([name, n]) => {
    const b = document.createElement("button"); b.type = "button";
    b.className = "loc-chip" + (current === name ? " on" : "");
    const t = document.createElement("span"); t.textContent = name + " "; const c = document.createElement("b"); c.textContent = n;
    b.append(t, c); b.addEventListener("click", () => onPick(current === name ? "" : name)); box.append(b);
  });
}
function renderLocation() {
  const noLoc = users.filter(u => !u.countryCode).length;
  const byCountry = countBy(users, "country");
  chips($("locCountries"), byCountry.concat(noLoc ? [["Not provided", noLoc]] : []), locFilter.cc || "", v => { locFilter = { cc: v, div: "", dist: "" }; renderLocation(); renderUsers(); });
  const inCountry = users.filter(u => !locFilter.cc || (locFilter.cc === "Not provided" ? !u.countryCode : u.country === locFilter.cc));
  const showDiv = locFilter.cc && locFilter.cc !== "Not provided";
  const divs = showDiv ? countBy(inCountry, "division") : [];
  chips($("locDivisions"), divs, locFilter.div, v => { locFilter.div = v; locFilter.dist = ""; renderLocation(); renderUsers(); }, divs.length ? "Division" : "");
  const inDiv = inCountry.filter(u => !locFilter.div || u.division === locFilter.div);
  const dists = locFilter.div ? countBy(inDiv, "district") : [];
  chips($("locDistricts"), dists, locFilter.dist, v => { locFilter.dist = v; renderLocation(); renderUsers(); }, dists.length ? "District" : "");
}
function matchesLoc(u) {
  if (locFilter.cc === "Not provided") return !u.countryCode;
  return (!locFilter.cc || u.country === locFilter.cc) && (!locFilter.div || u.division === locFilter.div) && (!locFilter.dist || u.district === locFilter.dist);
}
function actionLink(text, href, cls) {
  const a = document.createElement("a"); a.textContent = text; a.href = href; if (cls) a.className = cls;
  if (href.startsWith("http")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
  return a;
}
function renderUsers() {
  const q = $("userSearch").value.trim().toLowerCase();
  const list = users.filter(u => matchesLoc(u) && `${u.name || ""} ${u.email || ""} ${u.whatsapp || ""} ${locText(u)}`.toLowerCase().includes(q));
  const tbody = $("userRows");
  tbody.innerHTML = "";
  list.forEach((u, i) => {
    const tr = document.createElement("tr");
    const cells = [
      String(i + 1),
      null,
      locText(u) || "—",
      null,
      u.provider === "google" ? "Google" : "Email",
      fmt(u.joined),
      fmt(u.last)
    ];
    cells.forEach((text, idx) => {
      const td = document.createElement("td");
      if (idx === 1) {
        const name = document.createElement("strong"); name.textContent = u.name || (u.email || "").split("@")[0] || "—";
        const email = document.createElement("small"); email.textContent = u.email || "—";
        if (u.provider === "email" && u.emailVerified === false) email.textContent += " · unverified";
        td.append(name, email); td.className = "user-cell";
      } else if (idx === 3) {
        td.dataset.label = "Contact";
        const box = document.createElement("div"); box.className = "user-actions";
        if (/^\+\d{8,15}$/.test(u.whatsapp || "")) {
          box.append(actionLink("💬 WhatsApp", `https://wa.me/${u.whatsapp.slice(1)}`, "wa"), actionLink("📞 Call", `tel:${u.whatsapp}`));
          const num = document.createElement("small"); num.textContent = u.whatsapp; num.style.display = "block"; td.append(num);
        }
        if (/^[^\s@]+@[^\s@]+$/.test(u.email || "")) box.append(actionLink("✉ Email", `mailto:${u.email}`));
        if (!box.children.length) td.textContent = "—"; else td.append(box);
      } else {
        td.textContent = text;
        td.dataset.label = ["#", "", "Location", "", "Sign-in", "Joined", "Last login"][idx];
      }
      tr.append(td);
    });
    tbody.append(tr);
  });
  $("usersEmpty").classList.toggle("hidden", list.length > 0);
  $("userResultCount").textContent = `${list.length} user${list.length === 1 ? "" : "s"}`;
}

// ---- Views ----
function switchView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("hidden", el.id !== `view-${view}`));
  document.querySelectorAll(".nav-item[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  $("pageHeading").textContent = ({ users: "Users", messages: "Messages", payments: "Payments", updates: "Updates", tutorials: "Tutorial videos", reviews: "Reviews", reminders: "Reminders", presets: "Recommended websites", ads: "Ad banners", settings: "Settings" })[view] || "Users";
  $("sidebar").classList.remove("open");
}

// ---- Messages ----
async function loadMessages() {
  const snap = await getDocs(collection(db, "messages"));
  messages = snap.docs.map(d => ({ id: d.id, ...d.data(), date: toDate(d.data().createdAt) }))
    .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  renderMessages();
}
function renderMessages() {
  const unread = messages.filter(m => !m.read).length;
  $("unreadBadge").textContent = unread;
  $("unreadBadge").classList.toggle("hidden", unread === 0);
  const list = messageFilter === "unread" ? messages.filter(m => !m.read) : messages;
  const box = $("messageList");
  box.innerHTML = "";
  list.forEach(m => box.append(messageCard(m)));
  $("messagesEmpty").classList.toggle("hidden", list.length > 0);
  $("messageCount").textContent = `${list.length} message${list.length === 1 ? "" : "s"} · ${unread} unread`;
}
function messageCard(m) {
  const card = document.createElement("article");
  card.className = `message-card ${m.read ? "" : "unread"}`;
  const head = document.createElement("div"); head.className = "message-head";
  const who = document.createElement("div"); who.className = "user-cell";
  const name = document.createElement("strong"); name.textContent = m.name || (m.email || "").split("@")[0] || "User";
  const email = document.createElement("small"); email.textContent = m.email || "";
  who.append(name, email);
  const meta = document.createElement("div"); meta.className = "message-meta";
  if (!m.read) { const pill = document.createElement("span"); pill.className = "new-pill"; pill.textContent = "New"; meta.append(pill); }
  const date = document.createElement("small"); date.textContent = fmt(m.date); meta.append(date);
  head.append(who, meta);
  const subject = document.createElement("h3"); subject.textContent = m.subject || "(No subject)";
  const body = document.createElement("p"); body.className = "message-body"; body.textContent = m.body || "";
  const actions = document.createElement("div"); actions.className = "message-actions";
  if (EMAIL_RE.test(m.email || "")) {
    const reply = document.createElement("a"); reply.className = "btn btn-primary";
    reply.href = `mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject || "Your message"))}&body=${encodeURIComponent(`\n\n---\nYour message:\n${m.body || ""}`)}`;
    reply.textContent = "↩ Reply by email";
    reply.addEventListener("click", () => { if (!m.read) setRead(m, true); });
    actions.append(reply);
  }
  const toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "btn btn-secondary";
  toggle.textContent = m.read ? "Mark as unread" : "✓ Mark as read";
  toggle.addEventListener("click", () => setRead(m, !m.read));
  const del = document.createElement("button"); del.type = "button"; del.className = "btn btn-danger-soft"; del.textContent = "Delete";
  del.addEventListener("click", () => removeMessage(m));
  actions.append(toggle, del);
  card.append(head, subject, body, actions);
  return card;
}
async function setRead(m, read) {
  try {
    await updateDoc(doc(db, "messages", m.id), { read });
    m.read = read; renderMessages();
  } catch (e) { toast(friendlyError(e), "error"); }
}
async function removeMessage(m) {
  if (!confirm(`Delete this message from ${m.name || m.email || "user"}?`)) return;
  try {
    await deleteDoc(doc(db, "messages", m.id));
    messages = messages.filter(x => x.id !== m.id); renderMessages(); toast("Message deleted.");
  } catch (e) { toast(friendlyError(e), "error"); }
}

// ---- Updates ("আপডেটঃ" bar) ----
async function loadUpdates() {
  const snap = await getDocs(collection(db, "updates"));
  updates = snap.docs.map(d => ({ id: d.id, ...d.data(), date: toDate(d.data().createdAt) }))
    .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  renderUpdates();
}
function renderUpdates() {
  const box = $("updateList"); box.innerHTML = "";
  updates.forEach(u => {
    const row = document.createElement("article"); row.className = "preset-row";
    const info = document.createElement("div"); info.className = "user-cell preset-info";
    const t = document.createElement("strong"); t.textContent = u.title;
    const s = document.createElement("small"); s.textContent = `${fmt(u.date)} · ${(u.body || "").replace(/\s+/g, " ").slice(0, 90)}`;
    info.append(t, s);
    const actions = document.createElement("div"); actions.className = "preset-actions";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "small-action"; edit.title = "Edit"; edit.textContent = "✎";
    edit.addEventListener("click", () => openUpdateModal(u));
    const del = document.createElement("button"); del.type = "button"; del.className = "small-action"; del.title = "Delete"; del.textContent = "⌫";
    del.addEventListener("click", async () => {
      if (!confirm(`Delete "${u.title}"?`)) return;
      try { await deleteDoc(doc(db, "updates", u.id)); updates = updates.filter(x => x.id !== u.id); renderUpdates(); toast("Update deleted."); }
      catch (e) { toast(friendlyError(e), "error"); }
    });
    actions.append(edit, del); row.append(info, actions); box.append(row);
  });
  $("updatesEmpty").classList.toggle("hidden", updates.length > 0);
  $("updateCount").textContent = `${updates.length} update${updates.length === 1 ? "" : "s"} published`;
}
function openUpdateModal(u = null) {
  $("updateForm").reset(); $("updateId").value = u?.id || "";
  $("updateModalTitle").textContent = u ? "Edit update" : "New update";
  $("saveUpdateBtn").textContent = u ? "Update" : "Publish";
  $("updateTitleIn").value = u?.title || ""; $("updateBodyIn").value = u?.body || "";
  $("updateModal").classList.remove("hidden"); $("updateTitleIn").focus();
}
const closeUpdateModal = () => $("updateModal").classList.add("hidden");
$("updateForm").addEventListener("submit", async e => {
  e.preventDefault();
  const title = $("updateTitleIn").value.trim().slice(0, 120), body = $("updateBodyIn").value.trim().slice(0, 3000), id = $("updateId").value;
  if (!title) return toast("Enter a title.", "error");
  const btn = $("saveUpdateBtn"); btn.disabled = true;
  try {
    if (id) await updateDoc(doc(db, "updates", id), { title, body, updatedAt: serverTimestamp() });
    else await addDoc(collection(db, "updates"), { title, body, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    closeUpdateModal(); await loadUpdates(); toast(id ? "Update saved." : "Update published.");
  } catch (err) { toast(friendlyError(err), "error"); }
  finally { btn.disabled = false; }
});
$("addUpdateBtn").addEventListener("click", () => openUpdateModal());
$("closeUpdateBtn").addEventListener("click", closeUpdateModal);
$("cancelUpdateBtn").addEventListener("click", closeUpdateModal);
$("updateModal").addEventListener("click", e => { if (e.target === $("updateModal")) closeUpdateModal(); });


// ---- Reviews ----
let reviews = [], reqSet = new Set();
async function loadReviews() {
  const [rs, qs] = await Promise.all([getDocs(collection(db, "reviews")), getDocs(collection(db, "reviewRequests"))]);
  reviews = rs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
  reqSet = new Set(qs.docs.map(d => d.id));
  renderReviews();
}
function btn(txt, title, fn) { const b = document.createElement("button"); b.type = "button"; b.className = "small-action"; b.title = title; b.textContent = txt; b.addEventListener("click", fn); return b; }
function renderReviews() {
  const box = $("rvAdminList"); box.innerHTML = "";
  const pend = reviews.filter(r => r.status !== "approved").length;
  $("rvBadge").textContent = pend; $("rvBadge").classList.toggle("hidden", pend === 0);
  reviews.forEach(r => {
    const row = document.createElement("article"); row.className = "preset-row";
    const num = document.createElement("span"); num.className = "preset-order"; num.textContent = "★" + (r.rating || 0);
    const info = document.createElement("div"); info.className = "user-cell preset-info";
    const n = document.createElement("strong"); n.textContent = `${r.name || "User"} — ${r.status === "approved" ? "✅ Published" : "⏳ Waiting for approval"}`;
    const s = document.createElement("small"); s.style.whiteSpace = "normal"; s.textContent = r.text || ""; info.append(n, s);
    const act = document.createElement("div"); act.className = "preset-actions";
    act.append(
      btn(r.status === "approved" ? "⏸" : "✔", r.status === "approved" ? "Unpublish" : "Approve", () => saveReview(r, { status: r.status === "approved" ? "pending" : "approved" })),
      btn("✎", "Edit", () => openRvModal(r)),
      btn("⌫", "Delete", async () => { if (!confirm("Delete this review?")) return; try { await deleteDoc(doc(db, "reviews", r.id)); reviews = reviews.filter(x => x.id !== r.id); renderReviews(); toast("Review deleted."); } catch (e) { toast(friendlyError(e), "error"); } }));
    row.append(num, info, act); box.append(row);
  });
  $("rvAdminEmpty").classList.toggle("hidden", reviews.length > 0);
  $("rvCount").textContent = `${reviews.length} review${reviews.length === 1 ? "" : "s"} · ${pend} waiting`;
  const reviewed = new Set(reviews.map(r => r.id)), no = users.filter(u => !reviewed.has(u.id));
  const nb = $("rvNoList"); nb.innerHTML = "";
  no.forEach(u => {
    const row = document.createElement("article"); row.className = "preset-row";
    const info = document.createElement("div"); info.className = "user-cell preset-info";
    const n = document.createElement("strong"); n.textContent = u.name || (u.email || "").split("@")[0] || "User";
    const s = document.createElement("small"); s.textContent = u.email || ""; info.append(n, s);
    const act = document.createElement("div"); act.className = "preset-actions";
    act.append(reqSet.has(u.id) ? btn("✓ Requested", "Cancel request", () => sendReq(u.id, false)) : btn("📨 Request", "Send review request", () => sendReq(u.id, true)));
    row.append(info, act); nb.append(row);
  });
  $("rvNoCount").textContent = ` ${no.length} user${no.length === 1 ? "" : "s"}`;
}
async function sendReq(uid, on) {
  try { if (on) { await setDoc(doc(db, "reviewRequests", uid), { uid, sentAt: serverTimestamp() }); reqSet.add(uid); } else { await deleteDoc(doc(db, "reviewRequests", uid)); reqSet.delete(uid); } renderReviews(); toast(on ? "Request sent — the user sees it next time they open the app." : "Request cancelled."); }
  catch (e) { toast(friendlyError(e), "error"); }
}
$("rvReqAll").addEventListener("click", async () => {
  const reviewed = new Set(reviews.map(r => r.id)), todo = users.filter(u => !reviewed.has(u.id) && !reqSet.has(u.id));
  if (!todo.length) return toast("Everyone has been asked already.");
  if (!confirm(`Send a review request to ${todo.length} user(s)?`)) return;
  try { for (const u of todo) { await setDoc(doc(db, "reviewRequests", u.id), { uid: u.id, sentAt: serverTimestamp() }); reqSet.add(u.id); } renderReviews(); toast(`Requests sent to ${todo.length} user(s).`); }
  catch (e) { renderReviews(); toast(friendlyError(e), "error"); }
});
async function saveReview(r, patch) {
  const d = { uid: r.uid || r.id, name: r.name || "User", rating: r.rating, text: r.text, status: r.status, createdAt: r.createdAt || serverTimestamp(), updatedAt: serverTimestamp(), ...patch };
  try { await setDoc(doc(db, "reviews", r.id), d); await loadReviews(); toast(d.status === "approved" ? "Review is published." : "Review saved."); } catch (e) { toast(friendlyError(e), "error"); }
}
function openRvModal(r) {
  $("rvId").value = r.id; $("rvNameIn").value = r.name || ""; $("rvRateIn").value = r.rating || 5; $("rvTextIn").value = r.text || ""; $("rvOkIn").checked = r.status === "approved";
  $("rvModal").classList.remove("hidden"); $("rvTextIn").focus();
}
const closeRvModal = () => $("rvModal").classList.add("hidden");
$("rvForm").addEventListener("submit", async e => {
  e.preventDefault();
  const r = reviews.find(x => x.id === $("rvId").value); if (!r) return;
  await saveReview(r, { name: $("rvNameIn").value.trim().slice(0, 60), rating: Math.min(5, Math.max(1, parseInt($("rvRateIn").value, 10) || 5)), text: $("rvTextIn").value.trim().slice(0, 500), status: $("rvOkIn").checked ? "approved" : "pending" });
  closeRvModal();
});
$("closeRvBtn").addEventListener("click", closeRvModal); $("cancelRvBtn").addEventListener("click", closeRvModal);
$("rvModal").addEventListener("click", e => { if (e.target === $("rvModal")) closeRvModal(); });

// ---- Tutorial videos ----
async function loadTuts() {
  const snap = await getDocs(collection(db, "tutorials"));
  tuts = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.title).localeCompare(String(b.title)));
  renderTuts();
}
function renderTuts() {
  const box = $("tutList"); box.innerHTML = "";
  tuts.forEach((t, i) => {
    const v = parseVideo(t.url);
    const row = document.createElement("article"); row.className = "preset-row";
    const num = document.createElement("span"); num.className = "preset-order"; num.textContent = t.order ?? i + 1;
    const info = document.createElement("div"); info.className = "user-cell preset-info";
    const n = document.createElement("strong"); n.textContent = t.title;
    const s = document.createElement("small"); s.textContent = `${t.showPublic ? "🌐 Public page · " : "🔒 After login · "}${v?.platform || "Invalid link"} · ${hostOf(t.url)}`;
    info.append(n, s);
    const actions = document.createElement("div"); actions.className = "preset-actions";
    const open = document.createElement("a"); open.className = "small-action"; open.href = v?.open || "#"; open.target = "_blank"; open.rel = "noopener noreferrer"; open.title = "Open"; open.textContent = "↗";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "small-action"; edit.title = "Edit"; edit.textContent = "✎"; edit.addEventListener("click", () => openTutModal(t));
    const del = document.createElement("button"); del.type = "button"; del.className = "small-action"; del.title = "Delete"; del.textContent = "⌫";
    del.addEventListener("click", async () => {
      if (!confirm(`Delete "${t.title}"?`)) return;
      try { await deleteDoc(doc(db, "tutorials", t.id)); tuts = tuts.filter(x => x.id !== t.id); renderTuts(); toast("Video removed."); } catch (e) { toast(friendlyError(e), "error"); }
    });
    actions.append(open, edit, del); row.append(num, info, actions); box.append(row);
  });
  $("tutEmpty").classList.toggle("hidden", tuts.length > 0);
  $("tutCount").textContent = `${tuts.length} tutorial video${tuts.length === 1 ? "" : "s"}`;
}
function openTutModal(t = null) {
  $("tutForm").reset(); $("tutId").value = t?.id || "";
  $("tutModalTitle").textContent = t ? "Edit video" : "Add video";
  $("tutTitleIn").value = t?.title || ""; $("tutUrlIn").value = t?.url || ""; $("tutNoteIn").value = t?.note || ""; $("tutPublicIn").checked = !!t?.showPublic; $("tutOrderIn").value = t?.order ?? tuts.length + 1;
  $("tutDetect").textContent = ""; $("tutModal").classList.remove("hidden"); $("tutTitleIn").focus();
}
const closeTutModal = () => $("tutModal").classList.add("hidden");
$("tutUrlIn").addEventListener("input", () => {
  const v = parseVideo($("tutUrlIn").value);
  $("tutDetect").textContent = !$("tutUrlIn").value ? "" : !v ? "⚠ Enter a full https:// link." : v.embed ? `✔ ${v.platform} video detected — plays inside the app.` : "ℹ Not YouTube/Facebook/Vimeo — it will open in a new tab.";
});
$("tutForm").addEventListener("submit", async e => {
  e.preventDefault();
  const title = $("tutTitleIn").value.trim().slice(0, 100), v = parseVideo($("tutUrlIn").value), note = $("tutNoteIn").value.trim().slice(0, 300);
  const order = Math.min(999, Math.max(1, parseInt($("tutOrderIn").value, 10) || tuts.length + 1)), id = $("tutId").value;
  if (!title) return toast("Enter a title.", "error");
  if (!v) return toast("Enter a valid https:// video link.", "error");
  const btn = $("saveTutBtn"); btn.disabled = true;
  const payload = { title, url: v.open.slice(0, 500), note, order, showPublic: $("tutPublicIn").checked, updatedAt: serverTimestamp() };
  try {
    if (id) await updateDoc(doc(db, "tutorials", id), payload); else await addDoc(collection(db, "tutorials"), { ...payload, createdAt: serverTimestamp() });
    closeTutModal(); await loadTuts(); toast(id ? "Video updated." : "Video added.");
  } catch (err) { toast(friendlyError(err), "error"); } finally { btn.disabled = false; }
});
$("addTutBtn").addEventListener("click", () => openTutModal());
$("closeTutBtn").addEventListener("click", closeTutModal);
$("cancelTutBtn").addEventListener("click", closeTutModal);
$("tutModal").addEventListener("click", e => { if (e.target === $("tutModal")) closeTutModal(); });

// ---- Recommended (preset) websites shown to all users ----
async function loadPresets() {
  const snap = await getDocs(collection(db, "presetSites"));
  presets = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(String(b.name)));
  renderPresets();
}
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } }
function renderPresets() {
  const box = $("presetList");
  box.innerHTML = "";
  presets.forEach((p, i) => {
    const row = document.createElement("article"); row.className = "preset-row";
    const num = document.createElement("span"); num.className = "preset-order"; num.textContent = p.order ?? i + 1;
    const img = document.createElement("img"); img.className = "site-favicon"; img.alt = ""; img.loading = "lazy";
    img.src = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(p.url)}&sz=128`;
    img.onerror = () => { img.src = "./assets/default-icon.svg"; };
    const info = document.createElement("div"); info.className = "user-cell preset-info";
    const name = document.createElement("strong"); name.textContent = p.name;
    const url = document.createElement("small"); url.textContent = (p.showPublic ? "🌐 Public page · " : "") + hostOf(p.url) + (p.note ? ` · ${p.note}` : "");
    info.append(name, url);
    const actions = document.createElement("div"); actions.className = "preset-actions";
    const open = document.createElement("a"); open.className = "small-action"; open.href = /^https?:\/\//i.test(p.url) ? p.url : "#";
    open.target = "_blank"; open.rel = "noopener noreferrer"; open.title = "Open"; open.textContent = "↗";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "small-action"; edit.title = "Edit"; edit.textContent = "✎";
    edit.addEventListener("click", () => openPresetModal(p));
    const del = document.createElement("button"); del.type = "button"; del.className = "small-action"; del.title = "Delete"; del.textContent = "⌫";
    del.addEventListener("click", () => removePreset(p));
    actions.append(open, edit, del);
    row.append(num, img, info, actions);
    box.append(row);
  });
  $("presetsEmpty").classList.toggle("hidden", presets.length > 0);
  $("presetCount").textContent = `${presets.length} recommended website${presets.length === 1 ? "" : "s"} for subscribers · ${presets.filter(p => p.showPublic).length}/6 on the public home page`;
}
function openPresetModal(p = null) {
  $("presetForm").reset();
  $("presetId").value = p?.id || "";
  $("presetModalTitle").textContent = p ? "Edit website" : "Add a website";
  $("savePresetBtn").textContent = p ? "Update website" : "Save website";
  $("presetName").value = p?.name || "";
  $("presetUrl").value = p?.url || "";
  $("presetNote").value = p?.note || "";
  $("presetOrder").value = p?.order ?? presets.length + 1;
  $("presetPublic").checked = !!p?.showPublic;
  $("presetModal").classList.remove("hidden");
  $("presetName").focus();
}
function closePresetModal() { $("presetModal").classList.add("hidden"); }
async function removePreset(p) {
  if (!confirm(`Remove "${p.name}" from all users' dashboards?`)) return;
  try {
    await deleteDoc(doc(db, "presetSites", p.id));
    presets = presets.filter(x => x.id !== p.id); renderPresets(); toast("Website removed for all users.");
  } catch (e) { toast(friendlyError(e), "error"); }
}
$("presetForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("presetName").value.trim().slice(0, 60);
  const url = validUrl($("presetUrl").value);
  const note = $("presetNote").value.trim().slice(0, 100);
  const order = Math.min(999, Math.max(1, parseInt($("presetOrder").value, 10) || presets.length + 1));
  if (!name) return toast("Enter a website name.", "error");
  if (!url) { $("presetUrl").focus(); return toast("Enter a valid website address, e.g. example.com/login", "error"); }
  $("presetUrl").value = url;
  const btn = $("savePresetBtn"); btn.disabled = true;
  const id = $("presetId").value;
  const showPublic = $("presetPublic").checked;
  if (showPublic && presets.filter(p => p.showPublic && p.id !== id).length >= 6) { btn.disabled = false; return toast("Only 6 websites can be shown on the public page. Untick another one first.", "error"); }
  const payload = { name, url, note, order, showPublic, updatedAt: serverTimestamp() };
  try {
    if (id) await updateDoc(doc(db, "presetSites", id), payload);
    else await addDoc(collection(db, "presetSites"), { ...payload, createdAt: serverTimestamp() });
    closePresetModal();
    await loadPresets();
    toast(id ? "Website updated for all users." : "Website added to all users' dashboards.");
  } catch (err) { toast(friendlyError(err), "error"); }
  finally { btn.disabled = false; }
});
["addPresetBtn", "emptyAddPresetBtn"].forEach(id => $(id).addEventListener("click", () => openPresetModal()));
$("closePresetBtn").addEventListener("click", closePresetModal);
$("cancelPresetBtn").addEventListener("click", closePresetModal);
$("presetModal").addEventListener("click", e => { if (e.target === $("presetModal")) closePresetModal(); });

// ---- Ad banners (up to 10 slots: slot1 … slot10, shown in slot order) ----
const AD_SLOTS = Array.from({ length: 10 }, (_, i) => `slot${i + 1}`);
const adDraft = {};   // slotId -> new image data URL chosen but not yet saved
let adData = {};      // slotId -> saved banner data
let adOpen = new Set(); // slots shown in the editor (saved ones + newly added)
function isHttp(u) { return /^https?:\/\//i.test(String(u || "")); }
function slotEl(id) { return document.querySelector(`.ad-slot-card[data-slot="${id}"]`); }
function setPreview(card, src) {
  const img = card.querySelector(".ad-preview-img");
  img.classList.toggle("hidden", !src);
  card.querySelector(".ad-preview-empty").classList.toggle("hidden", !!src);
  if (src) img.src = src; else img.removeAttribute("src");
}
async function loadAds() {
  const snap = await getDocs(collection(db, "ads"));
  adData = {};
  snap.docs.forEach(d => { if (AD_SLOTS.includes(d.id)) adData[d.id] = d.data(); });
  adOpen = new Set(Object.keys(adData));
  Object.keys(adDraft).forEach(k => delete adDraft[k]);
  renderAdSlots();
}
function renderAdSlots() {
  const box = $("adSlots");
  box.innerHTML = "";
  const open = AD_SLOTS.filter(id => adOpen.has(id));
  open.forEach((id, n) => box.append(adSlotCard(id, n + 1)));
  const saved = Object.keys(adData).length;
  $("adsEmpty").classList.toggle("hidden", open.length > 0);
  $("addAdBtn").disabled = open.length >= AD_SLOTS.length;
  $("addAdBtn").textContent = open.length >= AD_SLOTS.length ? "Maximum 10 banners" : "＋ Add banner";
  $("adCount").textContent = `${saved} of 10 banners saved${saved > 3 ? " · slider is on" : ""}`;
}
function adSlotCard(id, position) {
  const a = adData[id] || {};
  const card = document.createElement("article");
  card.className = "settings-card ad-slot-card"; card.dataset.slot = id;
  card.innerHTML = `
    <div class="settings-card-head"><div><h2>Banner ${position}${adData[id] ? "" : ' <span class="muted">(new)</span>'}</h2><p>675 × 450 px · any image type</p></div>
      <label class="switch"><input type="checkbox" class="ad-active"><span></span> Show</label></div>
    <div class="ad-preview"><img class="ad-preview-img hidden" alt=""><span class="ad-preview-empty">No image</span></div>
    <label>Upload image</label>
    <input type="file" class="ad-file" accept="image/*">
    <label>…or image URL</label>
    <input type="text" class="ad-image-url" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="example.com/banner.jpg" data-auto-https>
    <label>Link when clicked <span class="muted">(optional)</span></label>
    <input type="text" class="ad-link" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="advertiser-website.com" data-auto-https>
    <label>Banner title <span class="muted">(for accessibility)</span></label>
    <input type="text" class="ad-title" maxlength="100" placeholder="e.g. 50% off this week">
    <div class="ad-slot-actions"><button type="button" class="btn btn-primary ad-save">Save banner</button><button type="button" class="btn btn-danger-soft ad-clear">Remove</button></div>`;
  card.querySelector(".ad-active").checked = a.active !== false;
  card.querySelector(".ad-image-url").value = a.imageUrl || "";
  card.querySelector(".ad-link").value = a.link || "";
  card.querySelector(".ad-title").value = a.title || "";
  setPreview(card, adDraft[id] || a.imageData || (isHttp(a.imageUrl) ? a.imageUrl : ""));
  wireAdCard(card, id);
  return card;
}
function addBannerSlot() {
  const free = AD_SLOTS.find(id => !adOpen.has(id));
  if (!free) return toast("You can add up to 10 banners.", "error");
  adOpen.add(free);
  renderAdSlots();
  const card = slotEl(free);
  card?.scrollIntoView({ behavior: "smooth", block: "center" });
  card?.querySelector(".ad-file").focus();
}
$("addAdBtn").addEventListener("click", addBannerSlot);
$("emptyAddAdBtn").addEventListener("click", addBannerSlot);
// Prepare an uploaded image for a Firestore document (max ~900 KB).
// GIFs/SVGs (up to ~650 KB) and other files under ~220 KB are kept exactly as uploaded (animated GIFs keep moving);
// larger ones are resized to 1000 px wide (sharp at the size banners are shown, even on high-density screens) and compressed.
const MAX_DATA = 900000;
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Could not read the image."));
    r.readAsDataURL(file);
  });
}
async function prepareImage(file) {
  const original = await readAsDataURL(file);
  // Some formats arrive without a proper type; label them as images so they display.
  const data = original.startsWith("data:image/") ? original : original.replace(/^data:[^;,]*/, `data:${guessImageType(file.name)}`);
  const keepAsIs = /^data:image\/(gif|svg\+xml)/.test(data) ? data.length <= MAX_DATA : data.length <= 300000;
  if (keepAsIs) {
    await new Promise((resolve, reject) => { const i = new Image(); i.onload = resolve; i.onerror = () => reject(new Error("This image format can't be shown in your browser. Please convert it to JPG or PNG.")); i.src = data; });
    return data;
  }
  return compressImage(data);
}
function guessImageType(name) {
  const ext = String(name).split(".").pop().toLowerCase();
  return ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", avif: "image/avif", heic: "image/heic", heif: "image/heif", tif: "image/tiff", tiff: "image/tiff" })[ext] || "image/png";
}
function isImageFile(file) {
  return file.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|svg|bmp|ico|avif|heic|heif|tiff?)$/i.test(file.name);
}
function compressImage(src) {
  return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error("This image format can't be opened in your browser. Please convert it to JPG or PNG."));
      img.onload = () => {
        const w = img.naturalWidth || 1000, h = img.naturalHeight || 667; // SVGs may have no size
        const scale = Math.min(1, 1000 / w);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // WEBP keeps transparency and is small; browsers that can't make WEBP fall back to JPEG.
        let q = 0.85, out = canvas.toDataURL("image/webp", q);
        const fmt = out.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
        if (fmt === "image/jpeg") { ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); out = canvas.toDataURL(fmt, q); }
        while (out.length > MAX_DATA && q > 0.35) { q -= 0.1; out = canvas.toDataURL(fmt, q); }
        if (out.length > MAX_DATA) return reject(new Error("Image is too large. Please use a smaller image."));
        resolve(out);
      };
      img.src = src;
  });
}
function wireAdCard(card, id) {
  card.querySelector(".ad-file").addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isImageFile(file)) return toast("Please choose an image file.", "error");
    try {
      adDraft[id] = await prepareImage(file);
      card.querySelector(".ad-image-url").value = "";
      setPreview(card, adDraft[id]);
    } catch (err) { toast(err.message, "error"); e.target.value = ""; }
  });
  card.querySelector(".ad-image-url").addEventListener("input", e => {
    const u = e.target.value.trim();
    if (isHttp(u)) { delete adDraft[id]; card.querySelector(".ad-file").value = ""; setPreview(card, u); }
  });
  card.querySelector(".ad-save").addEventListener("click", async () => {
    const rawImage = card.querySelector(".ad-image-url").value.trim();
    const rawLink = card.querySelector(".ad-link").value.trim();
    const imageUrl = rawImage ? validUrl(rawImage) : "";
    const link = rawLink ? validUrl(rawLink) : "";
    if (rawImage && !imageUrl) return toast("Enter a valid image address, e.g. example.com/banner.jpg", "error");
    if (rawLink && !link) return toast("Enter a valid link address, e.g. advertiser-website.com", "error");
    const existing = adData[id] || {};
    const imageData = adDraft[id] ?? (imageUrl ? "" : (existing.imageData || ""));
    if (!imageData && !imageUrl) return toast("Upload an image or enter an image URL.", "error");
    const btn = card.querySelector(".ad-save"); btn.disabled = true;
    try {
      await setDoc(doc(db, "ads", id), {
        imageData, imageUrl: imageData ? "" : imageUrl, link,
        title: card.querySelector(".ad-title").value.trim().slice(0, 100),
        active: card.querySelector(".ad-active").checked,
        updatedAt: serverTimestamp()
      });
      await loadAds();
      toast("Banner saved. Users will see it on their dashboard.");
    } catch (err) { toast(friendlyError(err), "error"); btn.disabled = false; }
  });
  card.querySelector(".ad-clear").addEventListener("click", async () => {
    if (!adData[id]) { delete adDraft[id]; adOpen.delete(id); renderAdSlots(); return; }
    if (!confirm("Remove this banner from all users' dashboards?")) return;
    try { await deleteDoc(doc(db, "ads", id)); await loadAds(); toast("Banner removed."); }
    catch (err) { toast(friendlyError(err), "error"); }
  });
}

// ---- Subscription settings and payments ----
let payments = [];
let billQr = "";
function setQr(src) { billQr = src; $("billQrImg").src = src || ""; $("billQrBox").classList.toggle("hidden", !src); }
$("billQrDel").addEventListener("click", () => { setQr(""); $("billQrFile").value = ""; $("billQrOn").checked = false; });
$("billQrFile").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 480 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    let url = c.toDataURL("image/png"); if (url.length > 300000) url = c.toDataURL("image/jpeg", 0.88);
    if (url.length > 380000) throw new Error("big");
    setQr(url); toast("QR loaded. Press Save subscription settings.");
  } catch { toast("Could not read that image. Try a smaller PNG or JPG.", "error"); e.target.value = ""; }
});
async function loadBillingSettings() {
  const snap = await getDoc(doc(db, "config", "billing"));
  const d = snap.exists() ? snap.data() : {};
  $("billEnabled").checked = d.enabled === true;
  $("billPrice").value = d.price ?? 10;
  $("billBkash").value = d.bkash || "01847163404";
  $("billTrial").value = d.trialDays ?? 7;
  billingCfg = normalizeBilling(d); renderReminders();
  $("billLinkOn").checked = d.linkOn === undefined ? true : d.linkOn === true;
  $("billLink").value = d.payLink === undefined ? "https://request.pay.bka.sh/XR1tD1xi" : (d.payLink || "");
  $("billQrOn").checked = d.qrOn === true;
  setQr(d.qrImage || "");
  const l = toDate(d.launchAt);
  $("billLaunch").textContent = d.enabled && l ? `Subscriptions started on ${fmt(l)}. Accounts created earlier get their free trial from this date.` : "";
}
$("saveBillBtn").addEventListener("click", async () => {
  const price = Number($("billPrice").value), trialDays = Number($("billTrial").value);
  const bkash = $("billBkash").value.replace(/[^\d+]/g, "");
  const enabled = $("billEnabled").checked;
  if (!(price > 0)) return toast("Enter a monthly price above 0.", "error");
  if (!(trialDays >= 0 && trialDays <= 365)) return toast("Free trial must be 0 to 365 days.", "error");
  if (bkash.replace(/\D/g, "").length < 10) return toast("Enter the bKash number.", "error");
  const payLink = $("billLink").value.trim(), linkOn = $("billLinkOn").checked, qrOn = $("billQrOn").checked;
  if (payLink && !/^https:\/\/[^\s]+$/.test(payLink)) return toast("The payment link must start with https://", "error");
  if (linkOn && !payLink) return toast("Enter the payment link, or switch it off.", "error");
  if (qrOn && !billQr) return toast("Upload the Bangla QR image, or switch it off.", "error");
  try {
    const ref = doc(db, "config", "billing");
    const prev = await getDoc(ref);
    const wasOn = prev.exists() && prev.data().enabled === true;
    const data = { enabled, price, bkash, trialDays, linkOn, payLink, qrOn, qrImage: billQr, updatedAt: serverTimestamp() };
    if (enabled && !wasOn) data.launchAt = serverTimestamp();   // trial for existing users starts when you switch on
    await setDoc(ref, data, { merge: true });
    toast("Subscription settings saved.");
    loadBillingSettings();
  } catch (e) { toast(friendlyError(e), "error"); }
});

async function loadPayments() {
  const snap = await getDocs(collection(db, "payments"));
  payments = snap.docs.map(d => ({ id: d.id, ...d.data(), date: toDate(d.data().createdAt) }))
    .sort((a, b) => ((a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1)) || (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  renderPayments();
  renderReminders();
}
function renderPayments() {
  const pending = payments.filter(p => p.status === "pending").length;
  $("payBadge").textContent = pending; $("payBadge").classList.toggle("hidden", pending === 0);
  const box = $("paymentList"); box.innerHTML = "";
  payments.forEach(p => {
    const card = document.createElement("article"); card.className = `message-card ${p.status === "pending" ? "unread" : ""}`;
    const head = document.createElement("div"); head.className = "message-head";
    const who = document.createElement("div"); who.className = "user-cell";
    const n = document.createElement("strong"); n.textContent = p.name || (p.email || "").split("@")[0] || "User";
    const em = document.createElement("small"); em.textContent = p.email || "";
    who.append(n, em);
    const meta = document.createElement("div"); meta.className = "message-meta";
    const pill = document.createElement("span"); pill.className = "new-pill"; pill.textContent = p.status === "pending" ? "Pending" : p.status === "approved" ? "Approved" : "Rejected";
    const dt = document.createElement("small"); dt.textContent = fmt(p.date);
    meta.append(pill, dt); head.append(who, meta);
    const h = document.createElement("h3"); h.textContent = `TrxID ${p.id} · ৳${p.amount}`;
    const body = document.createElement("p"); body.className = "message-body"; body.textContent = `bKash number: ${p.sender}`;
    const actions = document.createElement("div"); actions.className = "message-actions";
    if (p.status === "pending") {
      const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn btn-primary"; ok.textContent = "✓ Approve (+30 days)";
      ok.addEventListener("click", () => reviewPayment(p, true));
      const no = document.createElement("button"); no.type = "button"; no.className = "btn btn-danger-soft"; no.textContent = "Reject";
      no.addEventListener("click", () => reviewPayment(p, false));
      actions.append(ok, no);
    }
    card.append(head, h, body, actions); box.append(card);
  });
  $("paymentsEmpty").classList.toggle("hidden", payments.length > 0);
}
async function reviewPayment(p, approve) {
  if (!confirm(approve ? `Approve TrxID ${p.id}? Make sure you received ৳${p.amount} in bKash.` : `Reject TrxID ${p.id}?`)) return;
  try {
    if (approve) {
      const subRef = doc(db, "subscriptions", p.uid);
      const cur = await getDoc(subRef);
      const curEnd = cur.exists() ? toDate(cur.data().paidUntil) : null;
      const base = curEnd && curEnd.getTime() > Date.now() ? curEnd.getTime() : Date.now();
      await setDoc(subRef, { paidUntil: new Date(base + 30 * DAY), lastTrx: p.id, updatedAt: serverTimestamp() }, { merge: true });
    }
    await updateDoc(doc(db, "payments", p.id), { status: approve ? "approved" : "rejected", reviewedAt: serverTimestamp() });
    p.status = approve ? "approved" : "rejected";
    renderPayments(); toast(approve ? "Approved. The user now has 30 more days." : "Rejected.");
  } catch (e) { toast(friendlyError(e), "error"); }
}

// ---- Contact settings ----
async function loadContactSettings() {
  const snap = await getDoc(doc(db, "config", "contact"));
  const data = snap.exists() ? snap.data() : {};
  $("contactEmail").value = data.email || "";
  $("contactWhatsapp").value = data.whatsapp || "";
}
$("saveContactBtn").addEventListener("click", async () => {
  const email = $("contactEmail").value.trim();
  const whatsapp = $("contactWhatsapp").value.replace(/[^\d+]/g, "");
  if (email && !EMAIL_RE.test(email)) return toast("Please enter a valid email address.", "error");
  if (whatsapp && whatsapp.replace(/\D/g, "").length < 8) return toast("Enter the WhatsApp number with country code, e.g. 8801XXXXXXXXX.", "error");
  try {
    await setDoc(doc(db, "config", "contact"), { email, whatsapp, updatedAt: serverTimestamp() }, { merge: true });
    toast("Contact details saved.");
  } catch (e) { toast(friendlyError(e), "error"); }
});

document.querySelectorAll(".nav-item[data-view]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));
document.querySelectorAll(".filter-tab").forEach(b => b.addEventListener("click", () => {
  messageFilter = b.dataset.filter;
  document.querySelectorAll(".filter-tab").forEach(x => x.classList.toggle("active", x === b));
  renderMessages();
}));
window.addEventListener("mlp:textsize", e => toast(`Text size: ${({ small: "Small", medium: "Medium", large: "Large" })[e.detail]}`));

$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("authEmail").value.trim(), $("authPassword").value); }
  catch (err) { toast(friendlyError(err), "error"); }
});
$("googleBtn").addEventListener("click", async () => {
  try { await signInWithPopup(auth, googleProvider); }
  catch (err) { toast(friendlyError(err), "error"); }
});
document.querySelectorAll("[data-signout]").forEach(b => b.addEventListener("click", () => signOut(auth)));
$("userSearch").addEventListener("input", renderUsers);
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("refreshBtn").addEventListener("click", async () => {
  const r = await Promise.allSettled([loadUsers(), loadMessages(), loadPresets(), loadPayments()]);
  const bad = r.find(x => x.status === "rejected");
  bad ? toast(friendlyError(bad.reason), "error") : toast("Refreshed.");
});

onAuthStateChanged(auth, async user => {
  if (!user) { show("authScreen"); return; }
  show("loadingScreen");
  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));
    if (!adminDoc.exists()) {
      $("deniedText").textContent = `${user.email || "This account"} is not an administrator. (User ID: ${user.uid})`;
      show("deniedScreen");
      return;
    }
    const name = user.displayName || (user.email || "Admin").split("@")[0];
    $("adminName").textContent = name;
    $("adminEmail").textContent = user.email || "";
    $("adminAvatar").textContent = (name[0] || "A").toUpperCase();
    show("adminShell");
    const r = await Promise.allSettled([loadUsers(), loadMessages(), loadPresets(), loadUpdates(), loadTuts(), loadReviews(), loadAds(), loadPayments(), loadBillingSettings(), loadContactSettings(), loadSubs()]);
    renderReviews();
    const bad = r.find(x => x.status === "rejected");
    if (bad) { console.error(bad.reason); toast(friendlyError(bad.reason), "error"); }
  } catch (e) {
    console.error(e);
    $("deniedText").textContent = friendlyError(e);
    show("deniedScreen");
  }
});

// ---- Subscription data, reminders and Excel export ----
let subs = new Map();
let billingCfg = normalizeBilling();
async function loadSubs() {
  const snap = await getDocs(collection(db, "subscriptions"));
  subs = new Map(snap.docs.map(d => { const x = d.data(); return [d.id, { paidUntil: toDate(x.paidUntil), reminded: x.reminded || {} }]; }));
  renderReminders();
}
const SITE_URL = new URL("./", location.href).href.replace(/admin\.html.*$/, "");
function renderReminders() {
  const box = $("remList"); if (!box) return;
  const list = dueReminders({ users, subs, billing: billingCfg });
  const open = list.filter(r => !r.sent).length;
  $("remBadge").textContent = open; $("remBadge").classList.toggle("hidden", open === 0);
  box.innerHTML = "";
  list.forEach(r => {
    const t = reminderText(r, billingCfg, SITE_URL);
    const card = document.createElement("article"); card.className = `message-card ${r.sent ? "" : "unread"}`;
    const head = document.createElement("div"); head.className = "message-head";
    const who = document.createElement("div"); who.className = "user-cell";
    const n = document.createElement("strong"); n.textContent = r.u.name || (r.u.email || "").split("@")[0] || "User";
    const em = document.createElement("small"); em.textContent = `${r.u.email || ""} · ${r.u.whatsapp || "no WhatsApp"}`;
    who.append(n, em);
    const meta = document.createElement("div"); meta.className = "message-meta";
    const pill = document.createElement("span"); pill.className = "new-pill"; pill.textContent = r.sent ? "Sent" : "To send";
    const dt = document.createElement("small"); dt.textContent = `${r.mode === "trial" ? "Trial" : "Subscription"} ends ${fmt(r.until)}`;
    meta.append(pill, dt); head.append(who, meta);
    const h = document.createElement("h3"); h.textContent = `${r.mode === "trial" ? "Free trial" : "Subscription"}: ${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"} left`;
    const actions = document.createElement("div"); actions.className = "message-actions";
    const wa = waLink(r.u.whatsapp, t.body), ml = mailLink(r.u.email, t.subject, t.body);
    if (wa) actions.append(actionLink("WhatsApp", wa, "btn btn-primary"));
    if (ml) actions.append(actionLink("Email", ml, "btn btn-secondary"));
    const done = document.createElement("button"); done.type = "button"; done.className = "btn btn-secondary"; done.textContent = r.sent ? "Mark as not sent" : "✓ Mark as sent";
    done.addEventListener("click", async () => {
      try {
        await setDoc(doc(db, "subscriptions", r.u.id), { reminded: { [r.key]: r.sent ? false : true }, updatedAt: serverTimestamp() }, { merge: true });
        const cur = subs.get(r.u.id) || { paidUntil: null, reminded: {} }; cur.reminded = { ...cur.reminded, [r.key]: !r.sent }; subs.set(r.u.id, cur);
        renderReminders();
      } catch (e) { toast(friendlyError(e), "error"); }
    });
    actions.append(done);
    card.append(head, h, actions); box.append(card);
  });
  $("remEmpty").classList.toggle("hidden", list.length > 0);
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Could not load the Excel library. Check your internet connection.")); document.head.append(s); });
}
$("exportXlsBtn").addEventListener("click", async () => {
  const btn = $("exportXlsBtn"); btn.disabled = true;
  try {
    await Promise.allSettled([loadSubs(), loadPayments(), loadBillingSettings()]);
    if (!window.XLSX) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
    const sheets = buildSheets({ users, subs, payments, billing: billingCfg });
    const wb = window.XLSX.utils.book_new();
    Object.entries(sheets).forEach(([name, rows]) => {
      const ws = window.XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = rows[0].map((_, c) => ({ wch: Math.min(34, Math.max(10, ...rows.map(r => String(r[c] ?? "").length)) + 2) }));
      window.XLSX.utils.book_append_sheet(wb, ws, name);
    });
    window.XLSX.writeFile(wb, `My-Portal-Users-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast("Excel file downloaded. Upload it to Google Drive to keep a copy.");
  } catch (e) { toast(friendlyError(e), "error"); } finally { btn.disabled = false; }
});
