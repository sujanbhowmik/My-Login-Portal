// My Login Portal - Admin panel
// Access is controlled by Firestore rules: only users with a document at admins/{uid} can read the user list.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence,
  signInWithPopup, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
await setPersistence(auth, browserLocalPersistence);

const $ = (id) => document.getElementById(id);
let users = [];
let messages = [];
let presets = [];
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
function renderUsers() {
  const q = $("userSearch").value.trim().toLowerCase();
  const list = users.filter(u => `${u.name || ""} ${u.email || ""}`.toLowerCase().includes(q));
  const tbody = $("userRows");
  tbody.innerHTML = "";
  list.forEach((u, i) => {
    const tr = document.createElement("tr");
    const cells = [
      String(i + 1),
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
      } else {
        td.textContent = text;
        td.dataset.label = ["#", "", "Sign-in", "Joined", "Last login"][idx];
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
  $("pageHeading").textContent = ({ users: "Users", messages: "Messages", presets: "Recommended websites", settings: "Settings" })[view] || "Users";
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
    const url = document.createElement("small"); url.textContent = hostOf(p.url) + (p.note ? ` · ${p.note}` : "");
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
  $("presetCount").textContent = `${presets.length} recommended website${presets.length === 1 ? "" : "s"} shown to all users`;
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
  let url = $("presetUrl").value.trim();
  const note = $("presetNote").value.trim().slice(0, 100);
  const order = Math.min(999, Math.max(1, parseInt($("presetOrder").value, 10) || presets.length + 1));
  if (!name) return toast("Enter a website name.", "error");
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  let parsed;
  try { parsed = new URL(url); } catch { return toast("Enter a valid website address.", "error"); }
  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname.includes(".")) return toast("Enter a valid website address.", "error");
  const btn = $("savePresetBtn"); btn.disabled = true;
  const id = $("presetId").value;
  const payload = { name, url: parsed.href, note, order, updatedAt: serverTimestamp() };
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
  const r = await Promise.allSettled([loadUsers(), loadMessages(), loadPresets()]);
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
    const r = await Promise.allSettled([loadUsers(), loadMessages(), loadPresets(), loadContactSettings()]);
    const bad = r.find(x => x.status === "rejected");
    if (bad) { console.error(bad.reason); toast(friendlyError(bad.reason), "error"); }
  } catch (e) {
    console.error(e);
    $("deniedText").textContent = friendlyError(e);
    show("deniedScreen");
  }
});
