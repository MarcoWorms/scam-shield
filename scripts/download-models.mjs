import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(rootDir, "training", "exported_models");
const tag = process.argv[2] || "v0.2.0";
const repo = "MarcoWorms/scam-shield";
const files = [
  "text_scam_int8.onnx",
  "text_tokenizer.json",
  "voiceguard_int8.onnx",
  "manifest.json",
];

fs.mkdirSync(outDir, { recursive: true });

for (const file of files) {
  const url = `https://github.com/${repo}/releases/download/${tag}/${file}`;
  console.log(`Downloading ${file} from ${tag}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed downloading ${url}: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(outDir, file), buf);
}

execFileSync(process.execPath, [path.join(rootDir, "scripts", "install-models.mjs"), outDir], {
  stdio: "inherit",
});
