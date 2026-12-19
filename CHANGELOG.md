# Changelog

All notable changes to LoadBench are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.3] - 2026-12-18

### Changed
- Route updater endpoint checks through `updates.patchcraft.dev` with GitHub fallback (`src-tauri/tauri.conf.json`).

## [1.2.2] - 2026-12-18

### Changed
- Updated frontend and Rust runtime dependencies (`react-dom` 19.3.1, `lucide-react` 1.90.0, `vite` 8.4.2, `serde_json`, `cookie`, and `url` security/yanked lockfile refreshes).
- Added Tauri lockfile parity checks, `cargo-audit` coverage on `src-tauri/Cargo.lock`, and PatchCraft site release-sync workflows.

## [1.2.1] - 2026-11-29

### Fixed
- Corrected the Resal / Noble-Abel energy balance in `src/utils/ballisticsEngine.ts` by computing chemical energy from `massBurntKg * qexJKg` with matching `gammaThMinus1 = forceConstantJKg / qexJKg`, progressive bore-wall thermal heat loss, tracked RK4 bore friction work, Pidduck-Kent/Lagrange breech pressure gradient, boat-tail seating displacement (`0.86`), and updated 7-perf/flake form functions.
- Removed the redundant copper density multiplier in `src/utils/stabilityEngine.ts` and raised the monolithic copper optimal stability threshold to `Sg >= 1.5`.
- Updated `cup_thickness_in` to `0.027` across all 18 standard Large Rifle Primers in `src/data/primers.json`, eliminating false thin-cup warnings on `.308 Winchester` and `6.5 Creedmoor`.
- Recalibrated fast-pistol and ultra-slow `.50 BMG` `burn_rate_ba` values and normalized `burn_chart_ranking` to contiguous `1..181` strictly sorted by descending `burn_rate_ba` in `src/data/propellants.json`.
- Corrected catalog dimensions and SAAMI limits in `src/data/cartridges.json` for `7.5x55mm Swiss` (`0.308"` bore/groove), `9mm Luger / 9x19mm Parabellum (NATO)` (35,000 psi MAP, 13.3 gr H2O), `.45 ACP` (26.2 gr H2O), `.308 Winchester` (exact 62,000 psi MAP), and `6.5 Creedmoor` (exact 62,000 psi MAP).
- Fixed responsive desktop layout at `1100x720` in `src/App.css` so navbar controls stay on a uniform `28px` single row, diagnostics remain `4x2` down to `960px`, `BallisticsChart` and its barrel graphic do not clip above the status bar, and status bar timing never wraps.
- Wired `stabilityResult` into `DiagnosticsDeck.tsx` for accurate 4-state stability classification, added `Escape` dismissal for `Navbar.tsx` dropdowns, selected representative median projectiles, twist rates, and propellants on cartridge switch/reset in `src/App.tsx`, prevented duplicate brand prefixes with `formatBrandName` across 8 tool/report modals, and added strict `burn_rate_ba` sorting and a footer Close button to `PowderBurnChartModal.tsx`.
- Added published rifle, handgun, and `.50 BMG` accuracy benchmarks plus primer/propellant/cartridge catalog integrity assertions to the Vitest suite.

## [1.2.0] - 2026-11-28

### Changed
- Relicensed LoadBench under the BSD 3-Clause License (`LICENSE`, `package.json`, `src-tauri/Cargo.toml`, `LicenseModal.tsx`).
- Upgraded interior ballistics integration in `src/utils/ballisticsEngine.ts` to a 4th-order Runge-Kutta (RK4) solver with muzzle-exit interpolation, thermodynamic gas temperature estimation, and strict input validation.
- Consolidated onto a single TypeScript RK4 solver and removed the unused, divergent Rust solver (`src-tauri/src/ballistics/`) and unused Rust `.vol` parser (`src-tauri/src/formats/`), renaming the Cargo package to `loadbench` / `loadbench_lib`.
- Replaced exterior ballistics drag approximations in `src/utils/trajectoryEngine.ts` with BRL G1 and G7 Mach-vs-Cd drag tables, ICAO atmospheric density scaling, RK4 flight integration, and iterative zero-angle convergence.
- Replaced the inverted OBT lookup in `src/utils/obtEngine.ts` with Chris Long's odd/even barrel-length equations.
- Updated `src/utils/recoilEngine.ts` so muzzle brakes attenuate propellant gas momentum consistently across recoil energy, velocity, and impulse.
- Replaced the rasterized app icon with a flat geometric vector SVG master (`public/icon.svg`, `src-tauri/icons/`) and unified the UI theme onto flat charcoal surfaces with a single primary accent (`#3b82f6`).
- Removed external Google Fonts links from `index.html` and removed dead `armstrader.store` and 404 sibling links, pointing project links and updates to `https://github.com/cook0001/loadbench-source`.
- Wired all 14 controls in `SettingsModal.tsx` (unit system, pressure unit including MPa, temperature scale, RK4 `dt`, Lagrange factor, barrel heat loss, MAP caution threshold, monolithic engraving P0, ambient weather, sound alerts, and reloader profile).
- Converted all 31 modals in `src/App.tsx` to conditional `React.lazy` rendering so closed modals do zero background work and production bundles split cleanly.

### Added
- Tauri v2 least-privilege capability manifest (`src-tauri/capabilities/default.json`), explicit WebView Content Security Policy, and file-open extension and 2 MB size guards in `src-tauri/src/lib.rs` with unit tests.
- Non-forced GitHub Releases auto-updater (`tauri-plugin-updater`, `tauri-plugin-process`, `src/utils/updater.ts`) with optional user-initiated installation from the status bar and Help menu.
- macOS Developer ID code signing, Hardened Runtime (`bundle.macOS.hardenedRuntime`), and Apple notarization verification in `.github/workflows/release.yml`.
- Linux GPG signing in `.github/workflows/release.yml` for embedded AppImage and RPM signatures, detached `.asc` signatures on `.AppImage`/`.deb`/`.rpm`, and GPG-signed `SHA256SUMS.txt.asc`.
- Vitest unit test suite covering interior ballistics, G1/G7 exterior trajectories, OBT nodes, charge solver, recoil, gyroscopic stability, CBTO, case water capacity, barrel length stepping, reverse Ba solving, file parsers, and formatters.
- `@media print` stylesheets for monochrome printing of `RangeCardModal` and `AmmoCanLabelModal`.

### Fixed
- Lossless `.loadbench` / `.ldb` round-trip serialization and catalog hydration in `SaveLoadProjectModal.tsx` and `src/utils/fileParsers.ts`.
- Metric input conversions across `CartridgeDeck`, `ProjectileDeck`, `PropellantDeck`, `DiagnosticsDeck`, and `RangeCardModal`, plus dynamic charge slider bounds for handgun through `.50 BMG` loads.
- Overpressure status classification strictly above 100% MAP and handgun starting-charge calculation in `src/utils/chargeSolverEngine.ts` (removing the `< 1700 bar` rifle floor override).
- SAAMI MAP limits in `src/data/cartridges.json` for `.223 Remington`, `.308 Winchester`, `6.5 Creedmoor`, and `.38 Special (+P)`.
- HTML escaping in `ExportReportModal.tsx` print sheet generation.
- Quote-aware CSV parsing in `src/utils/fileParsers.ts`, `.vol` bore-area unit consistency in `EcosystemModal.tsx`, and `.vol`/`.qdf` support in drag-and-drop file ingestion.
- `BallisticsChart.tsx` canvas height clipping, missing `ResizeObserver`, and per-mousemove base canvas redraw overhead.
- Full-text content search in `UserManualModal.tsx`, `.btn-icon` styling, `.50 BMG` primer pocket labeling, and stale closure/StrictMode listener cleanup in `src/App.tsx`.
- Hardened CI workflows (`.github/workflows/qc.yml`, `release.yml`, `audit.yml`) and `scripts/verify.sh` by removing `|| true` suppressions, enforcing `cargo fmt --check`, `cargo clippy --all-targets`, and `npm test`, and upgrading `vite` to resolve high-severity npm audit advisories.

## [1.1.0] - 2026-09-20

### Added
- Native macOS, Windows, and Linux release workflow with Tauri Minisign updater artifacts and `SHA256SUMS.txt` checksums.
- File associations for `.loadbench`, `.ldb`, `.wildcat`, `.wcs`, and `.vol` plus `RunEvent::Opened` file-open handling.
- In-app `LicenseModal` and `UserManualModal`, `SaveLoadProjectModal`, `SafeChargeSolverModal`, `PrimerDatabaseModal` (109 primers), `PowderBurnChartModal`, `BulletJumpModal`, `PowderMeasureModal`, `RangeCardModal`, `AmmoCanLabelModal`, `BatchCostModal`, `CartridgeCompareModal`, `ThermalStabilityModal`, `BackupRestoreModal`, `SettingsModal`, `CartridgeSelectorModal` (385 cartridges), and `ProjectileDatabaseModal` (1,120 projectiles).
- Local verification pipeline script (`scripts/verify.sh`).
