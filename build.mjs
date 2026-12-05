// Builds ./dist: minified HTML/CSS and minified + obfuscated JS (readable source stays in the repo).
// Run: npm install && npm run build   (GitHub Actions does this on every push to main.)
import { promises as fs } from "node:fs";
import path from "node:path";
import { minify as terser } from "terser";
import JavaScriptObfuscator from "javascript-obfuscator";
import CleanCSS from "clean-css";
import { minify as htmlMin } from "html-minifier-terser";

const OUT = "dist";
const SKIP = new Set([".git", ".github", "node_modules", "dist", "package.json", "package-lock.json", "build.mjs", ".gitignore", "README.md", "firestore.rules"]);
// Files whose text must stay exactly as written (config the owner edits, tiny files).
const KEEP_READABLE = new Set(["adsense-config.js", "appcheck-config.js"]);

async function js(src, name) {
  if (KEEP_READABLE.has(name)) return src;
  const t = await terser(src, { module: true, compress: { passes: 2 }, mangle: { toplevel: false }, format: { comments: false } });
  return JavaScriptObfuscator.obfuscate(t.code, {
    compact: true, target: "browser",
    identifierNamesGenerator: "hexadecimal",
    stringArray: true, stringArrayThreshold: 0.75, stringArrayEncoding: ["base64"], stringArrayWrappersCount: 1,
    splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false,
    renameGlobals: false, renameProperties: false, selfDefending: false, debugProtection: false, disableConsoleOutput: false,
    transformObjectKeys: false, unicodeEscapeSequence: false, simplify: true
  }).getObfuscatedCode();
}

async function walk(dir, rel = "") {
  for (const e of await fs.readdir(path.join(dir, rel), { withFileTypes: true })) {
    if (!rel && SKIP.has(e.name)) continue;
    const r = path.join(rel, e.name);
    if (e.isDirectory()) { await fs.mkdir(path.join(OUT, r), { recursive: true }); await walk(dir, r); continue; }
    const from = path.join(dir, r), to = path.join(OUT, r);
    const ext = path.extname(e.name).toLowerCase();
    if (ext === ".js") await fs.writeFile(to, await js(await fs.readFile(from, "utf8"), e.name));
    else if (ext === ".css") await fs.writeFile(to, new CleanCSS({ level: 1 }).minify(await fs.readFile(from, "utf8")).styles);
    else if (ext === ".html") await fs.writeFile(to, await htmlMin(await fs.readFile(from, "utf8"), {
      collapseWhitespace: true, conservativeCollapse: true, removeComments: true, minifyCSS: true,
      minifyJS: { module: false, compress: true, mangle: true }
    }));
    else await fs.copyFile(from, to);
  }
}
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await walk(".");
await fs.writeFile(path.join(OUT, ".nojekyll"), "");
console.log("Built to ./dist");
