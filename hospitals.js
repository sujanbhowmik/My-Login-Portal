// জেলাভিত্তিক সেবা — pick a district to list its hospitals, ambulance services, police stations (থানা),
// fire stations, electricity offices (বিদ্যুৎ) and water supply offices (ওয়াসা / জনস্বাস্থ্য প্রকৌশল).
// Data comes live from OpenStreetMap (Overpass API), searched inside the district's boundary.
// Results are cached in the browser for 7 days. Phone numbers are shown only when OpenStreetMap has them.
import { DISTRICTS } from "./districts-data.js";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
const CACHE = "mlp_hosp_";
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE = 30;

const $ = id => document.getElementById(id);
const toBn = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);

// "য়" can be typed as one letter (U+09DF) or as য + ় (U+09AF U+09BC); match both.
const Y = "(য়|য়)";
const NO_SHOP = '[!"shop"][!"power"]';

// Each tab: what to search for in OpenStreetMap, its label, Google Maps search words and hotlines shown on top.
const TABS = {
  hospital: {
    what: "হাসপাতাল/ক্লিনিক", short: "হাসপাতাল", maps: "hospital",
    filters: [`["amenity"~"^(hospital|clinic)$"]`, `["healthcare"~"^(hospital|clinic)$"]`]
  },
  ambulance: {
    what: "অ্যাম্বুলেন্স সেবা", short: "অ্যাম্বুলেন্স", maps: "ambulance service",
    filters: [`["emergency"="ambulance_station"]`, `["amenity"="ambulance_station"]`,
      `["name"~"ambulance|অ্যাম্বুলেন্স|এ্যাম্বুলেন্স|এম্বুলেন্স",i]`],
    hotlines: () => [["🚑", "জাতীয় জরুরি সেবা (অ্যাম্বুলেন্স)", "৯৯৯", "999"]],
    empty: d => `${d.bn} জেলার কোনো অ্যাম্বুলেন্স সেবা OpenStreetMap-এ তালিকাভুক্ত নেই। ৯৯৯-এ কল করুন, অথবা "হাসপাতাল" ট্যাবে হাসপাতালের নম্বরে ফোন করে অ্যাম্বুলেন্স চান।`
  },
  thana: {
    what: "থানা/পুলিশ কার্যালয়", short: "থানা", maps: "police station",
    filters: [`["amenity"="police"]`],
    hotlines: () => [["👮", "জরুরি পুলিশ সেবা", "৯৯৯", "999"]]
  },
  fire: {
    what: "ফায়ার স্টেশন", short: "ফায়ার সার্ভিস", maps: "fire service station",
    filters: [`["amenity"="fire_station"]`,
      `["name"~"fire service|fire station|civil defence|ফা${Y}ার সার্ভিস|ফা${Y}ার স্টেশন|সিভিল ডিফেন্স",i]${NO_SHOP}`],
    hotlines: () => [["🚒", "জরুরি সেবা (ফায়ার)", "৯৯৯", "999"], ["🔥", "ফায়ার সার্ভিস হটলাইন", "১০২", "102"]]
  },
  power: {
    what: "বিদ্যুৎ অফিস", short: "বিদ্যুৎ অফিস", maps: "electricity office palli bidyut",
    filters: [`["office"~"^(energy_supplier|utility)$"]`,
      `["name"~"palli bidyut|pally bidyut|bidyut|bidyu?t unnayan|PBS|BPDB|power development board|DPDC|DESCO|WZPDCO|NESCO|electricity|বিদ্যুৎ|বিদ্যুত",i]${NO_SHOP}`],
    hotlines: () => [["⚡", "বিদ্যুৎ বিভাগ সেবা সংক্রান্ত হটলাইন", "১৬৯৯৯", "16999"]]
  },
  spots: {
    what: "দর্শনীয় স্থান", short: "দর্শনীয় স্থান", maps: "tourist attractions",
    tourism: true,
    filters: [`["tourism"~"^(attraction|museum|viewpoint|zoo|gallery|aquarium)$"]`,
      `["natural"="beach"]["name"]`, `["boundary"="national_park"]["name"]`, `["leisure"="nature_reserve"]["name"]`],
    empty: d => `${d.bn} জেলার দর্শনীয় স্থান OpenStreetMap-এ তালিকাভুক্ত নেই। নিচের Google Maps লিঙ্কে দেখুন।`
  },
  heritage: {
    what: "হেরিটেজ/ঐতিহাসিক স্থান", short: "হেরিটেজ কেন্দ্র", maps: "heritage historic sites",
    tourism: true,
    filters: [`["heritage"]["name"]`, `["historic"~"^(monument|castle|ruins|archaeological_site|fort|memorial|building|manor|tomb|temple|wayside_shrine)$"]["name"]`]
  },
  parks: {
    what: "পার্ক/বিনোদন/পিকনিক স্পট", short: "পার্ক ও পিকনিক স্পট", maps: "park picnic spot amusement park",
    tourism: true,
    filters: [`["tourism"~"^(theme_park|picnic_site)$"]`, `["leisure"~"^(park|garden|water_park)$"]["name"]`]
  },
  transport: {
    what: "বিমানবন্দর/বাস স্ট্যান্ড/রেল স্টেশন", short: "বিমানবন্দর, বাস ও রেল স্টেশন", maps: "airport bus terminal railway station",
    tourism: true,
    filters: [`["aeroway"="aerodrome"]["name"]`, `["amenity"="bus_station"]["name"]`, `["railway"="station"]["name"]`]
  },
  hotels: {
    what: "হোটেল/রিসোর্ট/গেস্ট হাউস", short: "হোটেল", maps: "hotels",
    tourism: true,
    filters: [`["tourism"~"^(hotel|guest_house|resort|motel|hostel)$"]`]
  },
  wasa: {
    what: "ওয়াসা/পানি সরবরাহ অফিস", short: "ওয়াসা/পানি সরবরাহ অফিস", maps: "WASA water supply office",
    filters: [`["office"="water_utility"]`, `["man_made"="water_works"]`,
      `["name"~"wasa|water supply|water works|DPHE|public health engineering|ও${Y}াসা|পানি সরবরাহ|জনস্বাস্থ্য প্রকৌশল|পানি শোধনাগার",i]${NO_SHOP}`],
    hotlines: d => ["Dhaka", "Narayanganj"].includes(d?.en) ? [["💧", "ঢাকা ওয়াসা হেল্পলাইন", "১৬১৬২", "16162"]] : [],
    empty: d => `${d.bn} জেলার কোনো ওয়াসা বা পানি সরবরাহ অফিস OpenStreetMap-এ পাওয়া যায়নি। ওয়াসা আছে শুধু বড় শহরে; অন্য এলাকায় পৌরসভা বা জনস্বাস্থ্য প্রকৌশল অধিদপ্তর পানি সরবরাহ করে। নিচের Google Maps লিঙ্কে দেখুন।`
  }
};

function query(d, kind) {
  const parts = d.poly.flatMap(ring => TABS[kind].filters.map(f => `nwr${f}(poly:"${ring}");`));
  return `[out:json][timeout:60];(${parts.join("")});out center tags 600;`;
}

// Asks several public Overpass servers (started a few seconds apart) and uses the first good answer.
async function overpass(q) {
  const ctrls = [];
  const attempt = (url, delay) => new Promise((resolve, reject) => {
    const ctrl = new AbortController(); ctrls.push(ctrl);
    const start = setTimeout(async () => {
      const t = setTimeout(() => ctrl.abort(), 50000);
      try {
        const r = await fetch(url, {
          method: "POST", signal: ctrl.signal,
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: "data=" + encodeURIComponent(q)
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        if (!Array.isArray(data.elements)) throw new Error("Bad response");
        if (!data.elements.length && /error|timed out|out of memory/i.test(data.remark || "")) throw new Error(data.remark);
        resolve(data.elements);
      } catch (e) { console.warn("Overpass failed:", url, e.message); reject(e); }
      finally { clearTimeout(t); }
    }, delay);
    ctrl.signal.addEventListener("abort", () => clearTimeout(start));
  });
  try {
    return await Promise.any(ENDPOINTS.map((u, i) => attempt(u, i * 1500)));
  } finally { ctrls.forEach(c => c.abort()); }
}

// Lighter fallback query: bounding box only, then keep results that lie inside the district polygon.
function bboxOf(d) {
  let s = 90, w = 180, n = -90, e = -180;
  d.poly.forEach(ring => ring.trim().split(/\s+/).forEach((v, i, arr) => { if (i % 2) return; const la = +v, lo = +arr[i + 1]; s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo); }));
  return [s, w, n, e];
}
function inside(d, lat, lon) {
  return d.poly.some(ring => {
    const p = ring.trim().split(/\s+/).map(Number); let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const yi = p[i], xi = p[i + 1], yj = p[j], xj = p[j + 1];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  });
}
function bboxQuery(d, kind) {
  const bb = bboxOf(d).join(",");
  return `[out:json][timeout:60];(${TABS[kind].filters.map(f => `nwr${f}(${bb});`).join("")});out center tags 1500;`;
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

function officeKind(t, kind) {
  const n = `${t.name || ""} ${t["name:bn"] || ""} ${t["name:en"] || ""}`.toLowerCase();
  if (kind === "power") {
    if (/palli|pally|পল্লী|পল্লি|pbs|reb/.test(n)) return "পল্লী বিদ্যুৎ";
    if (/dpdc|desco|wzpdco|nesco|bpdb|power development|পিডিবি|উন্নয়ন বোর্ড|উন্নয়ন বোর্ড/.test(n)) return "বিদ্যুৎ বিতরণ অফিস";
    return "বিদ্যুৎ অফিস";
  }
  if (kind === "wasa") {
    if (/wasa|ওয়াসা|ওয়াসা/.test(n)) return "ওয়াসা";
    if (/dphe|public health|জনস্বাস্থ্য/.test(n)) return "জনস্বাস্থ্য প্রকৌশল";
    return t.man_made === "water_works" ? "পানি শোধনাগার" : "পানি সরবরাহ";
  }
  if (kind === "fire") return /civil defence|সিভিল ডিফেন্স/.test(n) ? "ফায়ার সার্ভিস ও সিভিল ডিফেন্স" : "ফায়ার স্টেশন";
  return "";
}

function tourismKind(t) {
  const m = { attraction: "দর্শনীয় স্থান", museum: "জাদুঘর", viewpoint: "ভিউ পয়েন্ট", zoo: "চিড়িয়াখানা", theme_park: "থিম পার্ক", gallery: "গ্যালারি", aquarium: "অ্যাকুয়ারিয়াম",
    picnic_site: "পিকনিক স্পট", hotel: "হোটেল", guest_house: "গেস্ট হাউস", resort: "রিসোর্ট", motel: "মোটেল", hostel: "হোস্টেল" };
  if (t.aeroway === "aerodrome") return "বিমানবন্দর";
  if (t.amenity === "bus_station") return "বাস স্ট্যান্ড/টার্মিনাল";
  if (t.railway === "station") return t.station === "subway" ? "মেট্রো স্টেশন" : "রেল স্টেশন";
  if (m[t.tourism]) return m[t.tourism];
  if (t.leisure === "park") return "পার্ক";
  if (t.leisure === "garden") return "উদ্যান/বাগান";
  if (t.leisure === "water_park") return "ওয়াটার পার্ক";
  if (t.heritage && !t.historic) return "হেরিটেজ";
  if (t.natural === "beach") return "সৈকত";
  if (t.boundary === "national_park" || t.leisure === "nature_reserve") return "জাতীয় উদ্যান/সংরক্ষিত বন";
  if (t.historic) return t.historic === "tomb" ? "সমাধি/মাজার" : t.historic === "temple" || t.historic === "wayside_shrine" ? "ঐতিহাসিক মন্দির" : "ঐতিহাসিক স্থান";
  return "";
}
// OSM opening_hours like "Mo-Su 09:00-17:00" → readable Bangla (days and digits); unknown patterns are shown as-is.
function hoursBn(h) {
  const days = { Mo: "সোম", Tu: "মঙ্গল", We: "বুধ", Th: "বৃহস্পতি", Fr: "শুক্র", Sa: "শনি", Su: "রবি", PH: "ছুটির দিন" };
  return toBn(String(h).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => days[d]).replace(/\boff\b/g, "বন্ধ").replace(/24\/7/g, "২৪ ঘণ্টা খোলা")).slice(0, 160);
}
function simplify(el, tabKind) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  const bn = t["name:bn"], en = t["name:en"], name = t.name;
  const title = bn || name || en;
  if (!title) return null;
  const sub = [name, en].find(n => n && n !== title) || (t.iata ? `IATA: ${t.iata}` : "");
  const own = (t["operator:type"] || "").toLowerCase();
  const tk = tourismKind(t);
  const kind = (t.amenity || t.healthcare || (t.emergency === "ambulance_station" ? "ambulance" : "")) ;
  const addr = t["addr:full"] || [t["addr:housenumber"], t["addr:street"], t["addr:city"] || t["addr:district"]].filter(Boolean).join(", ");
  return {
    id: `${el.type}${el.id}`, tab: tabKind, title, sub, lat, lon, addr,
    phones: phones(t),
    hours: t.opening_hours ? hoursBn(t.opening_hours) : "", fee: t.fee === "yes" ? "টিকিট লাগে" : t.fee === "no" ? "প্রবেশ বিনামূল্যে" : "",
    site: /^https?:\/\//i.test(t.website || t["contact:website"] || "") ? (t.website || t["contact:website"]) : "",
    stars: /^[1-5]$/.test(t.stars || "") ? t.stars : "",
    kind: TABS[tabKind].tourism ? (tk || "") : officeKind(t, tabKind) || (kind === "clinic" ? "ক্লিনিক" : kind === "hospital" ? "হাসপাতাল" : kind === "police" ? policeKind(t) : "অ্যাম্বুলেন্স"),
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
  let els;
  try { els = await overpass(query(d, kind)); }
  catch (e) {
    console.warn("Polygon query failed, trying lighter bounding-box query:", e.message);
    els = (await overpass(bboxQuery(d, kind))).filter(el => { const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon; return la != null && inside(d, la, lo); });
  }
  const list = els.map(el => simplify(el, kind)).filter(Boolean);
  const uniq = [...new Map(list.map(i => [i.title + "|" + (i.lat?.toFixed(3)), i])).values()];
  uniq.sort((a, b) => (b.phones.length > 0) - (a.phones.length > 0)
    || (["হাসপাতাল", "থানা", "ফায়ার স্টেশন", "পল্লী বিদ্যুৎ", "ওয়াসা", "বিমানবন্দর", "রেল স্টেশন", "বাস স্ট্যান্ড/টার্মিনাল"].includes(a.kind) ? 0 : 1) - (["হাসপাতাল", "থানা", "ফায়ার স্টেশন", "পল্লী বিদ্যুৎ", "ওয়াসা", "বিমানবন্দর", "রেল স্টেশন", "বাস স্ট্যান্ড/টার্মিনাল"].includes(b.kind) ? 0 : 1)
    || (a.own === "সরকারি" ? 0 : 1) - (b.own === "সরকারি" ? 0 : 1)
    || a.title.localeCompare(b.title, "bn"));
  try { localStorage.setItem(key, JSON.stringify({ time: Date.now(), items: uniq })); } catch {}
  return uniq;
}

function createTool(P, startTab, districtKey) {
  let tab = startTab, items = [], shown = PAGE, reqId = 0;
  function status(text, type = "") {
    const el = $(P + "Status");
    el.textContent = text;
    el.className = `video-status ${type}`;
    el.classList.toggle("hidden", !text);
  }
  
  
  const district = () => DISTRICTS.find(d => d.en === $(P + "District").value);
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
    if (TABS[i.tab]?.tourism) {
      const hrs = document.createElement("p"); hrs.className = "hosp-addr";
      hrs.textContent = i.hours ? `🕒 সময়সূচী: ${i.hours}` : (["spots", "heritage", "parks"].includes(i.tab) ? "🕒 সময়সূচী তালিকায় নেই (যাওয়ার আগে ফোনে/অনলাইনে যাচাই করুন)" : "");
      if (hrs.textContent) el.append(hrs);
      const extra = [i.fee, i.stars ? `${toBn(i.stars)} তারকা` : ""].filter(Boolean).join(" · ");
      if (extra) { const x = document.createElement("p"); x.className = "hosp-sub"; x.textContent = extra; el.append(x); }
    }
    const actions = document.createElement("div"); actions.className = "hosp-actions";
    i.phones.forEach(p => {
      const a = document.createElement("a"); a.className = "hosp-call";
      a.href = "tel:" + p.replace(/[^\d+]/g, ""); a.textContent = "📞 " + p;
      actions.append(a);
    });
    if (i.site) { const w = document.createElement("a"); w.className = "hosp-map"; w.target = "_blank"; w.rel = "noopener noreferrer"; w.href = i.site; w.textContent = "🌐 ওয়েবসাইট"; actions.append(w); }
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
  
  function hotline([icon, name, number, tel]) {
    const a = document.createElement("a");
    a.className = "emg-btn emg-urgent hosp-999"; a.href = "tel:" + tel;
    a.setAttribute("aria-label", `${name} — কল করুন ${number}`);
    const ic = document.createElement("span"); ic.className = "emg-icon"; ic.setAttribute("aria-hidden", "true"); ic.textContent = icon;
    const tx = document.createElement("span"); tx.className = "emg-text";
    const nm = document.createElement("span"); nm.className = "emg-name"; nm.textContent = name;
    const nb = document.createElement("span"); nb.className = "emg-number"; nb.textContent = number;
    tx.append(nm, nb); a.append(ic, tx);
    return a;
  }
  
  function render() {
    const box = $(P + "Results");
    box.innerHTML = "";
    const d = district();
    const hot = TABS[tab].hotlines?.(d) || [];
    if (hot.length) { const row = document.createElement("div"); row.className = "hosp-hotlines"; hot.forEach(h => row.append(hotline(h))); box.append(row); }
    if (!d) return;
    const q = $(P + "Filter").value.trim().toLowerCase();
    const onlyPhone = $(P + "PhoneOnly").checked;
    const list = items.filter(i => (!onlyPhone || i.phones.length) && (!q || `${i.title} ${i.sub} ${i.addr}`.toLowerCase().includes(q)));
    list.slice(0, shown).forEach(i => box.append(card(i)));
    $(P + "More").classList.toggle("hidden", list.length <= shown);
    const cfg = TABS[tab];
    if (items.length) status(`${d.bn} জেলায় ${toBn(list.length)}টি ${cfg.what} পাওয়া গেছে।`, "info");
    else status(cfg.empty ? cfg.empty(d) : `${d.bn} জেলার কোনো ${cfg.short} OpenStreetMap-এ পাওয়া যায়নি। নিচের Google Maps লিঙ্কে দেখুন${hot.length ? ", অথবা ওপরের হটলাইনে কল করুন" : ""}।`, "info");
  }
  
  async function search() {
    const d = district();
    const my = ++reqId;
    items = []; shown = PAGE;
    $(P + "FilterRow").classList.toggle("hidden", !d);
    const link = $(P + "MapsLink");
    link.classList.toggle("hidden", !d);
    if (!d) { status(""); render(); return; }
    link.href = mapsSearch(TABS[tab].maps, d);
    link.textContent = `Google Maps-এ ${d.bn} জেলার ${TABS[tab].short} খুঁজুন ↗`;
    render();
    status(`${d.bn} জেলার তথ্য খোঁজা হচ্ছে… (প্রথমবার ১০-৩০ সেকেন্ড লাগতে পারে)`);
    $(P + "Results").classList.add("loading");
    try {
      const list = await load(d, tab);
      if (my !== reqId) return;
      items = list;
      render();
    } catch (e) {
      if (my !== reqId) return;
      status("তথ্য আনা যায়নি — ফ্রি ম্যাপ সার্ভারগুলো এখন ব্যস্ত বা সংযোগ ধীর হতে পারে। নিচের বোতামে আবার চেষ্টা করুন, অথবা Google Maps লিঙ্ক ব্যবহার করুন।", "error");
      const retry = document.createElement("button"); retry.type = "button"; retry.className = "emg-toggle"; retry.textContent = "🔄 আবার চেষ্টা করুন";
      retry.addEventListener("click", () => search());
      $(P + "Results").append(retry);
    } finally {
      if (my === reqId) $(P + "Results").classList.remove("loading");
    }
  }
  
  return function setup() {
    const sel = $(P + "District");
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
    try { const saved = localStorage.getItem(CACHE + districtKey); if (saved && DISTRICTS.some(d => d.en === saved)) sel.value = saved; } catch {}
    sel.addEventListener("change", () => { try { localStorage.setItem(CACHE + districtKey, sel.value); } catch {} search(); });
    document.querySelectorAll(`[data-${P}-tab]`).forEach(b => b.addEventListener("click", () => {
      if (tab === b.dataset[P + "Tab"]) return;
      tab = b.dataset[P + "Tab"];
      document.querySelectorAll(`[data-${P}-tab]`).forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-selected", x === b); });
      const rides = tab === "rides";
      $(P + "Main")?.classList.toggle("hidden", rides); $(P + "Rides")?.classList.toggle("hidden", !rides);
      if (rides) return;
      $(P + "Filter").value = "";
      search();
    }));
    $(P + "Filter").addEventListener("input", () => { shown = PAGE; render(); });
    $(P + "PhoneOnly").addEventListener("change", () => { shown = PAGE; render(); });
    $(P + "More").addEventListener("click", () => { shown += PAGE; render(); });
    if (sel.value) search(); else render();
  };
}

export const setupHospitals = createTool("hosp", "hospital", "district");
export const setupTravel = createTool("trav", "spots", "district_trav");
