import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(rootDir, "training", "exported_models");

// Keep every static asset strictly under Cloudflare Workers Static Assets 25 MiB per-file limit
const MAX_CHUNK_BYTES = 18 * 1024 * 1024;

const targets = [
  { dir: path.join(rootDir, "apps", "web", "public", "models"), chunkLarge: true },
  { dir: path.join(rootDir, "apps", "extension", "public", "models"), chunkLarge: false },
];

if (!fs.existsSync(sourceDir)) {
  console.error(`Source model directory not found: ${sourceDir}`);
  console.error("Pass a folder containing exported ONNX models: npm run models:install -- /path/to/exported_models");
  process.exit(1);
}

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function writeArtifact(srcPath, baseName, destDir, chunkLarge) {
  const buf = fs.readFileSync(srcPath);
  const digest = sha256Buffer(buf);

  // Clean old copies/parts of this artifact first
  for (const existing of fs.readdirSync(destDir)) {
    if (existing === baseName || existing.startsWith(`${baseName}.part`)) {
      fs.unlinkSync(path.join(destDir, existing));
    }
  }

  if (!chunkLarge || buf.byteLength <= MAX_CHUNK_BYTES) {
    fs.writeFileSync(path.join(destDir, baseName), buf);
    return { file: baseName, parts: null, bytes: buf.byteLength, sha256: digest };
  }

  const parts = [];
  for (let offset = 0, idx = 0; offset < buf.byteLength; offset += MAX_CHUNK_BYTES, idx += 1) {
    const slice = buf.subarray(offset, Math.min(buf.byteLength, offset + MAX_CHUNK_BYTES));
    const partName = `${baseName}.part${idx}`;
    fs.writeFileSync(path.join(destDir, partName), slice);
    parts.push(partName);
  }
  return { file: null, parts, bytes: buf.byteLength, sha256: digest };
}

const manifestPath = path.join(sourceDir, "manifest.json");
const baseManifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  : { schemaVersion: 1, calibration: {}, models: {} };

const hasText = fs.existsSync(path.join(sourceDir, "text_scam_int8.onnx"));
const hasTok = fs.existsSync(path.join(sourceDir, "text_tokenizer.json"));
const hasAudio = fs.existsSync(path.join(sourceDir, "voiceguard_int8.onnx"));

if (!hasText && !hasAudio) {
  console.error(`No recognized ONNX models found in ${sourceDir}`);
  process.exit(1);
}

for (const target of targets) {
  fs.mkdirSync(target.dir, { recursive: true });
  const manifest = structuredClone(baseManifest);
  manifest.models = manifest.models || {};
  manifest.calibration = manifest.calibration || {};

  if (hasText && hasTok) {
    const info = writeArtifact(
      path.join(sourceDir, "text_scam_int8.onnx"),
      "text_scam_int8.onnx",
      target.dir,
      target.chunkLarge
    );
    fs.copyFileSync(
      path.join(sourceDir, "text_tokenizer.json"),
      path.join(target.dir, "text_tokenizer.json")
    );
    manifest.models.text = {
      ...(manifest.models.text || {}),
      name: manifest.models.text?.name || "scamshield-mmbert-small-int8",
      file: info.file,
      parts: info.parts,
      tokenizerFile: "text_tokenizer.json",
      bytes: info.bytes,
      sha256: info.sha256,
      available: true,
    };
  }

  if (hasAudio) {
    const info = writeArtifact(
      path.join(sourceDir, "voiceguard_int8.onnx"),
      "voiceguard_int8.onnx",
      target.dir,
      target.chunkLarge
    );
    manifest.models.audio = {
      ...(manifest.models.audio || {}),
      name: manifest.models.audio?.name || "scamshield-voiceguard-tiny-int8",
      file: info.file,
      parts: info.parts,
      bytes: info.bytes,
      sha256: info.sha256,
      available: true,
    };
  }

  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(target.dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    `Installed models to ${path.relative(rootDir, target.dir)} (text=${hasText && hasTok}, audio=${hasAudio}, chunked=${target.chunkLarge})`
  );
}
