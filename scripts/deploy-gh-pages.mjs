import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webDist = path.join(rootDir, "apps", "web", "dist");
const targetRepo = process.env.GHPAGES_REPO || "git@github.com:MarcoWorms/marcoworms.github.io.git";
const targetBranch = process.env.GHPAGES_BRANCH || "master";
const subFolder = process.env.GHPAGES_SUBFOLDER || "scamshield";

console.log(`Building ScamShield PWA with VITE_BASE_PATH=/${subFolder}/ ...`);
execFileSync("npm", ["--workspace", "@scamshield/web", "run", "build"], {
  cwd: rootDir,
  env: { ...process.env, VITE_BASE_PATH: `/${subFolder}/` },
  stdio: "inherit",
});

// Remove unused Vite-emitted duplicate .wasm copy in dist/assets/ since ort.env.wasm.wasmPaths points to ./ort/
const assetsDir = path.join(webDist, "assets");
if (fs.existsSync(assetsDir)) {
  for (const file of fs.readdirSync(assetsDir)) {
    if (file.startsWith("ort-wasm-") && file.endsWith(".wasm")) {
      fs.unlinkSync(path.join(assetsDir, file));
      console.log(`Removed duplicate WASM asset: assets/${file}`);
    }
  }
}

// Remove Cloudflare-only _headers file (GitHub Pages uses the in-HTML CSP meta tag)
const cfHeaders = path.join(webDist, "_headers");
if (fs.existsSync(cfHeaders)) fs.unlinkSync(cfHeaders);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "scamshield-ghpages-"));
try {
  console.log(`Sparse-cloning ${targetRepo} (${targetBranch})...`);
  execFileSync(
    "git",
    ["clone", "--depth", "1", "--filter=blob:none", "--sparse", "--branch", targetBranch, targetRepo, tmpDir],
    { stdio: "inherit" }
  );
  execFileSync("git", ["sparse-checkout", "set", subFolder], { cwd: tmpDir, stdio: "inherit" });

  const destDir = path.join(tmpDir, subFolder);
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.cpSync(webDist, destDir, { recursive: true });

  execFileSync("git", ["add", subFolder], { cwd: tmpDir, stdio: "inherit" });
  const status = execFileSync("git", ["status", "--short"], { cwd: tmpDir, encoding: "utf8" }).trim();
  if (!status) {
    console.log("No changes to deploy to GitHub Pages.");
    process.exit(0);
  }

  console.log("Staged changes in marcoworms.github.io:\n" + status);
  execFileSync("git", ["commit", "-m", `Deploy ScamShield offline PWA to /${subFolder}/`], {
    cwd: tmpDir,
    stdio: "inherit",
  });
  execFileSync("git", ["push", "origin", targetBranch], { cwd: tmpDir, stdio: "inherit" });
  console.log(`Deployed to https://worms.io/${subFolder}/`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
