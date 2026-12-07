# SETUP — Environment Provisioning Cheat Sheet

Goal: go from a **clean Kubuntu / Ubuntu 26.04** to a fully provisioned build environment for
`<app-name>` (Tauri 2 + React 19), targeting **Linux** and **Windows**. macOS / Android / iOS are
out of scope for now.

Every step is copy-pasteable and ordered top-to-bottom. This covers **all** elements — including
ones a base install already ships with (gcc, make, git, curl) — so it works as a complete reference.

> The current *status* of each item (present / missing) lives in **ENVIRONMENT.md**. This file is the
> "how to install it" companion.

---

## 0. Base update

```bash
sudo apt update && sudo apt upgrade -y
```

## 1. Core build tools

`build-essential` provides gcc, g++ and make. `git`, `curl`, `wget`, `file` and `pkg-config` are
needed by installers, cargo and the build.

```bash
sudo apt install -y build-essential git curl wget file pkg-config
```

## 2. Linux build dependencies (WebKitGTK et al.)

Required to compile the Rust core and link the Linux webview.

```bash
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

Notes:
- `libwebkit2gtk-4.1-dev` pulls in **libsoup-3.0, GTK3, glib and JavaScriptCore** automatically.
- `libxdo-dev` ships **no pkg-config file**, so `pkg-config --exists xdo` returns "no". That is
  expected — Tauri links it directly via `-lxdo`. **Not a problem.**

**Linux bundle formats (`.deb` / `.rpm` / `.AppImage`) need no extra packages:**

- `.deb` uses `dpkg-deb`, which is part of the base system.
- `.rpm` is built in **pure Rust** by the Tauri bundler (the `rpm` crate) — `rpmbuild` is *not*
  invoked, so no RPM tooling is required.
- `.AppImage` works by the bundler **downloading `linuxdeploy`** on the first build (pinned
  commit, cached afterwards) and running it with `--appimage-extract-and-run` — **no FUSE**
  required. The only requirement is network access on the first AppImage build.
- The pacman/AUR bundle (`.tar.gz` + `PKGBUILD` + `.SRCINFO`) is likewise generated in pure Rust
  — no extra tools.

## 3. Rust toolchain (rustup)

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
# reload the shell, or:
source "$HOME/.cargo/env"
```

Targets and components:

```bash
rustup target add x86_64-unknown-linux-gnu x86_64-pc-windows-msvc x86_64-pc-windows-gnu
rustup component add rustfmt clippy rust-analyzer
```

(`x86_64-unknown-linux-gnu` is the default host target; adding it explicitly is harmless.)

## 4. Node.js (via nvm) + package managers

The reference machine uses **nvm**. Install nvm, then a current Node line:

```bash
# Grab the current install tag from https://github.com/nvm-sh/nvm (example uses a recent one):
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
# reload the shell, then:
nvm install --lts        # or a specific line, e.g. nvm install 26
nvm use --lts
```

Package managers:

```bash
# pnpm
npm install -g pnpm

# bun — npm 12 blocks postinstall scripts by default (allowScripts). The npm `bun` wrapper
# downloads the real binary in postinstall, so allow the script:
npm install -g --allow-scripts=bun bun
```

Alternatives for bun if the above is awkward:

```bash
# (a) plain install, then run the postinstall manually:
npm install -g bun
cd "$(npm root -g)/bun" && node install.js

# (b) official installer (does not rely on npm postinstall at all):
curl -fsSL https://bun.sh/install | bash
```

> **npm `allowScripts` gotcha:** npm 12 blocks install scripts unless explicitly allowed. Any
> package that relies on `postinstall` (bun is the common victim) installs fine but fails at runtime
> (`... postinstall script was not run`) until you allow or run the script.

## 5. Tauri CLI

```bash
cargo install tauri-cli
# verify:
cargo tauri --version
```

## 6. Windows cross-compilation from Linux

Needed to produce a Windows build on this Linux machine.

```bash
# Windows SDK runner (downloads the Windows SDK into a project-local folder;
# set XWIN_CACHE_DIR to share it across projects)
cargo install cargo-xwin

# NSIS for the -setup.exe installer
sudo apt install -y nsis
```

> **`llvm-rc` is required for the MSVC target.** Tauri embeds the app icon/version info into the
> Windows `.exe` via `tauri-winres` → the `embed-resource` crate, which for `*-pc-windows-msvc`
> looks for a resource compiler named **`llvm-rc`** on `$PATH` (override: `RC` env var). Ubuntu's
> `llvm-21` package ships it as `llvm-rc-21` only. If the build fails with
> `NotAttempted("llvm-rc")`, link it:
>
> ```bash
> sudo ln -s /usr/bin/llvm-rc-21 /usr/local/bin/llvm-rc   # or: ~/.local/bin/llvm-rc (no root)
> ```
>
> (`llvm-rc` preprocessing also needs `clang` in `$PATH` — already a requirement above.)

Build a Windows bundle:

```bash
cargo tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc
# output: src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/
```

> **Why the MSVC target (not MinGW/gnu)?** Tauri officially supports **only the MSVC Windows
> target**; the `x86_64-pc-windows-gnu` (MinGW) target is **not** officially supported. The MSVC
> target historically couldn't link on Linux because the Windows/MSVC C++ libraries weren't present —
> `cargo-xwin` fixes exactly that by downloading the Windows SDK, which is why the supported path is
> `--target x86_64-pc-windows-msvc` + `--runner cargo-xwin`. A MinGW toolchain can still be handy for
> non-Tauri Rust projects, but it is not the Tauri-supported route.

> A Windows **`.msi`** uses WiX and **can only be built on Windows**. From Linux, ship the NSIS
> `-setup.exe`, or build `.msi` on a Windows machine / in CI.

Cross-build notes (normal, not errors):

- Linker warnings `LNK4099 ... libcmt.amd64.pdb: No such file or directory` come from the MSVC CRT
  shipped with the cargo-xwin SDK — debug-info references only, **harmless**.
- The NSIS installer is **unsigned** from a Linux host (signing needs a Windows host or a custom
  `bundler > windows > sign_command`), so Windows SmartScreen will warn on first run.

## 7. Recommended tooling (optional)

```bash
# faster C/C++ compiler + task runner
sudo apt install -y clang just

# Rust dev/QA tools + build cache
cargo install sccache cargo-watch cargo-deny cargo-audit

# extra build systems (some crates use them)
sudo apt install -y cmake ninja
```

Optionally route Rust compilation through sccache for faster rebuilds:

```bash
export RUSTC_WRAPPER=sccache
```

## 8. Verify everything

```bash
rustc --version && cargo --version
node --version && npm --version && pnpm --version && bun --version
cargo tauri --version
cargo xwin --version
pkg-config --modversion webkit2gtk-4.1
ls /usr/include/xdo.h        # libxdo present (no .pc by design)
makensis -VERSION
```

If all of the above print versions, the environment is ready for **Linux + Windows** builds.

## 9. Screenshots on KDE Wayland

Capturing an app window on the reference machine (KDE Plasma on **Wayland**) is a small
challenge: GTK/Tauri apps run as **native Wayland clients**, so X11 tools can neither see nor
control them, and KWin exposes no D-Bus window-activation method. Tools and a working recipe:

### Install

```bash
sudo apt install -y xdotool ffmpeg
# spectacle ships with Kubuntu (package kde-spectacle); if missing:
sudo apt install -y kde-spectacle
```

- `spectacle` — KDE screenshot tool (preinstalled on Kubuntu).
- `xdotool` — finds/raises/activates windows and synthesizes keystrokes (X11/XWayland only).
- `ffmpeg` — crops a full-screen capture down to a window rectangle.

### Gotchas

- A normally launched app is a Wayland client → **invisible to `xdotool`/`wmctrl`**. Launch it
  with `GDK_BACKEND=x11` to get an XWayland client that X tools can manipulate:

  ```bash
  GDK_BACKEND=x11 ./src-tauri/target/release/demo &
  WID=$(xdotool search --name "Demo" | head -1)
  xdotool windowraise "$WID"; xdotool windowactivate "$WID"
  ```

- Synthetic **keyboard** events (`xdotool key …`) are delivered fine; the first injection may
  make KDE pop a "Remote Control — control input devices" permission dialog (click **OK**).
- Synthetic **mouse** events do not reliably move the real Wayland pointer, so
  `xdotool mousemove/click` is unreliable for reaching app UI.

### Recipe for a window-only shot

1. `spectacle` modes: `-f` full screen, `-a` KWin's active window, `-u` window under the real
   cursor; add `-b -n -o out.png` for a background, silent capture.
2. `spectacle -a` follows KWin's *active* window; raising/activating an XWayland window with
   xdotool does not always make it the KWin-active window. Prefer either:
   - the real cursor over the window + `spectacle -u`, or
   - a full-screen capture + ffmpeg crop, using `xdotool getwindowgeometry "$WID"`
     (add the `_NET_FRAME_EXTENTS` top ≈ 28 px for the title bar):

   ```bash
   DISPLAY=:0 spectacle -f -b -n -o full.png
   ffmpeg -i full.png -vf "crop=800:628:880:379" window.png
   ```
3. To capture an interactive state (e.g. after pressing a button), use a delayed capture
   (`spectacle -d <ms>`, or `sleep N && spectacle …`) and click during the delay — a human
   clicking is the only reliable way to both raise the window and press its buttons.

The repo's `screenshot.png` (root) was produced this way on 2026-12-07.

---

## Out of scope (future targets)

Not needed for the current Linux + Windows scope, listed for completeness:

- **macOS:** Xcode + code signing / notarization tooling.
- **Android:** Android Studio + Android SDK + `rustup target add aarch64-linux-android armv7-linux-androideabi`.
- **iOS:** Xcode on macOS.