# Security Policy

## Supported Versions

| Version | Supported | Notes |
| :--- | :--- | :--- |
| 1.2.x | Yes | Current release line |
| < 1.2.0 | No | Unsupported |

## Reporting a Vulnerability

Please report security issues, file-parsing bugs, or numerical safety defects privately rather than in public issues:

1. Open the repository **Security** tab at `https://github.com/cook0001/loadbench-source/security/advisories/new`.
2. Include the affected version, OS/architecture, minimal reproduction steps or sample input file, and expected vs. observed behavior.

Target response windows: acknowledgment within 48 hours, triage within 5 business days, and a coordinated release via GitHub Releases once fixed.

## Security and Privacy Architecture

- Local-first execution: all ballistics calculations, custom catalogs, preferences, and saved recipes stay strictly on the local machine. LoadBench sends no telemetry, analytics, or user load data over the network, and bundles no third-party web fonts or remote scripts.
- Optional signed updates: desktop builds check `https://github.com/cook0001/loadbench-source/releases/latest/download/latest.json` using Minisign signature verification (`tauri-plugin-updater`). Updates are never forced; installation and restart occur only when initiated by the user.
- Release signing and verification:
  - macOS universal `.app` bundles and `.dmg` installers are signed with an Apple Developer ID Application certificate under Hardened Runtime, and notarized/stapled when Apple notarization credentials are configured.
  - Linux release builds embed a GPG signature inside `.AppImage` and `.rpm` packages, publish detached ASCII-armored GPG signatures (`.asc`) for `.AppImage`, `.deb`, and `.rpm` artifacts, publish `loadbench-signing-key.asc`, and publish a GPG-signed `SHA256SUMS.txt` manifest (`SHA256SUMS.txt.asc`).
- Desktop sandboxing: Tauri v2 capabilities (`src-tauri/capabilities/default.json`) follow least privilege, `tauri.conf.json` enforces an explicit Content Security Policy, external links are scoped via `opener:allow-open-url`, and OS-opened files enforce extension allowlists and a 2 MB size limit.
- Input safety: imported recipe and CSV files are parsed without silent fallback corruption, and printable HTML reports escape all user-supplied text.

## Verifying Release Artifacts

macOS:

```bash
codesign --verify --deep --strict --verbose=2 /Applications/LoadBench.app
xcrun stapler validate /Applications/LoadBench.app
```

Linux (after importing the maintainer's GPG public key):

```bash
gpg --verify SHA256SUMS.txt.asc SHA256SUMS.txt
sha256sum -c --ignore-missing SHA256SUMS.txt

# Detached package signature (.AppImage, .deb, or .rpm)
gpg --verify LoadBench_1.2.0_amd64.deb.asc LoadBench_1.2.0_amd64.deb

# Embedded RPM header signature
rpm --checksig LoadBench-1.2.0-1.x86_64.rpm

# Embedded AppImage signature
./LoadBench_1.2.0_amd64.AppImage --appimage-signature
```
