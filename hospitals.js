// হাসপাতাল, অ্যাম্বুলেন্স ও থানা — pick a district to list its hospitals, ambulance services or police stations.
// Data comes live from OpenStreetMap (Overpass API), searched inside the district's boundary.
// Results are cached in the browser for 7 days. Phone numbers are shown only when OpenStreetMap has them.
import { DISTRICTS } from "./districts-data.js";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
const CACHE = "mlp_hosp_";
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE = 30;

const $ = id => document.getElementById(id);
const toBn = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
let tab = "hospital";
let items = [];
let shown = PAGE;
let reqId = 0;

function status(text, type = "") {
  const el = $("hospStatus");
  el.textContent = text;
  el.className = `video-status ${type}`;
  el.classList.toggle("hidden", !text);
}

function query(d, kind) {
  const parts = d.poly.flatMap(ring => {
    const p = `(poly:"${ring}")`;
    if (kind === "thana") return [`nwr["amenity"="police"]${p};`];
    return kind === "hospital"
      ? [`nwr["amenity"~"^(hospital|clinic)$"]${p};`, `nwr["healthcare"~"^(hospital|clinic)$"]${p};`]
      : [`nwr["emergency"="ambulance_station"]${p};`, `nwr["amenity"="ambulance_station"]${p};`,
         `nwr["name"~"ambulance|অ্যাম্বুলেন্স|এ্যাম্বুলেন্স|এম্বুলেন্স|অ্যাম্বুলেন্স",i]${p};`];
  });
  return `[out:json][timeout:60];(${parts.join("")});out center tags 600;`;
}

async function overpass(q) {
  let lastErr;
  for (const url of ENDPOINTS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await fetch(url, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(q)
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      if (!Array.isArray(data.elements)) throw new Error("Bad response");
      return data.elements;
    } catch (e) { lastErr = e; console.warn("Overpass failed:", url, e.message); }
    finally { clearTimeout(t); }
  }
  throw lastErr || new Error("No server");
}

function phones(t) {
  const raw = ["emergency:phone", "phone", "contact:phone", "mobile", "contact:mobile", "phone:emergency"]
    .map(k => t[k]).filter(Boolean).join(";");
  const seen = new Set();
  return raw.split(/[;,/]|\s{2,}/).map(s => s.trim()).filter(s => {
    const digits = s.replace(/[^\d]/g, "");
    if (digits.length < 3 || seen.has(digits)) return false;
    seen.add(digits); return true;
  }).slice(0, 4);
}

// Police: thana (police station), outpost/fari (ফাঁড়ি), or other police office.
function policeKind(t) {
  const n = `${t.name || ""} ${t["name:bn"] || ""} ${t["name:en"] || ""}`.toLowerCase();
  if (/থানা|thana|police station|p\.s\.?\b|model/.test(n)) return "থানা";
  if (/ফাঁড়ি|ফাড়ি|outpost|fari|camp|ক্যাম্প|investigation centre|তদন্ত কেন্দ্র/.test(n)) return "ফাঁড়ি/তদন্ত কেন্দ্র";
  return "পুলিশ";
}

function simplify(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  const bn = t["name:bn"], en = t["name:en"], name = t.name;
  const title = bn || name || en;
  if (!title) return null;
  const sub = [name, en].find(n => n && n !== title) || "";
  const own = (t["operator:type"] || "").toLowerCase();
  const kind = (t.amenity || t.healthcare || (t.emergency === "ambulance_station" ? "ambulance" : "")) ;
  const addr = t["addr:full"] || [t["addr:housenumber"], t["addr:street"], t["addr:city"] || t["addr:district"]].filter(Boolean).join(", ");
  return {
    id: `${el.type}${el.id}`, title, sub, lat, lon, addr,
    phones: phones(t),
    kind: kind === "clinic" ? "ক্লিনিক" : kind === "hospital" ? "হাসপাতাল" : kind === "police" ? policeKind(t) : "অ্যাম্বুলেন্স",
    own: /gov|public|state/.test(own) ? "সরকারি" : /private|commercial/.test(own) ? "বেসরকারি" : /ngo|charit|religious|community/.test(own) ? "এনজিও/দাতব্য" : "",
    emergency: t.emergency === "yes",
    beds: t.beds || ""
  };
}

async function load(d, kind) {
  const key = `${CACHE}${kind}_${d.en}`;
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    if (c && Date.now() - c.time < CACHE_MS) return c.items;
  } catch {}
  const list = (await overpass(query(d, kind))).map(simplify).filter(Boolean);
  const uniq = [...new Map(list.map(i => [i.title + "|" + (i.lat?.toFixed(3)), i])).values()];
  uniq.sort((a, b) => (b.phones.length > 0) - (a.phones.length > 0)
    || (["হাসপাতাল", "থানা"].includes(a.kind) ? 0 : 1) - (["হাসপাতাল", "থানা"].includes(b.kind) ? 0 : 1)
    || (a.own === "সরকারি" ? 0 : 1) - (b.own === "সরকারি" ? 0 : 1)
    || a.title.localeCompare(b.title, "bn"));
  try { localStorage.setItem(key, JSON.stringify({ time: Date.now(), items: uniq })); } catch {}
  return uniq;
}

const district = () => DISTRICTS.find(d => d.en === $("hospDistrict").value);
const mapsSearch = (what, d) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${what} in ${d.en} district Bangladesh`)}`;

function card(i) {
  const el = document.createElement("article");
  el.className = "hosp-item";
  const head = document.createElement("div"); head.className = "hosp-head";
  const h = document.createElement("h3"); h.textContent = i.title;
  head.append(h);
  const tags = document.createElement("div"); tags.className = "hosp-tags";
  [i.kind, i.own, i.emergency ? "জরুরি বিভাগ" : "", i.beds ? `${toBn(i.beds)} শয্যা` : ""].filter(Boolean).forEach(t => {
    const s = document.createElement("span"); s.textContent = t;
    if (t === "সরকারি") s.className = "gov"; if (t === "জরুরি বিভাগ") s.className = "er";
    tags.append(s);
  });
  el.append(head, tags);
  if (i.sub) { const s = document.createElement("p"); s.className = "hosp-sub"; s.textContent = i.sub; el.append(s); }
  if (i.addr) { const a = document.createElement("p"); a.className = "hosp-addr"; a.textContent = "📍 " + i.addr; el.append(a); }
  const actions = document.createElement("div"); actions.className = "hosp-actions";
  i.phones.forEach(p => {
    const a = document.createElement("a"); a.className = "hosp-call";
    a.href = "tel:" + p.replace(/[^\d+]/g, ""); a.textContent = "📞 " + p;
    actions.append(a);
  });
  if (i.lat != null) {
    const m = document.createElement("a"); m.className = "hosp-map"; m.target = "_blank"; m.rel = "noopener noreferrer";
    m.href = `https://www.google.com/maps/search/?api=1&query=${i.lat},${i.lon}`;
    m.textContent = "🗺 ম্যাপ";
    actions.append(m);
  }
  if (!i.phones.length) { const n = document.createElement("small"); n.className = "hosp-nophone"; n.textContent = "ফোন নম্বর তালিকায় নেই"; actions.prepend(n); }
  el.append(actions);
  return el;
}

function ambulanceTop() {
  const a = document.createElement("a");
  a.className = "emg-btn emg-urgent hosp-999"; a.href = "tel:999";
  a.innerHTML = '<span class="emg-icon" aria-hidden="true">🚑</span><span class="emg-text"><span class="emg-name">জাতীয় জরুরি সেবা (অ্যাম্বুলেন্স)</span><span class="emg-number">৯৯৯</span></span>';
  return a;
}

function policeTop() {
  const a = document.createElement("a");
  a.className = "emg-btn emg-urgent hosp-999"; a.href = "tel:999";
  a.innerHTML = '<span class="emg-icon" aria-hidden="true">👮</span><span class="emg-text"><span class="emg-name">জরুরি পুলিশ সেবা</span><span class="emg-number">৯৯৯</span></span>';
  return a;
}

function render() {
  const box = $("hospResults");
  box.innerHTML = "";
  const d = district();
  if (tab === "ambulance") box.append(ambulanceTop());
  if (tab === "thana") box.append(policeTop());
  if (!d) return;
  const q = $("hospFilter").value.trim().toLowerCase();
  const onlyPhone = $("hospPhoneOnly").checked;
  const list = items.filter(i => (!onlyPhone || i.phones.length) && (!q || `${i.title} ${i.sub} ${i.addr}`.toLowerCase().includes(q)));
  list.slice(0, shown).forEach(i => box.append(card(i)));
  $("hospMore").classList.toggle("hidden", list.length <= shown);
  const what = { hospital: "হাসপাতাল/ক্লিনিক", ambulance: "অ্যাম্বুলেন্স সেবা", thana: "থানা/পুলিশ কার্যালয়" }[tab];
  if (items.length) status(`${d.bn} জেলায় ${toBn(list.length)}টি ${what} পাওয়া গেছে।`, "info");
  else if (tab === "thana") status(`${d.bn} জেলার কোনো থানা OpenStreetMap-এ পাওয়া যায়নি। নিচের Google Maps লিঙ্কে দেখুন, জরুরি প্রয়োজনে ৯৯৯-এ কল করুন।`, "info");
  else status(tab === "hospital"
    ? `${d.bn} জেলার কোনো হাসপাতাল OpenStreetMap-এ পাওয়া যায়নি। নিচের Google Maps লিঙ্কে দেখুন।`
    : `${d.bn} জেলার কোনো অ্যাম্বুলেন্স সেবা OpenStreetMap-এ তালিকাভুক্ত নেই। ৯৯৯-এ কল করুন, অথবা "হাসপাতাল" ট্যাবে হাসপাতালের নম্বরে ফোন করে অ্যাম্বুলেন্স চান।`, "info");
}

async function search() {
  const d = district();
  const my = ++reqId;
  items = []; shown = PAGE;
  $("hospFilterRow").classList.toggle("hidden", !d);
  const link = $("hospMapsLink");
  link.classList.toggle("hidden", !d);
  if (!d) { status(""); render(); return; }
  link.href = mapsSearch({ hospital: "hospital", ambulance: "ambulance service", thana: "police station" }[tab], d);
  link.textContent = `Google Maps-এ ${d.bn} জেলার ${{ hospital: "হাসপাতাল", ambulance: "অ্যাম্বুলেন্স", thana: "থানা" }[tab]} খুঁজুন ↗`;
  render();
  status(`${d.bn} জেলার তথ্য খোঁজা হচ্ছে… (প্রথমবার ১০-৩০ সেকেন্ড লাগতে পারে)`);
  $("hospResults").classList.add("loading");
  try {
    const list = await load(d, tab);
    if (my !== reqId) return;
    items = list;
    render();
  } catch (e) {
    if (my !== reqId) return;
    status("তথ্য আনা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন, অথবা নিচের Google Maps লিঙ্ক ব্যবহার করুন।", "error");
  } finally {
    if (my === reqId) $("hospResults").classList.remove("loading");
  }
}

export function setupHospitals() {
  const sel = $("hospDistrict");
  if (!sel || sel.dataset.ready) return;
  sel.dataset.ready = "1";
  const groups = {};
  DISTRICTS.forEach(d => (groups[d.div] ||= []).push(d));
  Object.entries(groups).sort(([a], [b]) => a.localeCompare(b, "bn")).forEach(([div, list]) => {
    const og = document.createElement("optgroup"); og.label = `${div} বিভাগ`;
    list.sort((a, b) => a.bn.localeCompare(b.bn, "bn")).forEach(d => {
      const o = document.createElement("option"); o.value = d.en; o.textContent = `${d.bn} (${d.en})`; og.append(o);
    });
    sel.append(og);
  });
  try { const saved = localStorage.getItem(CACHE + "district"); if (saved && DISTRICTS.some(d => d.en === saved)) sel.value = saved; } catch {}
  sel.addEventListener("change", () => { try { localStorage.setItem(CACHE + "district", sel.value); } catch {} search(); });
  document.querySelectorAll("[data-hosp-tab]").forEach(b => b.addEventListener("click", () => {
    if (tab === b.dataset.hospTab) return;
    tab = b.dataset.hospTab;
    document.querySelectorAll("[data-hosp-tab]").forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-selected", x === b); });
    $("hospFilter").value = "";
    search();
  }));
  $("hospFilter").addEventListener("input", () => { shown = PAGE; render(); });
  $("hospPhoneOnly").addEventListener("change", () => { shown = PAGE; render(); });
  $("hospMore").addEventListener("click", () => { shown += PAGE; render(); });
  if (sel.value) search(); else render();
}
