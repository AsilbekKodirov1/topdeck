# TopDeck — Windows 11 Personal Desktop Hub

A lightweight, native-feeling **Windows 11 top-edge floating desktop hub** inspired by Notcha and Dynamic Island, built with **Tauri 2, Rust, React, TypeScript, Vite, Tailwind CSS, and Framer Motion**.

No Electron. No mandatory accounts, subscriptions, or cloud sync. All user data persists locally in **SQLite (WAL mode)**.

---

## Architecture

```
topdeck-win11/
├── src-tauri/
│   ├── Cargo.toml                  # Tauri 2 + windows + sysinfo + rusqlite + arboard + autostart
│   ├── tauri.conf.json             # Frameless transparent always-on-top window + NSIS/MSI bundles
│   ├── capabilities/default.json   # Minimal Tauri 2 security capabilities
│   └── src/
│       ├── lib.rs                  # Command router, system tray, top-edge monitor centering
│       ├── db.rs                   # SQLite WAL database (notes, todos, shelf, clipboard, settings)
│       ├── system_monitor.rs       # Real CPU, RAM, Network RX/TX (sysinfo) & Win32 Battery
│       ├── media_win.rs            # Windows SMTC media controls & master endpoint volume
│       ├── quick_settings.rs       # Fullscreen guard (SHQueryUserNotificationState) & Settings URIs
│       ├── clipboard_service.rs    # Opt-in clipboard history watcher (strictly gated by consent)
│       └── file_shelf.rs           # Native file metadata inspection & shell open
└── src/
    ├── components/DynamicIsland.tsx # Top-edge pill ↔ expanded workspace spring morph
    ├── components/TabBar.tsx        # Animated pill navigation
    ├── hooks/useSettings.ts         # Persistent SQLite preferences & autostart toggle
    ├── hooks/useSystemStats.ts      # Lazy telemetry polling (pauses when panel collapses)
    ├── lib/tauriBridge.ts           # Typed Tauri IPC bridge
    ├── lib/weatherService.ts        # Open-Meteo weather with 30-min cache & offline fallback
    └── modules/                     # All 8 modules lazy-loaded via React.lazy()
        ├── DashboardModule.tsx
        ├── MusicModule.tsx
        ├── NotesModule.tsx
        ├── TodosModule.tsx
        ├── FileShelfModule.tsx
        ├── SystemMonitorModule.tsx
        ├── ToolsModule.tsx
        └── SettingsModule.tsx
```

---

## Hardware Optimization (Intel Core i5-1235U / 8 GB RAM / Intel Iris Xe)

- **No Electron / Chromium bundle**: Uses Windows 11's built-in WebView2 runtime.
- **Lazy module loading**: Every workspace tab is code-split via `React.lazy()`.
- **Idle-zero polling**: System monitor (`sysinfo`) and SMTC media queries run only while the corresponding tab is open and expanded.
- **GPU-composited animations**: Uses spring `transform`/`opacity` transitions without heavy animated blur loops.
- **Compact Rust release binary**: `opt-level = "s"`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`.
- **SQLite WAL tuning**: `PRAGMA cache_size = -2000`, `PRAGMA synchronous = NORMAL`.

---

## Building the Windows 11 Installer (`.exe` / `.msi`)

### Option A: Local build on Windows 11
1. Install [Node.js 20+](https://nodejs.org/), [Rust (MSVC)](https://rustup.rs/), and Visual Studio Build Tools 2022 (*Desktop development with C++*).
2. Run:
   ```powershell
   .\build-windows.ps1
   ```
3. Installers are generated in:
   - `src-tauri/target/release/bundle/nsis/TopDeck_1.0.0_x64-setup.exe`
   - `src-tauri/target/release/bundle/msi/TopDeck_1.0.0_x64_en-US.msi`

### Option B: Automatic cloud build via GitHub Actions
Push this repository to GitHub and trigger **Actions → Build Windows 11 Installer (NSIS & MSI)**. Download the compiled `.exe` and `.msi` from the workflow artifacts.

---

## Default Interactions

- **Hover top edge** → Smoothly expands the floating hub
- **Move mouse away / Click outside / `Esc`** → Collapses back to the compact pill
- **Pin icon** → Keeps the panel open while multitasking
- **`Alt+Space`** (customizable in Settings) → Toggle from any app
- **System Tray** → Toggle, Settings, Quit
- **Fullscreen Guard** → Automatically suppresses hover opening during fullscreen games/videos
- **Clipboard Privacy** → Disabled by default until you explicitly enable it in Settings
