// My Login Portal - Admin panel
// Access is controlled by Firestore rules: only users with a document at admins/{uid} can read the user list.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence,
  signInWithPopup, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp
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
  $("pageHeading").textContent = ({ users: "Users", messages: "Messages", settings: "Settings" })[view] || "Users";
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
  const r = await Promise.allSettled([loadUsers(), loadMessages()]);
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
    const r = await Promise.allSettled([loadUsers(), loadMessages(), loadContactSettings()]);
    const bad = r.find(x => x.status === "rejected");
    if (bad) { console.error(bad.reason); toast(friendlyError(bad.reason), "error"); }
  } catch (e) {
    console.error(e);
    $("deniedText").textContent = friendlyError(e);
    show("deniedScreen");
  }
});
