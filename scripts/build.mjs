import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const staticFiles = [
  "index.html",
  "styles.css",
  "app.js",
  "model.js",
  "solver.js",
  "diagram.js",
];

async function build() {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  for (const file of staticFiles) {
    await cp(path.join(rootDir, file), path.join(distDir, file));
  }

  console.log(`build: wrote ${staticFiles.length} files to ${distDir}`);
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
