# ENVIRONMENT

Tooling status for building `<app-name>` (Tauri 2 + React 19) for **Linux** and **Windows**.
macOS / Android / iOS are out of scope for now.

Reference machine: Kubuntu/Ubuntu 26.04.1 (KDE, Wayland) · audited 2026-12-06 ·
`[x]` = present · `[ ]` = missing · install steps live in **SETUP.md**.

## Required

### Rust toolchain
- [x] `rustup` — 1.29.3
- [x] `rustc` — 1.100.1
- [x] `cargo` — 1.100.1
- [x] component `rustfmt`
- [x] component `clippy`
- [x] component `rust-analyzer`
- [x] target `x86_64-unknown-linux-gnu`
- [x] target `x86_64-pc-windows-msvc`
- [x] target `x86_64-pc-windows-gnu`

### Node.js
- [x] `node` — v26.14.0 (active via nvm)
- [x] `npm` — 12.2.3

### Linux build libraries
- [x] `libwebkit2gtk-4.1-dev` — 2.52.6 (pulls in libsoup-3.0, GTK3, glib, JavaScriptCore — all present)
- [x] `libayatana-appindicator3-dev` — 0.5.94
- [x] `librsvg2-dev` — 2.61.3
- [x] `libssl-dev` — openssl 3.5.5
- [x] `libxdo-dev` — present (ships no `.pc` file; linked via `-lxdo`)
- [x] `build-essential` — gcc/g++ 15.2.0, make 4.4.1
- [x] `pkg-config` — 2.5.1
- [x] `dpkg-deb` — present (base system; used by the `.deb` bundler)
- [x] `curl` / `wget` / `file` — present

### Tauri CLI
- [x] `tauri-cli` (`cargo tauri`) — 2.13.0

### Windows cross-build (from Linux)
- [x] `cargo-xwin` — 0.24.2
- [x] `nsis` / `makensis` — 3.10
- [x] `llvm-rc` — 21.1.8 (from `llvm-21` as `llvm-rc-21`; symlinked into `~/.local/bin`)

## Recommended

- [x] `clang` / `clang++` — 21.1.8
- [x] `sccache` — 0.21.0
- [x] `just` — 1.45.0
- [x] `pnpm` — 12.26.0
- [x] `bun` — 1.4.5
- [x] `cargo-watch` — 8.5.3
- [x] `cargo-deny` — 0.22.3
- [x] `cargo-audit` — 0.23.0
- [x] `cmake` — 4.2.3
- [x] `ninja` — 1.13.2
- [x] `git` — 2.53.0
- [x] `yarn` — 1.22.22
- [ ] `corepack` — missing (optional)

---

**Status: everything required is present — ready to build for Linux and Windows.**