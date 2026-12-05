// Turns a pasted video link into a safe embed. Only YouTube, Facebook and Vimeo are embedded; other https links just open in a new tab.
const YT = /^[\w-]{11}$/;
export function parseVideo(raw) {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^(www|m|web|mobile)\./, "").toLowerCase();
  const open = u.href;
  // YouTube
  let id = "";
  if (host === "youtu.be") id = u.pathname.split("/")[1] || "";
  else if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
    else { const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/); if (m) id = m[1]; }
  }
  if (YT.test(id)) return { platform: "YouTube", id, open, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1` };
  // Facebook (videos, reels, watch, fb.watch)
  if (host === "facebook.com" || host === "fb.watch" || host === "fb.com") {
    if (host === "fb.watch" || /\/(videos?|reel|watch|share\/[vr])\b/.test(u.pathname) || u.searchParams.has("v"))
      return { platform: "Facebook", id: "", open, thumb: "", embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(open)}&show_text=false&autoplay=true` };
  }
  // Vimeo
  if (host === "vimeo.com") { const m = u.pathname.match(/^\/(?:\w+\/)*(\d{6,12})/); if (m) return { platform: "Vimeo", id: m[1], open, thumb: "", embed: `https://player.vimeo.com/video/${m[1]}?autoplay=1` }; }
  if (host === "player.vimeo.com") { const m = u.pathname.match(/\/video\/(\d+)/); if (m) return { platform: "Vimeo", id: m[1], open, thumb: "", embed: `https://player.vimeo.com/video/${m[1]}?autoplay=1` }; }
  return { platform: "Link", id: "", open, thumb: "", embed: "" };
}
