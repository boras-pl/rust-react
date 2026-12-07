# rust-react

Skeleton for a portable desktop application built with **Tauri 2**: a **Rust core process**
plus a **React 19** frontend (Vite SPA) rendered by the OS webview. The repo currently holds
the architecture docs and a `demo/` application that exercises the full stack end-to-end.

![Demo application screenshot](screenshot.png)

*The demo app: the frontend sends a name to the Rust core over Tauri IPC
(`invoke("greet", { name })`) and renders the response — the full frontend ↔ core round-trip.*

## Table of contents

- [Overview](#overview)
- [Repository layout](#repository-layout)
- [Documentation](#documentation)
- [Demo application](#demo-application)
- [Quick start](#quick-start)
- [License](#license)
- [Model attribution](#model-attribution)

## Overview

The application is split into two cooperating parts (see
[ARCHITECTURE.md](ARCHITECTURE.md) for the full technical picture):

- **Core process (Rust)** — app lifecycle, windows, business logic, persistence, every
  privileged/native operation. Exposes an RPC surface via `#[tauri::command]`.
- **Webview layer (TypeScript / React 19)** — the UI, bundled by Vite into static HTML/CSS/JS
  and rendered by the OS-provided webview engine (WebKitGTK on Linux, WebView2 on Windows).

Current build targets: **Linux** and **Windows**.

## Repository layout

```
.
├─ ARCHITECTURE.md   # components, Tauri 2 process model, IPC boundary, platform differences
├─ ENVIRONMENT.md    # tooling status checklist on the reference machine
├─ SETUP.md          # provisioning guide for a clean Kubuntu/Ubuntu 26.04
├─ screenshot.png    # demo app screenshot (shown above)
└─ demo/             # the demo application → see demo/README.md
```

## Documentation

| Doc | What it covers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | components, Tauri 2 process model, IPC boundary, webview/platform differences |
| [ENVIRONMENT.md](ENVIRONMENT.md) | present/missing tooling status for the build host |
| [SETUP.md](SETUP.md) | step-by-step provisioning from a clean Kubuntu/Ubuntu |
| [demo/README.md](demo/README.md) | the demo app: prerequisites, dev loop, Linux/Windows builds, troubleshooting |

## Demo application

The [`demo/`](demo/) app is the reference implementation of the architecture: a menu bar
(File / Help), a text input, and a button that round-trips the name to the Rust core and
renders the answer. Everything about it — prerequisites, the `npm run tauri dev` loop,
bundle builds for Linux (`.deb` / `.rpm` / `.AppImage` / pacman), cross-building the Windows
installer from Linux, and troubleshooting — lives in **[demo/README.md](demo/README.md)**.

## Quick start

```bash
cd demo
npm install
npm run tauri dev   # Vite dev server on :1420 + Rust core with hot reload
```

Prerequisites (Rust via rustup, Node.js, webview/build libraries): see [SETUP.md](SETUP.md)
and the [Prerequisites](demo/README.md#prerequisites) section of the demo README.

## License

MIT — see [LICENSE](LICENSE). Compatible with every dependency in the stack: the JS tree is
MIT / Apache-2.0 / ISC / BSD (permissive), the Rust tree (Tauri, serde, …) is dual
`MIT OR Apache-2.0`, and the special cases (Inter font under OFL-1.1, `caniuse-lite` data
under CC-BY-4.0, `lightningcss` build tool under MPL-2.0) govern their own artifacts only
and impose no license on this project.

## Model attribution

This repository was 100% created thanks to the Qwen4-35B-A3B model:

- Model file: jesdga/Qwen4-35B-A3B-Basalt
- Built from Qwen's official BF16 checkpoint: Qwen/Qwen4-35B-A3B
- Inference engine: Basalt

Every file in this repository — the Rust core, the React 19 + Vite frontend, the shadcn/ui
components and theming, the docs and this README — was authored by that model.