import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import asar from "asar";
import semver from "semver";

const root = fileURLToPath(new URL("../", import.meta.url));
const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(version)) throw new Error("Invalid client version");
const base = path.join(root, ".versions", version);
const mod = path.join(base, "mod");
const original = path.join(base, "src");
const electron = path.join(root, "node_modules/electron/dist");
const readPackage = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const client = readPackage(original);
const manifest = readPackage(mod);
const project = readPackage(root);
const runtime = ["axios", "sanitize-filename", "@xhayper/discord-rpc", "ffmpeg-static"];
if (client.version !== version || manifest.version !== version || manifest.productName !== "Extra Mod") {
  throw new Error("Unexpected client or mod version");
}

const copied = new Set();
// Reuse the installed dependency tree, retaining nested versions and the client's own packages.
function copyDependency(name, range, from, stage) {
  const paths = createRequire(path.join(from, "package.json")).resolve.paths(name + "/package.json");
  const source = paths.map((dir) => path.join(dir, name))
    .find((dir) => dir.startsWith(path.join(root, "node_modules") + path.sep) &&
      fs.existsSync(path.join(dir, "package.json")));
  if (!source) throw new Error("Missing project dependency: " + name);
  const dest = path.join(stage, path.relative(root, source));
  const existing = fs.existsSync(path.join(dest, "package.json"));
  const pkg = readPackage(existing ? dest : source);
  if (!semver.satisfies(pkg.version, range)) {
    throw new Error(`Incompatible dependency: ${name} ${pkg.version} (expected ${range})`);
  }
  if (existing || copied.has(source)) return;
  copied.add(source);
  fs.cpSync(source, dest, { recursive: true, filter: (p) => path.basename(p) !== "node_modules" });
  for (const [dep, spec] of Object.entries(pkg.dependencies ?? {})) copyDependency(dep, spec, source, stage);
}

function verifyClient(stage) {
  const appRequire = createRequire(path.join(stage, "package.json"));
  for (const [name, spec] of Object.entries(client.dependencies)) {
    const pkg = readPackage(path.join(stage, "node_modules", name));
    if (!semver.satisfies(pkg.version, spec)) throw new Error("Unexpected bundled version: " + name);
  }
  const certificate = "@yandex-music-int/electron-certificate-verification";
  if (!client.dependencies[certificate]) return;
  const entry = appRequire.resolve(certificate);
  const localRequire = createRequire(entry);
  const pkg = readPackage(path.join(stage, "node_modules", certificate));
  for (const name of [certificate, ...Object.keys(pkg.dependencies)]) {
    if (!localRequire.resolve(name).startsWith(stage + path.sep)) throw new Error("Missing local module: " + name);
  }
  console.log("Using original client certificate verification module", pkg.version);
}

const stage = fs.mkdtempSync(path.join(base, "package-"));
const release = path.join(root, "release");
fs.mkdirSync(release, { recursive: true });
const name = "Extra-Mod-" + project.version + "-win-x64";
const output = fs.mkdtempSync(path.join(release, name + "-"));
const ready = path.join(release, "current.txt");
const resources = path.join(output, "resources");
try {
  for (const item of ["app", "index.js", "preload.js"]) {
    fs.cpSync(path.join(mod, item), path.join(stage, item), { recursive: true, filter: () => true });
  }
  fs.cpSync(path.join(original, "node_modules"), path.join(stage, "node_modules"), { recursive: true, filter: () => true });
  manifest.dependencies = { ...client.dependencies };
  delete manifest.devDependencies;
  delete manifest.build;
  for (const name of runtime) {
    const range = project.dependencies[name];
    copyDependency(name, range, root, stage);
    manifest.dependencies[name] = range;
  }
  fs.writeFileSync(path.join(stage, "package.json"), JSON.stringify(manifest, null, 2));
  verifyClient(stage);
  if (!fs.existsSync(path.join(stage, "node_modules/ffmpeg-static/ffmpeg.exe"))) {
    throw new Error("Missing ffmpeg.exe in the installed ffmpeg-static package");
  }
  console.log("Packing Windows app with", copied.size, "additional packages");
  fs.cpSync(electron, output, {
    recursive: true,
    filter: (p) => !["electron.exe", "default_app.asar"].includes(path.basename(p)),
  });
  fs.copyFileSync(path.join(electron, "electron.exe"), path.join(output, "Extra Mod.exe"));
  fs.cpSync(path.join(mod, "assets"), path.join(resources, "assets"), { recursive: true, filter: () => true });
  for (const ext of ["ico","png"]) {
    const source = path.join(root, "extra-mod." + ext);
    for (const dir of [mod, resources]) fs.copyFileSync(source, path.join(dir, "assets", "icon." + ext));
  }
  await asar.createPackageWithOptions(stage, path.join(resources, "app.asar"), { unpack: "*.exe" });
  if (!fs.existsSync(path.join(resources, "app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe"))) {
    throw new Error("Missing unpacked ffmpeg.exe");
  }
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    fs.readFileSync(path.join(root, "scripts/set-icon.ps1"), "utf8")], { cwd: output, stdio: "inherit" });
  const pointer = ready + "." + process.pid;
  fs.writeFileSync(pointer, path.basename(output) + "\r\n");
  fs.renameSync(pointer, ready);
  console.log("Ready to run:", path.join(output, "Extra Mod.exe"));
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
