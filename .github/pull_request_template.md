## Description
<!-- Summarize the change and root cause. -->

## Type of Change
- [ ] Bug fix
- [ ] Feature or solver improvement
- [ ] Performance or refactoring
- [ ] UI or styling
- [ ] Build, CI, or dependencies

## Verification Checklist
- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm test` passes with all unit tests green
- [ ] `npm run build` succeeds cleanly
- [ ] `cargo fmt --manifest-path src-tauri/Cargo.toml --check` passes
- [ ] `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` passes
- [ ] `cargo test --manifest-path src-tauri/Cargo.toml` passes
- [ ] `CHANGELOG.md` updated under `[Unreleased]`
