import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ortDistCandidates = [
  path.join(webDir, "node_modules", "onnxruntime-web", "dist"),
  path.join(webDir, "..", "..", "node_modules", "onnxruntime-web", "dist"),
];

const ortDist = ortDistCandidates.find((p) => fs.existsSync(p));
if (!ortDist) {
  console.error("Could not locate onnxruntime-web/dist");
  process.exit(1);
}

const outDir = path.join(webDir, "public", "ort");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const wanted = new Set(["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]);
let copied = 0;
for (const file of fs.readdirSync(ortDist)) {
  if (wanted.has(file)) {
    fs.copyFileSync(path.join(ortDist, file), path.join(outDir, file));
    copied += 1;
  }
}

console.log(`Copied ${copied} ONNX Runtime Web asset(s) into apps/web/public/ort/`);
