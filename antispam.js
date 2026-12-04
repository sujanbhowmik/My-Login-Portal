// Light spam protection for forms: hidden honeypot field + client-side cooldown.
// (Real enforcement is Firestore rules + optional Firebase App Check, see appcheck.js.)
export function addHoneypot(form) {
  if (form.querySelector(".hp-field")) return;
  const d = document.createElement("div");
  d.className = "hp-field"; d.setAttribute("aria-hidden", "true");
  d.style.cssText = "position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden";
  d.innerHTML = '<label>Leave this field empty<input type="text" name="company_website" tabindex="-1" autocomplete="off"></label>';
  form.append(d);
}
export const isBot = form => !!form.querySelector(".hp-field input")?.value;
// Returns seconds left to wait (0 = allowed). Call touch(key) after a successful action.
export function waitLeft(key, ms) {
  try { const t = +localStorage.getItem("mlp_rl_" + key) || 0; return Math.max(0, Math.ceil((t + ms - Date.now()) / 1000)); } catch { return 0; }
}
export function touch(key) { try { localStorage.setItem("mlp_rl_" + key, String(Date.now())); } catch {} }
