// Scrolling Bangla news ticker (Google News, Bangladesh edition in Bangla).
// Google News RSS cannot be read directly from a web page (no CORS), so it is fetched through
// public feed services, trying each in turn. Headlines are cached for 15 minutes in the browser.

let FEED_URL = "https://news.google.com/rss?hl=bn&gl=BD&ceid=BD:bn";
let CACHE_KEY = "mlp_news_bn";
// Other countries get their own Google News edition (English).
export function setNewsCountry(cc) {
  cc = /^[A-Z]{2}$/.test(cc || "") ? cc : "BD";
  if (cc === "BD") { FEED_URL = "https://news.google.com/rss?hl=bn&gl=BD&ceid=BD:bn"; CACHE_KEY = "mlp_news_bn"; }
  else { FEED_URL = `https://news.google.com/rss?hl=en&gl=${cc}&ceid=${cc}:en`; CACHE_KEY = `mlp_news_${cc}`; }
}
const CACHE_MS = 15 * 60 * 1000;      // reuse headlines for 15 minutes
const REFRESH_MS = 15 * 60 * 1000;    // refresh while the page stays open
const SPEED_PX_PER_SEC = 55;          // scrolling speed

let refreshTimer = null;
let running = false;

function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (c && Array.isArray(c.items) && c.items.length && Date.now() - c.time < CACHE_MS) return c.items;
  } catch {}
  return null;
}
function writeCache(items) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), items })); } catch {}
}

// Google News titles look like "Headline - Source"; split them.
function splitTitle(title, source) {
  const t = String(title || "").trim();
  if (source && t.endsWith(` - ${source}`)) return { headline: t.slice(0, -(source.length + 3)).trim(), source };
  const i = t.lastIndexOf(" - ");
  return i > 0 ? { headline: t.slice(0, i).trim(), source: source || t.slice(i + 3).trim() } : { headline: t, source: source || "" };
}
function safeLink(url) { return /^https?:\/\//i.test(String(url || "")) ? url : "https://news.google.com/"; }

async function fetchWithTimeout(url, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  } finally { clearTimeout(t); }
}

function parseRss(xmlText) {
  const xml = new DOMParser().parseFromString(xmlText, "text/xml");
  if (xml.querySelector("parsererror")) throw new Error("Bad RSS");
  return [...xml.querySelectorAll("item")].map(item => {
    const source = item.querySelector("source")?.textContent?.trim() || "";
    const { headline, source: src } = splitTitle(item.querySelector("title")?.textContent, source);
    return { headline, source: src, link: safeLink(item.querySelector("link")?.textContent?.trim()) };
  });
}

// Each source returns a list of { headline, source, link }.
const SOURCES = [
  async () => {
    const r = await fetchWithTimeout(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(FEED_URL)}`);
    const data = await r.json();
    if (data.status !== "ok" || !Array.isArray(data.items)) throw new Error("rss2json failed");
    return data.items.map(i => {
      const { headline, source } = splitTitle(i.title, i.author || "");
      return { headline, source, link: safeLink(i.link) };
    });
  },
  async () => parseRss(await (await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(FEED_URL)}`)).text()),
  async () => parseRss(await (await fetchWithTimeout(`https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(FEED_URL)}`)).text())
];

async function loadHeadlines() {
  const cached = readCache();
  if (cached) return cached;
  for (const source of SOURCES) {
    try {
      const items = (await source()).filter(i => i.headline).slice(0, 20);
      if (items.length) { writeCache(items); return items; }
    } catch (e) { console.warn("News source failed:", e.message); }
  }
  // Fall back to older cached headlines if every source failed.
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null")?.items || []; } catch { return []; }
}

function render(items) {
  const box = document.getElementById("newsTicker");
  const track = document.getElementById("newsTrack");
  if (!box || !track) return;
  track.innerHTML = "";
  if (!items.length) { box.classList.add("hidden"); return; }

  const makeGroup = (hidden) => {
    const group = document.createElement("div");
    group.className = "news-group";
    if (hidden) group.setAttribute("aria-hidden", "true");
    items.forEach(item => {
      const a = document.createElement("a");
      a.className = "news-item"; a.href = item.link; a.target = "_blank"; a.rel = "noopener noreferrer";
      if (hidden) a.tabIndex = -1;
      const h = document.createElement("span"); h.textContent = item.headline;
      a.append(h);
      if (item.source) { const s = document.createElement("small"); s.textContent = item.source; a.append(s); }
      group.append(a);
    });
    return group;
  };
  // Two copies side by side make the loop seamless.
  track.append(makeGroup(false), makeGroup(true));
  box.classList.remove("hidden");
  requestAnimationFrame(() => {
    const width = track.firstElementChild.getBoundingClientRect().width;
    track.style.setProperty("--news-duration", `${Math.max(20, width / SPEED_PX_PER_SEC)}s`);
  });
}

export async function startNewsTicker() {
  if (running) return;
  running = true;
  render(await loadHeadlines());
  clearInterval(refreshTimer);
  refreshTimer = setInterval(async () => { if (!document.hidden) render(await loadHeadlines()); }, REFRESH_MS);
}

export function stopNewsTicker() {
  running = false;
  clearInterval(refreshTimer);
  document.getElementById("newsTicker")?.classList.add("hidden");
}
