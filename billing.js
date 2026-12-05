// Subscription rules shared by the app and the public page.
// How it works: after a free trial, users pay the monthly price by bKash and send the transaction ID;
// the admin approves it in the admin panel, which gives 30 days of access. Nothing is charged automatically.
export const DEFAULT_BILLING = { enabled: false, price: 10, bkash: "01847163404", trialDays: 7,
  linkOn: true, payLink: "https://request.pay.bka.sh/XR1tD1xi", qrOn: false, qrImage: "" };
export const DAY = 24 * 60 * 60 * 1000;

const toBnDigits = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
export const bn = n => toBnDigits(n);

// Only https links / image data are accepted, whatever is stored.
export const safeHttps = u => { try { const x = new URL(String(u || "")); return x.protocol === "https:" ? x.href : ""; } catch { return ""; } };
const safeImg = s => { s = String(s || ""); return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 400000 ? s : safeHttps(s); };

export function normalizeBilling(d = {}) {
  const price = Number(d.price);
  const days = Number(d.trialDays);
  return {
    enabled: d.enabled === true,
    price: Number.isFinite(price) && price > 0 ? price : DEFAULT_BILLING.price,
    bkash: String(d.bkash || DEFAULT_BILLING.bkash),
    linkOn: d.linkOn === undefined ? DEFAULT_BILLING.linkOn : d.linkOn === true,
    payLink: safeHttps(d.payLink === undefined ? DEFAULT_BILLING.payLink : d.payLink),
    qrOn: d.qrOn === true && safeImg(d.qrImage) !== "",
    qrImage: safeImg(d.qrImage),
    trialDays: Number.isFinite(days) && days >= 0 ? Math.floor(days) : DEFAULT_BILLING.trialDays,
    launchAt: d.launchAt?.toDate ? d.launchAt.toDate() : (d.launchAt ? new Date(d.launchAt) : null)
  };
}

// Returns { mode: "free" | "admin" | "trial" | "paid" | "locked", daysLeft, until }.
// Trial starts when the account was created, or when subscriptions were switched on (whichever is later),
// so people who signed up before billing started also get the full trial.
export function accessState({ billing, joinedAt, paidUntil, isAdmin, now = Date.now() }) {
  if (!billing.enabled) return { mode: "free" };
  if (isAdmin) return { mode: "admin" };
  const paid = paidUntil ? new Date(paidUntil).getTime() : 0;
  if (paid > now) return { mode: "paid", until: new Date(paid), daysLeft: Math.ceil((paid - now) / DAY) };
  const start = Math.max(joinedAt ? new Date(joinedAt).getTime() : now, billing.launchAt ? billing.launchAt.getTime() : 0);
  const end = start + billing.trialDays * DAY;
  if (now < end) return { mode: "trial", until: new Date(end), daysLeft: Math.ceil((end - now) / DAY) };
  return { mode: "locked", until: new Date(end), daysLeft: 0 };
}
