# LoadBench User Manual

LoadBench is a desktop interior ballistics simulator and reloading workbench. All calculations and custom catalogs run locally on your machine.

## Table of Contents

1. [Quick Start](#1-quick-start)
2. [Interior Ballistics Model](#2-interior-ballistics-model)
3. [Pressure, Velocity, and Safety Thresholds](#3-pressure-velocity-and-safety-thresholds)
4. [Primer Ignition and Shot-Start Pressure](#4-primer-ignition-and-shot-start-pressure)
5. [Propellant Characteristics and Calibration](#5-propellant-characteristics-and-calibration)
6. [Safe Working Range and Charge Solver](#6-safe-working-range-and-charge-solver)
7. [Optimal Barrel Time (OBT) Harmonics](#7-optimal-barrel-time-obt-harmonics)
8. [Downrange Exterior Trajectory (G1 and G7)](#8-downrange-exterior-trajectory-g1-and-g7)
9. [Free Recoil and Gyroscopic Stability](#9-free-recoil-and-gyroscopic-stability)
10. [CBTO, Bullet Jump, VMD Measure, and Range Cards](#10-cbto-bullet-jump-vmd-measure-and-range-cards)
11. [File Interchange and Settings](#11-file-interchange-and-settings)

## 1. Quick Start

1. Click the active cartridge selector in the top bar (or press `Cmd/Ctrl+O`) to pick from 385 SAAMI, CIP, and wildcat cartridges.
2. In Deck 2 (`Projectile & Seating`), select a projectile from the 1,120-entry catalog or open `Databases -> Projectile Catalog`. Set bullet weight, seating depth, rifling twist, and leade engagement.
3. In Deck 3 (`Propellant & Charge`), choose a propellant from the 181-entry catalog and adjust charge weight, powder temperature, or `Ba` offset.
4. Review the diagnostic cards and the dual-axis pressure/velocity plot on the right panel. Hover anywhere along the chart to inspect travel, pressure, velocity, burn percentage, and elapsed time.

## 2. Interior Ballistics Model

LoadBench integrates projectile motion and propellant combustion using a 4th-order Runge-Kutta (RK4) solver with configurable time step `dt` (1.0, 2.5, or 5.0 µs) and muzzle-exit interpolation:

- Noble-Abel equation of state: `P * (V - eta * m_g) = (gamma - 1) * E_net`, where `eta` is combustion gas covolume (0.85–1.05 cm³/g) and `E_net` accounts for kinetic energy and configurable barrel thermal/friction loss.
- Vieille combustion law with grain form function: `dz/dt = Ba * P^alpha * phi(z)` across tubular, 7-perf progressive, spherical, and flake geometries.
- Lagrange gas inertia correction: effective accelerating mass `m_eff = m_bullet + k_L * m_burnt`, where `k_L` defaults to `1/3` and is configurable in Settings.

## 3. Pressure, Velocity, and Safety Thresholds

The chart plots chamber pressure `P(x)` against the left axis, bullet velocity `V(x)` against the right axis, propellant burn fraction `Z(x)` as a dashed curve, and optional OBT harmonic nodes.

Safety indicators compare simulated peak pressure against the cartridge Maximum Average Pressure (MAP):

- Safe: below the configured caution threshold (default 95% of MAP).
- Near Max (Caution): at or above the caution threshold and at or below 100.0% of MAP.
- Overpressure (Danger): strictly above 100.0% of MAP. Reduce the charge immediately.

## 4. Primer Ignition and Shot-Start Pressure

The primer database (`Databases -> Primer Ignition Database`) contains 109 centerfire metallic primers across 15 manufacturers covering Small Pistol, Large Pistol, Small Rifle, Large Rifle, and `.50 BMG` pockets (shotgun 209 primers are excluded).

- Pre-impulse pressure ranges from 18 to 80 bar at reference chamber volume and scales inversely with usable chamber volume.
- Cup thickness warnings trigger when thin-cup rifle primers (<= 0.020") are paired with cartridges rated at or above 60,000 psi.
- Switching `Rifling Leade Engagement` to `Touching Lands` adds +150 bar of mechanical engraving resistance. Monolithic solid-copper bullets use the configurable monolithic engraving `P0` from Settings (default 380 bar).

## 5. Propellant Characteristics and Calibration

Each propellant stores relative quickness (`Ba`), heat of explosion (`Qex`), force constant (`f`), specific heat ratio (`gamma`), covolume (`eta`), solid and bulk density, VMD (`cc/gr`), and chemical base (single-base vs. double-base temperature sensitivity).

To calibrate a powder lot against real chronograph velocity, open `Calculators -> Chronograph Truing & Ba Calibration`, enter your measured muzzle velocity, and apply the solved `Ba` percentage offset.

## 6. Safe Working Range and Charge Solver

Open `Calculators -> Safe Working Range & Charge Solver` (or click `Charge Solver` in Deck 3) to compute:

- Starting charge applying the mandatory -10% reduction below maximum safe charge.
- Maximum safe working charge (100% MAP) and 105% proof reference.
- 100% non-compressed case fill weight.
- Reverse target solver by velocity, chamber pressure, or case fill ratio.
- Stepped workup ladder and propellant suitability diagnostics.

## 7. Optimal Barrel Time (OBT) Harmonics

Open `Calculators -> Optimal Barrel Time (OBT) Nodes` to compare simulated barrel transit time against Chris Long's published odd/even acoustic stress-wave nodes for your barrel length (for a 24" barrel: Node 1 at `0.8160 ms` through Node 7 at `1.4343 ms`).

## 8. Downrange Exterior Trajectory (G1 and G7)

Open `Calculators -> Downrange Exterior Trajectory (G1 / G7)` to integrate point-mass trajectories to 1,000 yards with RK4 against BRL standard G1 and G7 Mach-vs-Cd drag tables. The solver converges the bore zero angle iteratively and applies the ambient temperature and barometric pressure configured in Settings. Results can be exported to CSV.

## 9. Free Recoil and Gyroscopic Stability

- `Calculators -> Free Recoil Energy & Impulse` computes recoil energy, velocity, and impulse from bullet and propellant ejecta momentum. Muzzle brake attenuation acts specifically on propellant gas momentum so velocity, impulse, and kinetic energy remain physically consistent.
- Gyroscopic stability (`Sg`) uses Don Miller's ARL formula with velocity, ambient air density (from Settings), and monolithic copper specific-gravity correction.

## 10. CBTO, Bullet Jump, VMD Measure, and Range Cards

- `Calculators -> CBTO & Bullet Jump Geometry` estimates bullet base-to-ogive length for standard comparator inserts, jump to rifling lands, and cumulative throat erosion.
- `Calculators -> Powder Dispenser & VMD Measure` converts charge weight and propellant VMD into cavity volumes for volumetric throwers.
- `File -> Print Benchrest Range Card` and `File -> Print Ammo Can & Box Label (QR)` render monochrome print sheets with local QR codes using `@media print` layouts.

## 11. File Interchange and Settings

Supported formats for `File -> Open Load Recipe`, `File -> Import Data`, and window drag-and-drop (2 MB maximum):

- `.loadbench` / `.ldb`: complete JSON load recipes with full cartridge, projectile, propellant, primer, and telemetry data.
- `.wildcat` / `.wcs` / `.qdf`: cartridge geometry imported from [Wildcat Studio](https://2a.patchcraft.dev/#wildcat-studio) ([GitHub](https://github.com/cook0001/wildcat-studio)).
- `.vol`, `.pro`, `.bul`: quote-aware CSV imports for cartridges, propellants, and projectiles.

Open `Help & Settings -> Settings & Preferences` to configure unit systems (Imperial/Metric), pressure units (`psi`, `bar`, `MPa`), temperature scale (`°F`, `°C`), RK4 time step, Lagrange factor, barrel heat loss, MAP caution threshold, monolithic `P0`, ambient weather defaults, overpressure sound alert, and reloader profile metadata.

Documentation and signed releases are published at [2a.patchcraft.dev/#loadbench](https://2a.patchcraft.dev/#loadbench). Desktop updates can be checked voluntarily via `Help & Settings -> Check for Updates` against GitHub Releases at `https://github.com/cook0001/loadbench-source`. Updates are never forced.
