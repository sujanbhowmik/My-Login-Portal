// ভিডিও ডাউনলোড — paste a video link and save it.
// Direct video file links (…/video.mp4, .webm, .mov, …) are downloaded here. Links from YouTube,
// Facebook, TikTok and other sites are handed to SaveFrom.net in a new tab, because this static website
// has no server to fetch them.
import { validUrl } from "./url-helper.js";

const VIDEO_EXT = /\.(mp4|m4v|webm|mov|mkv|avi|3gp|ogv|ogg|flv|wmv|mpg|mpeg)(?:$|[?#])/i;
const STREAM_EXT = /\.(m3u8|mpd)(?:$|[?#])/i;
const PLATFORMS = [
  [/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i, "YouTube"],
  [/(^|\.)(facebook\.com|fb\.watch|fb\.com)$/i, "Facebook"],
  [/(^|\.)instagram\.com$/i, "Instagram"],
  [/(^|\.)(tiktok\.com)$/i, "TikTok"],
  [/(^|\.)(x\.com|twitter\.com)$/i, "X (Twitter)"],
  [/(^|\.)vimeo\.com$/i, "Vimeo"],
  [/(^|\.)dailymotion\.com$/i, "Dailymotion"],
  [/(^|\.)(likee\.video|snapchat\.com|threads\.net|linkedin\.com|reddit\.com|pinterest\.com)$/i, "এই সাইট"]
];
const SAVEFROM = "https://en.savefrom.net/#url=";
const MAX_IN_BROWSER = 1024 * 1024 * 1024; // 1 GB: larger files open directly instead

const $ = id => document.getElementById(id);
let controller = null;

function status(text, type = "") {
  const el = $("videoStatus");
  el.textContent = text;
  el.className = `video-status ${type}`;
  el.classList.toggle("hidden", !text);
}
function progress(pct) {
  const bar = $("videoProgress");
  bar.classList.toggle("hidden", pct == null);
  if (pct != null) bar.firstElementChild.style.width = `${pct}%`;
}
const toBn = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const mb = n => toBn((n / 1048576).toFixed(1));

function fileName(url, type) {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
    if (last && /\.[a-z0-9]{2,4}$/i.test(last)) return last.replace(/[^\w.\-() ]+/g, "_").slice(0, 120);
  } catch {}
  const ext = (type && type.split("/")[1]?.split(";")[0]) || "mp4";
  return `video-${new Date().toISOString().slice(0, 10)}.${ext.replace("quicktime", "mov")}`;
}

function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// When the browser can't read the file (the other site blocks it), open it so the user can save it.
function openDirect(url, name) {
  const a = document.createElement("a");
  a.href = url; a.download = name; a.target = "_blank"; a.rel = "noopener noreferrer";
  document.body.append(a); a.click(); a.remove();
  status("ভিডিওটি নতুন ট্যাবে খোলা হয়েছে। ডাউনলোড শুরু না হলে ভিডিওর ⋮ মেনু থেকে \"Download\" চাপুন, অথবা কম্পিউটারে ডান-ক্লিক করে \"Save video as…\" বেছে নিন।", "info");
}

async function download(url) {
  controller?.abort();
  controller = new AbortController();
  const btn = $("videoDownloadBtn");
  btn.disabled = true; btn.textContent = "ডাউনলোড হচ্ছে…";
  progress(0);
  status("ভিডিও আনা হচ্ছে…");
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get("content-type") || "";
    if (type && !/^video\/|^application\/octet-stream|^binary\//i.test(type) && !VIDEO_EXT.test(url)) {
      progress(null);
      status("এই লিঙ্কে কোনো ভিডিও ফাইল পাওয়া যায়নি। সরাসরি ভিডিও ফাইলের লিঙ্ক দিন (যেমন …/video.mp4)।", "error");
      return;
    }
    const total = Number(res.headers.get("content-length")) || 0;
    if (total > MAX_IN_BROWSER || !res.body) { controller.abort(); progress(null); openDirect(url, fileName(url, type)); return; }
    const reader = res.body.getReader();
    const chunks = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      if (got > MAX_IN_BROWSER) { controller.abort(); progress(null); openDirect(url, fileName(url, type)); return; }
      if (total) progress(Math.round((got / total) * 100));
      status(total ? `ডাউনলোড হচ্ছে… ${mb(got)} / ${mb(total)} MB` : `ডাউনলোড হচ্ছে… ${mb(got)} MB`);
    }
    const name = fileName(url, type);
    saveBlob(new Blob(chunks, { type: type || "video/mp4" }), name);
    progress(100);
    status(`ডাউনলোড সম্পন্ন: ${name} (${mb(got)} MB)`, "success");
  } catch (err) {
    progress(null);
    if (err.name === "AbortError") return;
    // Most often the other website doesn't allow other sites to read its files (CORS).
    openDirect(url, fileName(url, ""));
  } finally {
    btn.disabled = false; btn.textContent = "ডাউনলোড";
  }
}

function openSaveFrom(url, why = "") {
  progress(null);
  window.open(SAVEFROM + encodeURIComponent(url), "_blank", "noopener,noreferrer");
  status(`${why}SaveFrom.net নতুন ট্যাবে খোলা হয়েছে। সেখানে ভিডিওর মান (যেমন 720p) বেছে "Download" চাপুন। ট্যাব না খুললে ব্রাউজারে পপ-আপের অনুমতি দিন।`, "info");
}

function readUrl() {
  const raw = $("videoUrl").value.trim();
  if (!raw) { status("ভিডিওর লিঙ্ক পেস্ট করুন।", "error"); $("videoUrl").focus(); return null; }
  const url = validUrl(raw);
  if (!url) { status("লিঙ্কটি সঠিক নয়। পুরো লিঙ্ক কপি করে পেস্ট করুন।", "error"); return null; }
  $("videoUrl").value = url;
  return url;
}

function handle() {
  const url = readUrl();
  if (!url) return;
  const platform = PLATFORMS.find(([re]) => re.test(new URL(url).hostname));
  if (platform) { openSaveFrom(url, `${platform[1]}-এর ভিডিও: `); return; }
  if (STREAM_EXT.test(url)) { openSaveFrom(url, "এটি স্ট্রিমিং লিঙ্ক: "); return; }
  download(url);
}

export function setupVideoDownloader() {
  const btn = $("videoDownloadBtn");
  if (!btn || btn.dataset.ready) return;
  btn.dataset.ready = "1";
  btn.addEventListener("click", handle);
  $("videoSaveFromBtn")?.addEventListener("click", () => { const url = readUrl(); if (url) openSaveFrom(url); });
  $("videoUrl").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); handle(); } });
  $("videoPasteBtn")?.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) { $("videoUrl").value = text.trim(); status(""); }
    } catch { $("videoUrl").focus(); status("পেস্ট করার অনুমতি পাওয়া যায়নি। বক্সে চেপে ধরে \"Paste\" করুন।", "info"); }
  });
}
