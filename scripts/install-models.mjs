import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(rootDir, "training", "exported_models");

const targets = [
  path.join(rootDir, "apps", "web", "public", "models"),
  path.join(rootDir, "apps", "extension", "public", "models"),
];

if (!fs.existsSync(sourceDir)) {
  console.error(`Source model directory not found: ${sourceDir}`);
  console.error("Export trained ONNX models from Colab G4 into training/exported_models/ first,");
  console.error("or pass a custom folder: npm run models:install -- /path/to/exported_models");
  process.exit(1);
}

const allowedFiles = new Set([
  "manifest.json",
  "text_scam_int8.onnx",
  "text_tokenizer.json",
  "voiceguard_int8.onnx",
]);

function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

const found = fs.readdirSync(sourceDir).filter((name) => allowedFiles.has(name));
if (found.length === 0) {
  console.error(`No recognized model artifacts found in ${sourceDir}`);
  process.exit(1);
}

const manifestPath = path.join(sourceDir, "manifest.json");
const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  : { schemaVersion: 1, models: {} };

for (const file of found) {
  if (file === "manifest.json") continue;
  const srcPath = path.join(sourceDir, file);
  const stat = fs.statSync(srcPath);
  const digest = sha256(srcPath);
  if (file === "text_scam_int8.onnx") {
    manifest.models.text = {
      ...(manifest.models.text || {}),
      file,
      tokenizerFile: found.includes("text_tokenizer.json") ? "text_tokenizer.json" : null,
      bytes: stat.size,
      sha256: digest,
      available: true,
    };
  }
  if (file === "voiceguard_int8.onnx") {
    manifest.models.audio = {
      ...(manifest.models.audio || {}),
      file,
      bytes: stat.size,
      sha256: digest,
      available: true,
    };
  }
}

manifest.updatedAt = new Date().toISOString();

for (const targetDir of targets) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of found) {
    if (file === "manifest.json") continue;
    fs.copyFileSync(path.join(sourceDir, file), path.join(targetDir, file));
  }
  fs.writeFileSync(path.join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Installed ${found.length} artifact(s) to ${path.relative(rootDir, targetDir)}`);
}
