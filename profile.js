// Signup profile: WhatsApp number + location (country, division, district).
// Used by the signup form and by the "complete your profile" dialog (Google sign-in / older accounts).
import { DISTRICTS } from "./districts-data.js";

export const COUNTRIES = [
  ["BD","Bangladesh","বাংলাদেশ","880"],["IN","India","ভারত","91"],["PK","Pakistan","পাকিস্তান","92"],["NP","Nepal","নেপাল","977"],
  ["LK","Sri Lanka","শ্রীলঙ্কা","94"],["BT","Bhutan","ভুটান","975"],["MV","Maldives","মালদ্বীপ","960"],["AE","United Arab Emirates","সংযুক্ত আরব আমিরাত","971"],
  ["SA","Saudi Arabia","সৌদি আরব","966"],["QA","Qatar","কাতার","974"],["KW","Kuwait","কুয়েত","965"],["OM","Oman","ওমান","968"],["BH","Bahrain","বাহরাইন","973"],
  ["MY","Malaysia","মালয়েশিয়া","60"],["SG","Singapore","সিঙ্গাপুর","65"],["ID","Indonesia","ইন্দোনেশিয়া","62"],["TH","Thailand","থাইল্যান্ড","66"],
  ["JP","Japan","জাপান","81"],["KR","South Korea","দক্ষিণ কোরিয়া","82"],["CN","China","চীন","86"],["HK","Hong Kong","হংকং","852"],
  ["GB","United Kingdom","যুক্তরাজ্য","44"],["US","United States","যুক্তরাষ্ট্র","1"],["CA","Canada","কানাডা","1"],["AU","Australia","অস্ট্রেলিয়া","61"],["NZ","New Zealand","নিউজিল্যান্ড","64"],
  ["DE","Germany","জার্মানি","49"],["FR","France","ফ্রান্স","33"],["IT","Italy","ইতালি","39"],["ES","Spain","স্পেন","34"],["NL","Netherlands","নেদারল্যান্ডস","31"],
  ["SE","Sweden","সুইডেন","46"],["CH","Switzerland","সুইজারল্যান্ড","41"],["RU","Russia","রাশিয়া","7"],["TR","Turkey","তুরস্ক","90"],
  ["EG","Egypt","মিশর","20"],["ZA","South Africa","দক্ষিণ আফ্রিকা","27"],["NG","Nigeria","নাইজেরিয়া","234"],["BR","Brazil","ব্রাজিল","55"],
  ["OT","Other","অন্যান্য",""]
];
const BY_CODE = Object.fromEntries(COUNTRIES.map(c => [c[0], c]));
export const countryName = code => BY_CODE[code]?.[1] || "";
const TZ_COUNTRY = { "Asia/Dhaka": "BD", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK", "Asia/Kathmandu": "NP", "Asia/Colombo": "LK", "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW", "Asia/Muscat": "OM", "Asia/Bahrain": "BH", "Asia/Kuala_Lumpur": "MY", "Asia/Singapore": "SG",
  "Asia/Jakarta": "ID", "Asia/Bangkok": "TH", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK", "Europe/London": "GB",
  "America/New_York": "US", "America/Chicago": "US", "America/Los_Angeles": "US", "America/Toronto": "CA", "Australia/Sydney": "AU", "Europe/Berlin": "DE", "Europe/Paris": "FR" };

// "01712345678" / "+8801712345678" / "8801712345678" → "+8801712345678". Returns "" if invalid.
export function normalizeWhatsapp(raw, countryCode) {
  let v = String(raw || "").replace(/[\s\-().]/g, "");
  v = v.replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d));
  if (v.startsWith("00")) v = "+" + v.slice(2);
  if (/^\+\d{8,15}$/.test(v)) return v;
  if (countryCode === "BD") {
    if (/^01[3-9]\d{8}$/.test(v)) return "+880" + v.slice(1);
    if (/^8801[3-9]\d{8}$/.test(v)) return "+" + v;
  }
  return "";
}
export function waLink(num) { return /^\+\d{8,15}$/.test(num || "") ? `https://wa.me/${num.slice(1)}` : ""; }

// Best-effort automatic location: browser time zone first (instant), then an IP lookup (country/region/city).
export async function detectLocation() {
  const out = { countryCode: "", region: "", city: "" };
  try { out.countryCode = TZ_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone] || ""; } catch {}
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch("https://ipapi.co/json/", { signal: ctrl.signal }); clearTimeout(t);
    if (r.ok) {
      const j = await r.json();
      if (/^[A-Z]{2}$/.test(j.country_code || "")) out.countryCode = j.country_code;
      out.region = String(j.region || ""); out.city = String(j.city || "");
    }
  } catch {}
  return out;
}
const norm = s => String(s || "").toLowerCase().replace(/\s+division|\s+district|[^a-z]/g, "");
function guessDistrict(loc) {
  const c = norm(loc.city), r = norm(loc.region);
  return DISTRICTS.find(d => norm(d.en) === c) || DISTRICTS.find(d => norm(d.en) === r)
    || DISTRICTS.find(d => c && (norm(d.en).includes(c) || c.includes(norm(d.en)))) || null;
}

// Builds the fields inside `box` and returns { read(), setDetected() }.
export function mountProfileFields(box, idp) {
  box.innerHTML = `
    <label for="${idp}Wa">WhatsApp number (active) · হোয়াটসঅ্যাপ নম্বর</label>
    <input id="${idp}Wa" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX or +country code…" required>
    <label for="${idp}Country">Country · দেশ</label>
    <select id="${idp}Country" required></select>
    <div id="${idp}Bd" class="loc-bd">
      <label for="${idp}Div">Division · বিভাগ</label><select id="${idp}Div"></select>
      <label for="${idp}Dist">District · জেলা</label><select id="${idp}Dist"></select>
    </div>
    <div id="${idp}Other" class="loc-other hidden">
      <label for="${idp}Region">State / region / city · প্রদেশ / শহর</label><input id="${idp}Region" type="text" maxlength="60" autocomplete="address-level1">
    </div>
    <p class="auth-note loc-note" id="${idp}Note"></p>`;
  const $ = s => box.querySelector("#" + idp + s);
  const country = $("Country"), div = $("Div"), dist = $("Dist");
  country.innerHTML = '<option value="">— Select / বেছে নিন —</option>' + COUNTRIES.map(c => `<option value="${c[0]}">${c[2]} · ${c[1]}</option>`).join("");
  const divs = [...new Map(DISTRICTS.map(d => [d.divEn, d.div])).entries()];
  div.innerHTML = '<option value="">— বিভাগ —</option>' + divs.map(([en, bn]) => `<option value="${en}">${bn}</option>`).join("");
  const fillDist = (keep) => {
    const list = DISTRICTS.filter(d => !div.value || d.divEn === div.value);
    dist.innerHTML = '<option value="">— জেলা —</option>' + list.map(d => `<option value="${d.en}">${d.bn}</option>`).join("");
    if (keep) dist.value = keep;
  };
  const sync = () => {
    const bd = country.value === "BD";
    $("Bd").classList.toggle("hidden", !bd); $("Other").classList.toggle("hidden", bd || !country.value);
    div.required = dist.required = bd;
    const dial = BY_CODE[country.value]?.[3];
    $("Wa").placeholder = country.value === "BD" ? "01XXXXXXXXX" : dial ? `+${dial}XXXXXXXX` : "+country code + number";
  };
  country.addEventListener("change", sync);
  div.addEventListener("change", () => fillDist());
  dist.addEventListener("change", () => { const d = DISTRICTS.find(x => x.en === dist.value); if (d) div.value = d.divEn; });
  fillDist(); sync();
  return {
    async autodetect() {
      const loc = await detectLocation();
      if (!country.value && loc.countryCode) { country.value = BY_CODE[loc.countryCode] ? loc.countryCode : "OT"; sync(); }
      if (country.value === "BD" && !dist.value) {
        const g = guessDistrict(loc);
        if (g) { div.value = g.divEn; fillDist(g.en); }
      } else if (country.value && country.value !== "BD" && !$("Region").value) $("Region").value = [loc.city, loc.region].filter(Boolean).join(", ").slice(0, 60);
      if (country.value) $("Note").textContent = "লোকেশন স্বয়ংক্রিয়ভাবে অনুমান করা হয়েছে — ভুল হলে ঠিক করে নিন।";
    },
    read() {
      const cc = country.value;
      const wa = normalizeWhatsapp($("Wa").value, cc);
      if (!wa) return { error: "সঠিক WhatsApp নম্বর দিন (বাংলাদেশ: 01XXXXXXXXX, অন্য দেশ: +কান্ট্রি কোডসহ)।" };
      if (!cc) return { error: "দেশ বেছে নিন।" };
      const p = { whatsapp: wa, countryCode: cc, country: countryName(cc), division: "", district: "" };
      if (cc === "BD") {
        const d = DISTRICTS.find(x => x.en === dist.value);
        if (!d) return { error: "বিভাগ ও জেলা বেছে নিন।" };
        p.division = d.divEn; p.district = d.en;
      } else p.division = $("Region").value.trim().slice(0, 60);
      return { profile: p };
    },
    fill(p) {
      if (!p) return;
      if (p.whatsapp) $("Wa").value = p.whatsapp;
      if (p.countryCode) { country.value = p.countryCode; sync(); }
      if (p.countryCode === "BD" && p.district) { const d = DISTRICTS.find(x => x.en === p.district); if (d) { div.value = d.divEn; fillDist(d.en); } }
      else if (p.division) $("Region").value = p.division;
    }
  };
}
