#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

START_TIME=$(date +%s)

echo "[1/9] Checking version synchronization..."
PKG_VER=$(node -p "require('./package.json').version")
TAURI_VER=$(node -p "require('./src-tauri/tauri.conf.json').version")
CARGO_VER=$(grep -E '^version\s*=' src-tauri/Cargo.toml | head -1 | tr -d ' "' | cut -d= -f2)

if [ "$PKG_VER" != "$TAURI_VER" ] || [ "$PKG_VER" != "$CARGO_VER" ]; then
  echo "ERROR: Version mismatch detected:"
  echo "  package.json:              $PKG_VER"
  echo "  src-tauri/tauri.conf.json: $TAURI_VER"
  echo "  src-tauri/Cargo.toml:      $CARGO_VER"
  exit 1
fi
echo "OK: version $PKG_VER synchronized across manifests."

node -e '
const fs = require("fs");
const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
const cargo = fs.readFileSync("src-tauri/Cargo.lock", "utf8");
const rustVers = new Map();
for (const m of cargo.matchAll(/name = "([^"]+)"\r?\nversion = "([^"]+)"/g)) {
  if (m[1] === "tauri" || m[1].startsWith("tauri-plugin-")) {
    rustVers.set(m[1], m[2]);
  }
}
const pairs = [
  ["@tauri-apps/api", "tauri"],
  ["@tauri-apps/plugin-opener", "tauri-plugin-opener"],
  ["@tauri-apps/plugin-process", "tauri-plugin-process"],
  ["@tauri-apps/plugin-updater", "tauri-plugin-updater"],
];
let failed = false;
for (const [npmPkg, crate] of pairs) {
  const npmVer = lock.packages["node_modules/" + npmPkg]?.version;
  const crateVer = rustVers.get(crate);
  const mm = (v) => (v ? v.split(".").slice(0, 2).join(".") : "missing");
  if (!npmVer || !crateVer || mm(npmVer) !== mm(crateVer)) {
    console.error(`ERROR: Tauri package version mismatch: ${crate} (${crateVer || "missing"}) vs ${npmPkg} (${npmVer || "missing"})`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log("OK: Tauri npm and Cargo plugin major.minor versions match.");
'

echo "[2/9] Running TypeScript typecheck..."
npm run typecheck

echo "[3/9] Running Vitest unit tests..."
npm test

echo "[4/9] Building production frontend bundle..."
npx vite build

echo "[5/9] Auditing npm dependencies (high+)..."
npm audit --audit-level=high

echo "[6/9] Checking Rust formatting..."
cargo fmt --manifest-path src-tauri/Cargo.toml --check

echo "[7/9] Running cargo check..."
cargo check --manifest-path src-tauri/Cargo.toml

echo "[8/9] Running cargo clippy (--all-targets -D warnings)..."
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings

echo "[9/9] Running Rust unit tests..."
cargo test --manifest-path src-tauri/Cargo.toml

MISSING_PREFIXES=0
while IFS= read -r file; do
  if awk '/^[[:space:]]*backdrop-filter:/ { if (prev !~ /-webkit-backdrop-filter:/) exit 1 } { prev = $0 }' "$file"; then
    :
  else
    echo "ERROR: Missing preceding -webkit-backdrop-filter in $file"
    MISSING_PREFIXES=$((MISSING_PREFIXES + 1))
  fi
done < <(find src -type f -name "*.css")

if [ "$MISSING_PREFIXES" -gt 0 ]; then
  exit 1
fi

END_TIME=$(date +%s)
echo "All verification checks passed in $((END_TIME - START_TIME))s."
