// Admin helpers: who needs a subscription reminder, the message text, and the rows for the Excel export.
import { accessState, DAY } from "./billing.js";

export const METHODS = { bkash_number: "bKash number + TrxID", bkash_link: "bKash payment link", bangla_qr: "Bangla QR" };
const dhaka = d => (d ? d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "");
const ymd = d => d.toISOString().slice(0, 10);
export const bnDigits = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);

// Trial: remind at 2 days and 1 day left. Paid: remind when 2 days (or fewer) are left.
export function dueReminders({ users, subs, billing, now = Date.now() }) {
  if (!billing.enabled) return [];
  const out = [];
  users.forEach(u => {
    const sub = subs.get(u.id) || {};
    const a = accessState({ billing, joinedAt: u.joined, paidUntil: sub.paidUntil, isAdmin: false, now });
    if ((a.mode !== "trial" && a.mode !== "paid") || a.daysLeft > 2) return;
    const stage = a.mode === "trial" ? (a.daysLeft >= 2 ? "trial2" : "trial1") : "paid2";
    const key = `${stage}_${ymd(a.until)}`;
    out.push({ u, mode: a.mode, stage, daysLeft: a.daysLeft, until: a.until, key, sent: !!(sub.reminded && sub.reminded[key]) });
  });
  return out.sort((x, y) => x.sent - y.sent || x.daysLeft - y.daysLeft);
}
export function reminderText(r, billing, siteUrl) {
  const name = r.u.name || (r.u.email || "").split("@")[0] || "";
  const n = bnDigits(r.daysLeft), price = bnDigits(billing.price);
  const head = `প্রিয় ${name},`;
  const tail = `\nপেমেন্ট করতে লগইন করুন: ${siteUrl}\n(বিকাশ নম্বর ${billing.bkash} অথবা পেমেন্ট লিংক/বাংলা QR ব্যবহার করে ৳${price} পাঠিয়ে TrxID জমা দিন।)\n\n— My Portal`;
  if (r.mode === "trial") {
    const subject = `আপনার ফ্রি ট্রায়াল শেষ হতে আর ${n} দিন বাকি`;
    return { subject, body: `${head}\nআপনার My Portal ফ্রি ট্রায়াল শেষ হতে আর ${n} দিন বাকি। সব ফিচার চালু রাখতে মাসিক ৳${price} সাবস্ক্রিপশন নিন।${tail}` };
  }
  const subject = `আপনার সাবস্ক্রিপশনের মেয়াদ শেষ হতে আর ${n} দিন বাকি`;
  return { subject, body: `${head}\nআপনার My Portal সাবস্ক্রিপশনের মেয়াদ শেষ হতে আর ${n} দিন বাকি। বিরতি ছাড়া ব্যবহার করতে এখনই মেয়াদ বাড়ান।${tail}` };
}
export const waLink = (wa, text) => { const n = String(wa || "").replace(/\D/g, ""); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ""; };
export const mailLink = (email, subject, body) => email ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : "";

// Sheet rows for the Excel file: one sheet of users, one with every subscription payment.
export function buildSheets({ users, subs, payments, billing, now = Date.now() }) {
  const lastPay = new Map();
  [...payments].filter(p => p.status === "approved").sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0)).forEach(p => lastPay.set(p.uid, p));
  const usersRows = [["Name", "Mobile (WhatsApp)", "Email", "Country", "Division", "District", "Account opened", "Last login", "Subscription", "Paid until", "Last payment method", "Last payment date"]];
  users.forEach(u => {
    const sub = subs.get(u.id) || {};
    const a = accessState({ billing, joinedAt: u.joined, paidUntil: sub.paidUntil, isAdmin: false, now });
    const status = ({ free: "Free (subscriptions off)", trial: "Free trial", paid: "Paid", locked: "Expired" })[a.mode] || a.mode;
    const lp = lastPay.get(u.id);
    usersRows.push([u.name || "", u.whatsapp || "", u.email || "", u.country || "", u.division || "", u.district || "", dhaka(u.joined), dhaka(u.last), status,
      sub.paidUntil ? dhaka(new Date(sub.paidUntil)) : "", lp ? (METHODS[lp.method] || "bKash number + TrxID") : "", lp ? dhaka(lp.date) : ""]);
  });
  const byUid = new Map(users.map(u => [u.id, u]));
  const payRows = [["Date & time", "Name", "Email", "Mobile (WhatsApp)", "Payment method", "bKash sender number", "TrxID", "Amount (৳)", "Status"]];
  [...payments].sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)).forEach(p => {
    const u = byUid.get(p.uid) || {};
    payRows.push([dhaka(p.date), p.name || u.name || "", p.email || u.email || "", u.whatsapp || "", METHODS[p.method] || "bKash number + TrxID", p.sender || "", p.id, p.amount ?? "", p.status || ""]);
  });
  return { Users: usersRows, Payments: payRows };
}
export { DAY };
