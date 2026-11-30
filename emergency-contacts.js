// জরুরি যোগাযোগ — tap-to-call emergency and government hotlines (Bangladesh).
// To change the list, edit the entries below: "number" is what users see, "tel" is what the phone dials.

export const EMERGENCY_CONTACTS = [
  { name: "সরকারি তথ্য ও সেবা", number: "৩৩৩", tel: "333" },
  { name: "জরুরি সেবা", number: "৯৯৯", tel: "999" },
  { name: "ফায়ার সার্ভিস হটলাইন", number: "১০২", tel: "102" },
  { name: "বিআরটিএ সার্ভিস পোর্টাল (বিএসপি)", number: "১৬১০৭", tel: "16107" },
  { name: "সুপ্রীম কোর্ট হেল্পলাইন", number: "১০৩", tel: "103" },
  { name: "নারী ও শিশু নির্যাতন প্রতিরোধ", number: "১০৯", tel: "109" },
  { name: "দুদক", number: "১০৬", tel: "106" },
  { name: "দুর্যোগের আগাম বার্তা", number: "১০৯০", tel: "1090" },
  { name: "স্মার্ট ভূমি সেবা", number: "১৬১২২", tel: "16122" },
  { name: "শিশু সহায়তা লাইন", number: "১০৯৮", tel: "1098" },
  { name: "বাংলাদেশ কর্মচারী কল্যাণ বোর্ড হটলাইন", number: "১৬১০৯", tel: "16109" },
  { name: "মাদকদ্রব্য নিয়ন্ত্রণ হটলাইন", number: "০১৯০৮৮৮৮৮৮৮", tel: "01908888888" },
  { name: "জরুরী অভ্যন্তরীণ নৌ-পরিবহন হটলাইন", number: "১৬১১৩", tel: "16113" },
  { name: "পাসপোর্ট বাতায়ন হটলাইন", number: "১৬৪৪৫", tel: "16445" },
  { name: "বাংলাদেশ মুক্তিযোদ্ধা কল্যাণ ট্রাস্ট", number: "১৬১৭১", tel: "16171" },
  { name: "প্রবাসী কল সেন্টার", number: "১৬১৩৫", tel: "16135" },
  { name: "ই-জিপি ইমার্জেন্সি হটলাইন", number: "১৬৫৭৫", tel: "16575" },
  { name: "বাংলাদেশ টেলিযোগাযোগ সেবা সংক্রান্ত হটলাইন", number: "১০০", tel: "100" },
  { name: "বিদ্যুৎ বিভাগ সেবা সংক্রান্ত হটলাইন", number: "১৬৯৯৯", tel: "16999" },
  { name: "লিগ্যাল এইড হেল্পলাইন", number: "১৬৩৫৭", tel: "16357" },
  { name: "সর্বজনীন পেনশন স্কিম হটলাইন", number: "১৬১৩১", tel: "16131" },
  { name: "বাংলাদেশ কোস্ট গার্ড হটলাইন", number: "১৬১১১", tel: "16111" },
];

const SHOW_FIRST = 8;           // buttons shown before "সব দেখুন"
const KEY = "mlp_emergency_open";

export function renderEmergencyContacts() {
  const grid = document.getElementById("emergencyGrid");
  const toggle = document.getElementById("emergencyToggle");
  if (!grid || grid.dataset.ready) return;
  grid.dataset.ready = "1";
  EMERGENCY_CONTACTS.forEach((c, i) => {
    const a = document.createElement("a");
    a.className = "emg-btn" + (c.tel === "999" ? " emg-urgent" : "") + (i >= SHOW_FIRST ? " emg-extra" : "");
    a.href = `tel:${c.tel}`;
    a.setAttribute("aria-label", `${c.name} — কল করুন ${c.number}`);
    const icon = document.createElement("span"); icon.className = "emg-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = "📞";
    const text = document.createElement("span"); text.className = "emg-text";
    const name = document.createElement("span"); name.className = "emg-name"; name.textContent = c.name;
    const num = document.createElement("span"); num.className = "emg-number"; num.textContent = c.number;
    text.append(name, num);
    a.append(icon, text);
    grid.append(a);
  });
  const extra = EMERGENCY_CONTACTS.length - SHOW_FIRST;
  if (extra <= 0) { toggle.classList.add("hidden"); return; }
  const toBn = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
  const setOpen = open => {
    grid.classList.toggle("emg-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "কম দেখুন ▲" : `সব দেখুন (আরও ${toBn(extra)}টি) ▼`;
    try { localStorage.setItem(KEY, open ? "1" : "0"); } catch {}
  };
  let saved = false;
  try { saved = localStorage.getItem(KEY) === "1"; } catch {}
  setOpen(saved);
  toggle.addEventListener("click", () => setOpen(!grid.classList.contains("emg-open")));
}
