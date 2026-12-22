import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const extDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(extDir, "dist");
const publicDir = path.join(extDir, "public");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

copyRecursive(publicDir, distDir);

const ortDistCandidates = [
  path.join(extDir, "node_modules", "onnxruntime-web", "dist"),
  path.join(extDir, "..", "..", "node_modules", "onnxruntime-web", "dist"),
];
const ortDist = ortDistCandidates.find((p) => fs.existsSync(p));
const wantedOrt = new Set(["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]);
if (ortDist) {
  const ortOut = path.join(distDir, "ort");
  fs.mkdirSync(ortOut, { recursive: true });
  for (const file of fs.readdirSync(ortDist)) {
    if (wantedOrt.has(file)) {
      fs.copyFileSync(path.join(ortDist, file), path.join(ortOut, file));
    }
  }
}

const commonOpts = {
  bundle: true,
  platform: "browser",
  target: "es2022",
  sourcemap: false,
  minify: true,
};

await Promise.all([
  build({ ...commonOpts, format: "esm", entryPoints: [path.join(extDir, "src/background/background.js")], outfile: path.join(distDir, "background.js") }),
  build({ ...commonOpts, format: "esm", entryPoints: [path.join(extDir, "src/offscreen/offscreen.js")], outfile: path.join(distDir, "offscreen.js") }),
  build({ ...commonOpts, format: "esm", entryPoints: [path.join(extDir, "src/popup/popup.js")], outfile: path.join(distDir, "popup.js") }),
  build({ ...commonOpts, format: "iife", entryPoints: [path.join(extDir, "src/content/content.js")], outfile: path.join(distDir, "content.js") }),
]);

const zipPath = path.join(extDir, "scamshield-extension.zip");
fs.rmSync(zipPath, { force: true });
try {
  execFileSync("zip", ["-rq", zipPath, "."], { cwd: distDir });
  console.log(`Built extension in apps/extension/dist and packaged apps/extension/scamshield-extension.zip`);
} catch {
  console.log(`Built extension in apps/extension/dist (install 'zip' to also produce a store archive)`);
}
