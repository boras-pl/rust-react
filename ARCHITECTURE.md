# ARCHITECTURE

> Project name is a placeholder (`<app-name>` / "the application") — rename as needed.
>
> This document describes the **technical architecture** of `<app-name>`: its components and how
> they interact. It deliberately does **not** describe what the application *does* (its domain
> behavior). Business logic is treated as an opaque responsibility of the Rust core.

## 1. Summary

`<app-name>` is a portable application built with **Tauri 2**:

- **Backend / application logic** — written in **Rust**, runs in the Tauri *core process*.
- **Frontend / UI** — written in **TypeScript** with **React 19** as a **Vite single-page app**
  (no server, no SSR), bundled by **Vite** into static HTML/CSS/JS and rendered by the
  operating system's webview.
- **Styling & UI kit** — **Tailwind CSS 4** + **shadcn/ui** components; charts via
  **Recharts** (through the shadcn/ui `Chart` component).

Current build targets are **Linux** and **Windows**. **macOS, Android and iOS** are possible later
(Tauri 2 supports all of them); the architecture is designed so they can be added without
restructuring.

## 2. High-Level Model — Tauri 2 Process Model

Tauri 2 splits the app into two cooperating parts:

```
┌──────────────────────────────────────────────────────────────┐
│                        <app-name>                            │
│                                                              │
│  ┌────────────────────────┐        IPC        ┌────────────┐ │
│  │   Core process (Rust)  │ ◄──────────────►  │  WebView    │ │
│  │  - app lifecycle       │   invoke/events   │  process    │ │
│  │  - business logic      │                   │  (OS engine)│ │
│  │  - state, persistence  │                   │  HTML/CSS/  │ │
│  │  - native ops/plugins  │                   │  JS (React) │ │
│  └────────────────────────┘                   └─────┬──────┘ │
│                                                      │ renders │
│                                              OS webview engine │
│   (WebView2 / WKWebView / WebKitGTK / Android WebView)         │
└──────────────────────────────────────────────────────────────┘
```

- The **core process** (Rust) owns the application lifecycle, window creation, business logic,
  persistence and every privileged/native operation. **It does not render the UI itself.**
- The **webview process** renders the UI. Tauri spins up webview processes that use the
  **OS-provided** webview engine to execute the bundled HTML/CSS/JS.

**Key consequence:** the webview engine is **not bundled** into the executable — it is dynamically
linked from the OS at runtime. This keeps binaries small, but it means rendering behavior follows
the host platform's engine (see [§6 Platform Differences](#6-platform-differences)).

## 3. Components

### 3.1 Rust Core (backend)

The backend lives in `src-tauri/` and is built around the `tauri` crate:

| Concern | Mechanism |
|---|---|
| App lifecycle, windows | `tauri::Builder`, config from `tauri.conf.json` |
| RPC surface for the frontend | `#[tauri::command]` functions |
| Shared state | `tauri::State` (managed, thread-safe) |
| Native integrations | Tauri **plugins** (clipboard, dialogs, global-shortcut, updater, …) |
| Business logic | Domain modules (opaque; not described here) |
| Persistence | Files / database, accessed from the core |
| Permissions | Capability allowlists in `src-tauri/capabilities/*.json` |

### 3.2 Webview Layer (OS-provided, not bundled)

The UI is rendered by whichever engine the host OS provides:

| Platform | Engine | Underlying tech |
|---|---|---|
| Windows | Microsoft Edge **WebView2** | Chromium |
| macOS | **WKWebView** | WebKit |
| Linux | **WebKitGTK** (`webkit2gtk`) | WebKit |
| Android | **System Android WebView** | Chromium |
| iOS | **WKWebView** | WebKit |

Because the engine comes from the OS, the same frontend bundle can behave slightly differently per
platform — this is the same "keep platform differences in mind" trade-off as traditional web dev,
and it is why the [Platform Differences](#6-platform-differences) section matters.

### 3.3 Frontend (React 19 + Vite + TypeScript)

The frontend is a **client-side React SPA** bundled by **Vite** — there is **no server and no
SSR**: the result is a static HTML/CSS/JS bundle that Tauri embeds and the OS webview renders
(the same shape as the Tauri docs' `react-ts` frontend template).

- **React 19** with function components and hooks (`useState`, `useEffect`, …) for the UI and
  its transient state.
- **Vite** (via `@vitejs/plugin-react`) bundles the app into static assets that Tauri embeds
  (`frontendDist: ../dist` in `tauri.conf.json`).
- **shadcn/ui** (CLI v4.x, `base-nova` style) provides UI components (button, input, menubar,
  dialog, table, chart, …). They are copied as **source** into `src/components/ui/` (not used
  as a runtime dependency), built on **Base UI** (`@base-ui/react`) accessible primitives — so
  they are customizable and keyboard/screen-reader friendly.
- **Tailwind CSS 4** for styling, wired via the official `@tailwindcss/vite` plugin; the global
  stylesheet (`src/index.css`) imports `tailwindcss`, `tw-animate-css` and `shadcn/tailwind.css`,
  plus the theme variables (OKLCH).
- **Recharts** renders charts through the shadcn/ui `Chart` component (composable; pulled in
  with `npx shadcn@latest add chart`).
- **`@tauri-apps/api`** is the only bridge to the core (`invoke` for commands, events for pushes).
- **Theming** via CSS variables (OKLCH colors) with a built-in dark mode (`.dark`), managed by a
  small `ThemeProvider` component.

### 3.4 IPC Boundary (the contract between frontend and core)

This is the most important interaction surface in the whole architecture:

- **Frontend → Core:** `invoke("command_name", payload)` resolves to a Rust `#[tauri::command]`.
  Returns a `Promise`; errors propagate as rejections.
- **Core → Frontend:** events via `emit` / `listen` — used for progress, pushes, and anything the
  core initiates.
- **Authorization:** every command/event/plugin is gated by **capabilities** (an allowlist per
  window). The frontend can only reach what is explicitly permitted.

### 3.5 Build & Packaging Pipeline

```
React/TS source ──Vite──► static assets ──embedded by Tauri──┐
                                                              ├──► tauri build ──► installer
Rust core (src-tauri) ──cargo──► native binary ───────────────┘
```

- `tauri build` compiles the Rust core, embeds the Vite output, and produces a platform bundle:
  - **Linux:** `.deb`, `.rpm`, `.AppImage`
  - **Windows:** `.msi` (WiX — **can only be built on Windows**) or NSIS `-setup.exe`
    (**cross-compilable from Linux**)
  - **macOS:** `.app` / `.dmg` (future)

## 4. Interactions / Data Flow

The typical round-trip for any user action:

1. **User input** — a React component (button, input, form) handles an event.
2. **Invoke** — the component calls a Tauri command through `@tauri-apps/api`
   (`invoke("do_something", payload)`).
3. **Core handles** — the matching `#[tauri::command]` validates input, runs business logic, and
   touches managed state / persistence / plugins.
4. **Return** — the result resolves the `Promise`; the frontend writes it into component state
   (`useState`), and React re-renders the affected parts of the UI.
5. **Pushes / async** — for long-running work or unsolicited updates, the **core emits events** and
   the frontend `listen`s for them (e.g. progress bars, background job results).
6. **Native features** — file pickers, clipboard, notifications, global shortcuts go through
   **plugins**, also gated by capabilities.

**Assets (images, icons):** served as bundled frontend assets, or loaded at runtime through Tauri's
asset/file APIs when they live outside the bundle (e.g. user files on disk).

**State ownership:** the core is the source of truth for durable/privileged state; the frontend
holds transient UI state. They stay in sync through commands (request/response) and events (push).

## 5. Project Layout (generic)

```
<app-name>/
├─ index.html               # Vite entry: HTML shell that mounts the React root
├─ src/                     # React 19 + TypeScript frontend (Vite SPA)
│  ├─ components/
│  │  ├─ ui/                # shadcn/ui components (copied source)
│  │  └─ theme-provider.tsx # dark-mode provider
│  ├─ lib/
│  │  └─ utils.ts           # helpers (incl. `cn`)
│  ├─ App.tsx               # main page component
│  ├─ main.tsx              # entry: createRoot + StrictMode
│  └─ index.css             # Tailwind 4 entry: imports + theme vars
├─ src-tauri/               # Rust core
│  ├─ src/
│  │  ├─ main.rs            # entry; tauri::Builder; command registration
│  │  └─ commands/          # #[tauri::command] handlers
│  ├─ capabilities/         # permission allowlists (default.json, …)
│  ├─ icons/                # app icons
│  ├─ tauri.conf.json       # app metadata, window, bundle config
│  └─ Cargo.toml
├─ vite.config.ts           # React + @tailwindcss/vite plugins, @ alias, Tauri dev server
├─ tsconfig.json            # project references (app + node); @ path alias
├─ package.json
├─ components.json          # shadcn/ui configuration
├─ ARCHITECTURE.md
└─ ENVIRONMENT.md
```

> A working demo scaffold (menu bar + input field + button wired to a Rust command) lives in
> **`demo/`** in this repository.

## 6. Platform Differences

### 6.1 Rendering engine matrix

| Platform | Engine | Tech | Preinstalled? | Bundled by Tauri? |
|---|---|---|---|---|
| Windows 11 | WebView2 | Chromium | Yes (Win 11) | No |
| Windows (older) | WebView2 | Chromium | Via Tauri installer | No |
| macOS | WKWebView | WebKit | Yes (since 10.10) | No |
| Linux | WebKitGTK | WebKit | Distro package | No |
| Android | System WebView | Chromium | Device-dependent | No |
| iOS | WKWebView | WebKit | Yes | No |

### 6.2 Linux — X11 and Wayland

Tauri renders through **WebKitGTK** on Linux regardless of the display server, but X11 and Wayland
differ in how the window is presented and how native features are reached:

- **Display model.** X11 is the legacy, network-transparent display server (the app is an X client).
  Wayland is the newer compositor-integrated protocol. GTK picks a backend via `GDK_BACKEND`
  (`x11` / `wayland`).
- **Window identity (Wayland).** Tauri sets the GTK **application id (`app_id`)** from the
  `identifier` in `tauri.conf.json` so the window is unique on Wayland; this can be disabled with
  the `enableGtkAppId` option.
- **Screen capture & global shortcuts.** Under Wayland these go through `xdg-desktop-portal` rather
  than direct X11 access, so availability depends on the portal/compositor. Global shortcuts are a
  plugin (`tauri-plugin-global-shortcut`) and are desktop-only.
- **HiDPI / scaling.** Handled by the toolkit + desktop environment; behavior differs between an
  X11 session and a Wayland session (per-surface scaling on Wayland).
- **Known graphics caveat (NVIDIA).** WebKitGTK's DMABUF renderer can produce blank/flickering
  windows on some NVIDIA setups. Workaround: set `WEBKIT_DISABLE_DMABUF_RENDERER=1` before the
  webview is created (only ship it if the target hardware is actually affected).
- **Installers:** `.deb`, `.rpm`, `.AppImage`.

### 6.3 Windows 11

- **Engine:** Microsoft Edge **WebView2** (Chromium). Preinstalled on Windows 11; on older Windows
  the Tauri-generated installer ensures WebView2 is present. WebView2 self-updates, so a relatively
  recent Chromium is guaranteed.
- **Installers:** `.msi` (built with **WiX Toolset v3** — **can only be created on Windows**) or
  NSIS `-setup.exe` (**can be cross-compiled from Linux**). MSI installers also require VBSCRIPT.
- **Cross-build from Linux:** use the `cargo-xwin` runner + the `x86_64-pc-windows-msvc` target
  (see ENVIRONMENT.md).

### 6.4 macOS *(future scope)*

- **Engine:** **WKWebView** (WebKit), preinstalled since macOS 10.10 and updated with OS updates.
  Unsupported macOS versions do **not** receive WebKit updates.
- **Distribution:** requires code signing and notarization; packaged as `.app` / `.dmg`.
- Out of scope for current builds, but the architecture supports it.

### 6.5 Android *(future scope)*

- **Engine:** the **System Android WebView** (Chromium). Tauri does **not** bundle a webview, so the
  runtime version depends on the device's selected WebView provider.
- **Native code:** Kotlin, exposed to the frontend via Tauri mobile plugins
  (`@Command` annotation).

### 6.6 iOS *(future scope)*

- **Engine:** **WKWebView** (WebKit), same as macOS.
- **Native code:** Swift, exposed via Tauri mobile plugins (a `Plugin` subclass).

## 7. Security Model (brief)

- **Least privilege:** every window's accessible commands/events/plugins are declared in a
  **capability** allowlist (`src-tauri/capabilities/`).
- **Input hygiene:** sanitize user input; never handle secrets in the frontend; defer as much
  business logic as possible to the core to keep the attack surface small.
- **No bundled webview:** reduces the executable's surface, but platform engine differences must
  still be tested (see §6).

## 8. Out of Scope / Future

- **Build & packaging currently target Linux and Windows only.**
- **macOS, Android, iOS** are "maybe someday". Tauri 2 already supports them and the component model
  above is platform-agnostic, so adding them later is a build/tooling task, not an architectural
  change. See ENVIRONMENT.md for the tooling implications.