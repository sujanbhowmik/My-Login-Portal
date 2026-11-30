// Website address helper: adds "https://" automatically and fixes common typos.
// Any <input data-auto-https> gets: "https://" pre-filled on focus (easy on phones),
// and the address cleaned up when the user leaves the field.

export function normalizeUrl(raw) {
  let u = String(raw || "").trim().replace(/\s+/g, "");
  if (!u || /^https?:\/*$/i.test(u)) return "";
  // Collapse repeated schemes, e.g. "https://https://site.com" or "https://http://site.com" (keeps https).
  const repeated = /^(?:https?:\/*){2,}/i.test(u);
  u = u.replace(/^(?:https?:\/*)+(?=https?:)/i, "");
  const keepHttp = !repeated && /^http:\/\//i.test(u);
  // Remove a correct or mistyped scheme: "https//", "https:/", "htps://", "http:", "ttps://", "//".
  u = u.replace(/^(?:h?t{1,2}p{1,2}s?\s*[:;]?\s*\/{0,3}(?=[^/])|\/\/)/i, m => (/[:;/]/.test(m) ? "" : m));
  u = u.replace(/^\/+/, "");
  if (!u) return "";
  return (keepHttp ? "http://" : "https://") + u;
}

// Returns a clean address, or "" if it is not a valid web address.
export function validUrl(raw) {
  const u = normalizeUrl(raw);
  if (!u) return "";
  try {
    const p = new URL(u);
    if (!["http:", "https:"].includes(p.protocol)) return "";
    if (!p.hostname.includes(".") && p.hostname !== "localhost") return "";
    return p.href;
  } catch { return ""; }
}

const PREFIX = "https://";
if (typeof document !== "undefined") {
function isAuto(el) { return el instanceof HTMLInputElement && el.hasAttribute("data-auto-https"); }

document.addEventListener("focusin", e => {
  const el = e.target;
  if (!isAuto(el) || el.value) return;
  el.value = PREFIX;
  requestAnimationFrame(() => { try { el.setSelectionRange(el.value.length, el.value.length); } catch {} });
});
document.addEventListener("focusout", e => {
  const el = e.target;
  if (!isAuto(el)) return;
  const v = el.value.trim();
  el.value = !v || /^https?:\/*$/i.test(v) ? "" : normalizeUrl(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
// Pasting a full address into the pre-filled "https://" should not double it.
document.addEventListener("paste", e => {
  const el = e.target;
  if (!isAuto(el)) return;
  const text = (e.clipboardData || window.clipboardData)?.getData("text") || "";
  if (/^\s*(https?:|www\.|\/\/)/i.test(text) && /^https?:\/*$/i.test(el.value.trim())) {
    e.preventDefault();
    el.value = normalizeUrl(text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
}
