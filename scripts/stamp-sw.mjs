// Copy the build version into dist/public/sw.js. Browsers only reinstall a
// service worker when its bytes change; without this stamp a new build keeps
// the previous precache and offline screens can request chunks that were never
// cached.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const manifestPath = path.join(root, "dist", "public", "asset-manifest.json");
const swPath = path.join(root, "dist", "public", "sw.js");

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const version = String(manifest.version || Date.now().toString(36));
const sw = fs.readFileSync(swPath, "utf8");
const marker = /const BUILD_VERSION = "[^"]*";/;
if (!marker.test(sw)) {
  console.error("stamp-sw: BUILD_VERSION marker not found in dist/public/sw.js");
  process.exit(1);
}
fs.writeFileSync(swPath, sw.replace(marker, `const BUILD_VERSION = "${version}";`));
console.log(`stamp-sw: ${version}`);
