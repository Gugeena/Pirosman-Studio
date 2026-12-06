# Pirosman Studio

**Pirosman Studio** is an independently developed, open-source video editor built with Rust and Tauri. It combines a professional editing workflow with Git-like version control and real-time (Live) collaboration.

Its workflows and features are informed by the study of professional non-linear editing (NLE) practice, including DaVinci Resolve's public documentation. Pirosman Studio contains no code from DaVinci Resolve or any other closed-source program, is not a copy of it, and does not claim feature parity with it. The project is not affiliated with Blackmagic Design.

> **Status:** early alpha (`0.1.1-alpha`). Expect bugs and changes to the project format.

## Project goals

When editing video, managing the history of changes, restoring earlier versions and combining the work of several people is often difficult and inefficient. Professional editors can also be expensive or closed source.

Pirosman Studio addresses this with two complementary mechanisms:

- **Git-like version control:** keeps the editing history and lets you create branches, compare changes, restore an earlier state and merge changes made independently.
- **Live Sync:** lets several people work on the same project at the same time and see each other's changes in real time.

The goal is to bring video editing, version control and team collaboration together in one environment.

## Installation and launch

Pirosman Studio runs on 64-bit Windows 10 (version 1809 or later) and Windows 11, and on 64-bit (x86_64) Linux (see [Linux](#3-linux-x86_64)).

### 1. Setup installer

The recommended download is `Pirosman-Studio_..._x64-setup.exe`.

1. Run the setup installer (available from the latest Release).
2. Follow the installation steps.
3. When installation finishes, start Pirosman Studio.

The installer installs into your user profile and does not need administrator rights. If needed, it also tries to install the Microsoft Edge WebView2 Runtime, which requires an internet connection to download. The installer also registers an uninstaller.

If a Windows security warning appears, use `More info → Run anyway` only if you are sure the installer came from a trusted source.

### 2. Portable version

If you use `Pirosman-Studio_..._x64-portable.zip`:

1. Extract the ZIP archive to a folder of your choice.
2. Keep the extracted folder together: `Pirosman Studio.exe`, `ffmpeg\` and `ofx\` must stay in the same folder.
3. Run `Pirosman Studio.exe`.

The portable version needs no installation. The `README.txt` inside the ZIP (source: [`packaging/PORTABLE_README.txt`](packaging/PORTABLE_README.txt)) covers troubleshooting: the SmartScreen warning, the WebView2 Runtime, a damaged FFmpeg, sharing projects and Live Sync.

### 3. Linux (x86_64)

Two Linux downloads are built from the same source:

- `Pirosman-Studio_..._amd64.AppImage`: a single file that carries its own WebKitGTK and GStreamer. It needs `libgles2` from your system (see below). Make it executable (`chmod +x`) and run it.
- `Pirosman-Studio_..._amd64.deb`: for Debian and Ubuntu. Install it with `sudo apt install ./Pirosman-Studio_..._amd64.deb`; it uses the system's WebKitGTK and GStreamer (installed as dependencies) and puts the app in the menu as Pirosman Studio.

**AppImage requirement:** the system's GLES library, `libgles2`. On Ubuntu, install it with:

```bash
sudo apt install libgles2
```

Without it the AppImage may close straight away or show an empty window. On other distributions, install the package that provides `libGLESv2.so.2`. This step is only for the AppImage: the .deb declares its dependencies, and apt installs `libgles2` along with them.

**System requirements** (read from the 0.1.1-alpha binaries; both packages are built on Ubuntu 22.04):

- **AppImage:** x86_64, glibc 2.35 or newer, and `libstdc++6` 12.1 or newer (it has to provide `GLIBCXX_3.4.30`; you don't need the compiler). It doesn't carry libstdc++ of its own.
- **.deb:** x86_64. Its own programs need glibc 2.34 or newer, and apt installs its other dependencies. On newer Ubuntu releases `libgtk-3-0` is satisfied by `libgtk-3-0t64`.

**What has been checked**

- **Ubuntu 22.04:** tested with the app running, under WSL2 with a virtual display and software rendering: import, video preview, export, save and reopen, AV1 and FLAC export, mixer faders, shortcuts and Media Pool deletion.
- **Ubuntu 24.04 and 26.04:** installation and library loading were verified under WSL2, but the application was not launched. The .deb installed cleanly and its programs link against the system libraries. The AppImage's bundled libraries load against the system's glibc and libstdc++.
- **Other distributions:** not verified. Ubuntu 20.04 and older are not supported by this release.

None of it has been tried on a real Linux desktop yet, Wayland included. The Linux CI workflow builds both packages on Ubuntu 22.04 and launch-tests them. The AppImage is large (about 300 MB) because it carries FFmpeg, WebKitGTK and GStreamer.

### 4. Media processing

Pirosman Studio uses FFmpeg and FFprobe to read media information, preview video and export.

**FFmpeg 9.0.2 and FFprobe are bundled with the app** on Windows and Linux. The version is pinned per platform and its checksum is verified at build time. You do not need to install FFmpeg, WinGet or anything else, or run terminal commands. FFmpeg is distributed under its own GPL v3 license (see [License](#license)).

How the app finds FFmpeg, in order:

1. `PIROSMAN_FFMPEG_DIR`, if set: a folder with `ffmpeg` and `ffprobe` (`.exe` on Windows). Advanced use only; if it is set but unusable, the app reports that instead of looking elsewhere.
2. The bundled copy, in the `ffmpeg` folder among the app's files. It is checked against its `manifest.json` (file sizes and version) before use.
3. Only if the bundled copy is missing or damaged: an FFmpeg installed on the system (`PATH`, then common folders). The app then shows why the bundled copy was rejected (Help > FFmpeg status).

## Projects and files

### The `.pirosman` project format

Pirosman Studio uses its own project format:

- **Versioned, structured JSON:** project files are human-readable.
- **Backward compatibility:** older projects can be opened.
- **Unknown fields are preserved:** fields from a newer format should not be lost when a project is opened in an older version.
- **Safe saving:** projects are saved atomically, and the previous version is kept in a `.bak` file.
- **Save status:** the title bar shows `Saved` or `● Unsaved` and the project file's path.
- **Rename projects:** click the project name to rename it without leaving the app.
- **Recent projects:** the app remembers the last 12 projects, and the `File` menu shows the last 8. Missing files are greyed out.
- **Reload from disk:** re-reads the saved project and its history.
- **Unsaved-changes protection:** before you create a new project or open another one, the app warns you about losing unsaved changes.
- **Drag and drop:** drop a `.pirosman` file on the window to open it, or drop media files to import them.

**Limitations:** autosave is not available yet. `.pirosman` files are not registered with Windows, so double-clicking one does not open the app.

### Media management

- **Media stays where it is:** files are not copied into the project automatically, and a SHA-256 hash identifies each file.
- **Offline detection:** moved, changed or missing files are detected as offline media.
- **Safe relinking:** relinking checks the content hash so the wrong file is not attached to the project by mistake.
- **Background processing:** proxy files, thumbnails and audio waveforms are generated automatically in the background.
- **Metadata panel:** codecs, streams, frame rate, SHA-256 hash and how many clips use each file.
- **Short media codes:** each file gets an identifier such as `M01`, `M02` and so on.

## Collaboration and sharing projects

### Git-like version control

Pirosman Studio has its own Git-like version control system. It is **not a direct Git integration** and does not require Git to be installed.

- **Revision history:** a history of changes with a branch graph, author, time and clip count.
- **Branches:** create, switch between and delete branches. Unsaved work can be stashed before switching.
- **Restore a revision:** restore an earlier version in a single Undo step.
- **Readable changes:** for example, `intro.mp4 trimmed 14 frames`.
- **Three-way merge:** merge changes and resolve conflicts with `Keep Ours` and `Keep Theirs`.
- **Visual change marks:** clips changed since the last revision get a yellow, pencil-style mark. The number of changes appears on the branch indicator and the page tab.
- **Quick commit:** `Ctrl+Shift+C` from any page. The Inspector shows a `Since last revision` list.
- **History integrity checks:** content-addressed history is used to detect tampering with history files.
- **`.pirosman-bundle` exchange format:** export branches and history, optionally with media. Imported work is stored in `incoming/<branch>`, and media is relinked automatically by hash.

### Live Sync

Live Sync lets several people work on the same project at the same time over a local network.

- **Revisions | Live:** the switch in the top-right corner toggles between the history and Live Sync modes. The normal Revisions mode does not use the network.
- **Host a session:** the host sees the session code and network addresses, and can copy an invitation or open a window for a second participant.
- **Join a session:** a participant enters the network address and the session code.
- **Cursors and playheads:** participants see each other's named cursors, playheads on the timeline and coloured outlines on selected clips in real time.
- **Participant status:** initials appear in the title bar, and the app shows notifications when participants join or leave.
- **Change sync:** edits are sent immediately, and each remote edit is recorded as a single step in the Undo history.

**Security limitations:** Live Sync is meant for a local network and uses an unencrypted `ws://` connection. When changes conflict, the last write wins.

### Sharing a project

To share a project's history and media files:

1. Open `Revisions → Exchange → Export bundle`.
2. Tick `Include media` if you also want to include the media files in the bundle.
3. Send the resulting `.pirosman-bundle` file to the other person.
4. The recipient imports the bundle in the app.

For Live Sync, both computers must be on the same local network. If needed, allow the app network access in Windows Firewall.

## Key features

### Editing

- Multitrack timeline;
- Add, move, split, trim and delete clips;
- Insert and Overwrite edits;
- Undo/Redo with descriptive action names;
- Transitions, text titles and markers;
- Timeline zoom, selection and snapping;
- Constant speed changes and reverse playback;
- OpenFX (OFX) plugin support; effects are computed at render time (see [Known limitations](#known-limitations)).

### Image and visual effects

- Scale, position and rotation controls;
- Crop;
- Gaussian Blur, Glow, Vignette and Film Grain;
- Chromatic Aberration;
- `.cube` LUTs;
- Single or dual monitor layouts and floating monitors.

### Color correction

- Lift, Gamma and Gain;
- Contrast and saturation;
- Waveform and RGB Parade scopes;
- Save a frame as PNG (`Grab Still`).

### Audio

- Audio track mixer with vertical faders on a dB scale (drag, or arrow keys and Page Up/Down; Shift for fine control; double-click for 0 dB);
- Level and pan;
- Three-band equalizer;
- Mute and Solo;
- Audio meters and automatic waveform generation.

### Export and rendering

- H.264, HEVC, AV1, MPEG-4, ProRes and DNxHR video formats (AV1 uses libaom, with a speed setting; it encodes much more slowly than H.264);
- WAV, M4A and FLAC (lossless, 24-bit) audio formats; FLAC audio can also go with video in MP4 or MKV;
- Cancellable export with progress display;
- Preview the FFmpeg command and filter graph before rendering;
- Technical verification of the exported file with FFprobe;
- Preview the render result inside the app.

### Project interoperability

- Import FCP 7 XML and OpenTimelineIO;
- Export OpenTimelineIO;
- Limited import of DaVinci Resolve `.drp` and `.drt` files that embed supported FCP7 XML or OTIO data;
- Share a project's history and media in a single bundle.

## Interface and workflow

- **Five pages:** Media, Edit, Color, Revisions and Deliver, reachable from the bottom navigation bar or with `Shift+1`–`Shift+5`.
- **Keyboard shortcuts:** remappable, with a DaVinci Resolve style layout. Press `?`, or open `Project Hub → Settings → Keyboard Shortcuts`.
- **Windows context menus:** right-click menus, including Cut, Copy and Paste in text fields.
- **Menu bar:** File, Edit, Timeline, Revisions and Help.
- **Named Undo/Redo:** for example `Undo Trim clip`, with up to 200 steps of history.
- **Flexible layout:** resizable panels that remember their sizes; swappable monitors, single or dual monitor layouts and floating monitors.
- **Inspector/Mixer toggle:** quickly show parameters or the audio mixer.
- **In-app dialogs and notifications** instead of standard browser pop-ups.
- **Pirosmani Midnight theme:** with the Pirosmani logo in the title bar, the About window and the app icon.
- **Accessibility:** respects the Windows reduced-motion setting and shows visible keyboard focus outlines.

## Diagnostics and interoperability tools

- **Help → Diagnostics & feature status:** FFmpeg paths, versions and encoders, the feature status registry, OpenFX plugin discovery, and the cache and history folders.
- **Help → FFmpeg status:** checks the state of FFmpeg and its available components.
- **Help → Resolve binary & interop inspector:** a read-only inspection of DaVinci Resolve binaries and interoperability information.

The Resolve inspector reads only the list of installed files, PE headers, version information and export names. It does not decompile or disassemble Resolve code, does not load or run it, and copies nothing.

## OpenFX effects

- **Effects library:** on the Edit page, next to the Media Pool. Built-in effects and every installed OpenFX plugin, with a separate tab for each vendor (for example Sapphire, BCC).
- **Usage:** drag an effect onto a clip on the timeline, or double-click it to add it to the selected clips. Parameters are edited in the Inspector.
- **Safety:** plugins run in a separate process (`pirosman-ofxhost`, `.exe` on Windows), so a faulty plugin cannot crash the editor.
- **Where plugins are found:** `C:\Program Files\Common Files\OFX\Plugins` on Windows, `/usr/OFX/Plugins` on Linux, and any folder in `OFX_PLUGIN_PATH`. Only the bundled samples have been tested on Linux.
- **Rendering:** export, Render preview and the paused monitor frame are computed exactly through the plugin.
- **Sample plugins:** the app ships with "Pirosman Samples" (Invert, Tint, Posterize, Echo).

## Technical foundation

- **Rust:** project data, editing logic, revisions, diffing and merging.
- **Tauri 2:** the desktop application shell.
- **React, TypeScript and Zustand:** the user interface and state management.
- **FFmpeg and FFprobe:** media processing, rendering, export and file validation.

## Testing and reliability

- **More than 100 automated tests**, including real FFmpeg renders whose output is checked frame by frame.
- **Start-up checks:** the app shows a clear message if WebView2 is missing or FFmpeg is damaged.
- **Render control:** progress display, cancellation and technical verification of the exported file.

Test counts and supported features apply to the specific build.

## Known limitations

- Live video preview approximates some effects; the final result is produced at render time.
- OpenFX parameters are constant per clip (no keyframes); overlay/interact, transition and generator plugins and GPU rendering are not supported. Commercial plugins (Sapphire, BCC) require their own licenses.
- Node-based compositing, keyframes, speed ramps and some professional color and audio features are not available yet.
- Autosave is not available.
- `.pirosman` files are not associated with Windows.
- Live Sync is meant for a local network, uses an unencrypted connection, and resolves conflicts by letting the last change win.
- Media paths in a project are absolute; when moving to another computer, use a project bundle and media relinking.
- `.drp`/`.drt` import is limited to files that embed supported FCP7 XML or OTIO data.
- macOS is not supported.
- Linux: x86_64 only (no ARM64 build yet). 0.1.1-alpha has only been run on Ubuntu 22.04 under WSL2; see the Linux requirements above for what has and hasn't been checked. Title fonts are named after Windows fonts; on Linux, fontconfig picks each one or its usual stand-in (e.g. Liberation Sans for Arial), so titles can look slightly different from Windows. WebKitGTK cannot play media from the app's own URL scheme, so on Linux audio and video reach the editor through a small server on 127.0.0.1 that serves only the project's files and requires a random key generated at each launch.

## Building from source (for developers)

This section is for developers only; users of the installer or the portable version do not need these tools.

| Folder | Contents |
|---|---|
| `src/` | User interface (React, TypeScript) |
| `src-tauri/` | Desktop app shell: Tauri commands, configuration, icons, installer hooks |
| `crates/pirosman-core/` | Project model, editing, rendering, revisions; `src/parity.json` is the feature status registry built into the app |
| `crates/pirosman-ofxhost/` | Out-of-process host for OpenFX plugins |
| `crates/pirosman-ofx-samples/` | Sample OpenFX plugins |
| `scripts/` | Build and packaging scripts: PowerShell (`.ps1`) for Windows, bash (`.sh`) for Linux; `npm run fetch-ffmpeg` and `npm run build:ofx` run the right one |
| `packaging/` | Text files included in releases: the portable README and the FFmpeg notices |
| `.github/workflows/` | CI: the Linux build, tests and packages |

Requirements on Windows: Windows 10/11 x64, Rust (stable, MSVC toolchain), Node.js and npm, plus Visual Studio or Visual Studio Build Tools with the "Desktop development with C++" workload and a Windows 10/11 SDK (required by Rust's MSVC linker).

Requirements on Linux (x86_64; the commands are for Debian/Ubuntu, as in `.github/workflows/linux.yml`): Rust (stable), Node.js and npm, and the Tauri and media packages:

```bash
sudo apt install build-essential curl file patchelf xz-utils libssl-dev libxdo-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev \
  gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-libav \
  libgstreamer1.0-dev libgstreamer-plugins-base1.0-dev fontconfig
```

The first build needs an internet connection to download the pinned FFmpeg. `tauri dev` and `tauri build` run `npm run fetch-ffmpeg` and `npm run build:ofx` automatically on both platforms.

```bash
npm ci
npm run tauri dev
```

Checks and tests. In a fresh checkout, run `npm run fetch-ffmpeg` and `npm run build:ofx` once before running `cargo`: they prepare the `src-tauri\ffmpeg\` and `src-tauri\ofx\` folders, without which the app's Rust code does not build.

```bash
npm ci
npm run typecheck
npm test
npm run fetch-ffmpeg
npm run build:ofx
cargo test --workspace
```

`npm test` needs Node.js 22.6 or newer.

The FFmpeg integration tests are skipped when no FFmpeg is found. To force them to run against the bundled FFmpeg, set `PIROSMAN_TEST_BUNDLED_DIR` (the FFmpeg folder) and `PIROSMAN_TEST_REQUIRE_BUNDLED`; a missing or rejected FFmpeg then fails the tests instead of skipping them. The OpenFX render test additionally needs debug builds of `pirosman-ofxhost` and `pirosman-ofx-samples`. In PowerShell:

```powershell
cargo build -p pirosman-ofxhost -p pirosman-ofx-samples
$env:PIROSMAN_TEST_BUNDLED_DIR = "$PWD\src-tauri\ffmpeg"
$env:PIROSMAN_TEST_REQUIRE_BUNDLED = "1"
cargo test --workspace
```

On Linux the same variables work: `PIROSMAN_TEST_BUNDLED_DIR="$PWD/src-tauri/ffmpeg" PIROSMAN_TEST_REQUIRE_BUNDLED=1 cargo test -p pirosman-core`.

Building the Windows installer and the portable ZIP (into `dist-release\`):

```bash
powershell -ExecutionPolicy Bypass -File scripts/package-windows.ps1
```

Building the Linux AppImage and .deb (into `dist-release/`), on x86_64 Linux. The script unpacks both packages and checks their contents (bundled FFmpeg and OpenFX host present and executable, licenses, no Windows files, no local paths):

```bash
bash scripts/package-linux.sh
bash scripts/smoke-linux.sh dist-release/Pirosman-Studio_*_amd64.AppImage   # optional: launch check (needs xvfb-run, strace)
```

## License

Pirosman Studio is available under your choice of the MIT or Apache-2.0 license: see [`LICENSE-MIT`](LICENSE-MIT) and [`LICENSE-APACHE`](LICENSE-APACHE).

The FFmpeg bundled in the Windows installer, the portable version and the Linux packages is distributed under its own GPL v3 license: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Keyboard shortcuts

**Press `?` in Pirosman Studio to see and change the keyboard shortcuts** (also in `Project Hub → Settings`). The tables below are the default layout.

- Click a shortcut to replace it, or use `+` to add a second one. If the key is taken, you are asked before it moves. Changes are saved on this computer.
- Shortcuts do not fire while a dialog is open or while you type; the file commands (`Ctrl+N`, `Ctrl+O`, `Ctrl+S`, `Ctrl+Shift+S`, `Ctrl+I`) still work from a text field. `Esc` and `Ctrl+Enter` cannot be changed.

There is also a **DaVinci Resolve style** layout. It differs from the default like this:

| Action | Resolve style |
|---|---|
| Media / Edit / Color / Deliver page | `Shift+2` / `Shift+4` / `Shift+6` / `Shift+8` |
| Cut at the playhead | `Ctrl+B` or `Ctrl+\` |
| Redo | `Ctrl+Shift+Z` only |
| Selection tool | `A` only |
| Zoom in / out | `Ctrl+=` / `Ctrl+-` |
| Deselect all | `Ctrl+Shift+A` |
| Slip tool, Slide tool, Revisions page | no key (Resolve uses `Y`, `U` and `Shift+4` for other things) |

Pirosman does not have every Resolve command; the app lists the missing ones. The mappings come from Blackmagic's [DaVinci Resolve 11 shortcut guide](https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-15-Keyboard-Shortcuts.pdf) and a third-party [21.1 sheet](https://davinciresolveclub.com/content/files/2026/09/davinci-resolve-21-1-keyboard-shortcuts-cheat-sheet.pdf). The page keys come from third-party guides only.

### Project and files

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New project |
| `Ctrl+O` | Open project |
| `Ctrl+S` | Save |
| `Ctrl+Shift+S` | Save as |
| `Ctrl+I` | Import media |
| `Ctrl+Shift+C` | Commit a revision (the project must be saved first) |
| `Ctrl+Enter` | Commit a revision while typing its description |

### Pages

| Shortcut | Action |
|---|---|
| `Shift+1` | Media |
| `Shift+2` | Edit |
| `Shift+3` | Color |
| `Shift+4` | Revisions |
| `Shift+5` | Deliver |

### Playback and navigation

| Shortcut | Action |
|---|---|
| `Space` | Play / pause |
| `K` | Stop |
| `L` | Play |
| `←` / `→` | Previous / next frame |
| `Shift+←` / `Shift+→` | Jump back / forward 1 second |
| `Home` / `End` | Go to the start / end of the timeline |

### Marking and placing clips

| Shortcut | Action |
|---|---|
| `I` / `O` | Mark In / Out in the active viewer (on the source clip or the timeline render range) |
| `Alt+X` | Clear the timeline In/Out marks |
| `M` | Add a marker at the playhead |
| `F9` | Insert the marked source range at the playhead; later clips move right |
| `F10` | Overwrite with the marked source range at the playhead |

### Editing

| Shortcut | Action |
|---|---|
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` or `Ctrl+Y` | Redo |
| `Ctrl+B` | Cut all tracks at the playhead |
| `Ctrl+C` | Copy selected clips |
| `Ctrl+V` | Paste clips at the playhead |
| `Ctrl+D` | Duplicate selected clips |
| `Ctrl+A` | Select all clips |
| `Delete` / `Backspace` | Delete selected clips. With the Media Pool focused: remove the selected media from the project (never the file; refused while clips use it) |
| `Shift+Delete` / `Shift+Backspace` | Ripple Delete: delete the clip and close the gap |
| `Esc` | Clear the selection / close a dialog or menu |

### Timeline tools

| Shortcut | Action |
|---|---|
| `V` or `A` | Selection tool |
| `B` | Blade tool; press again to return to the selection tool |
| `Y` | Slip tool |
| `U` | Slide tool |
| `R` | Roll tool |
| `N` | Toggle snapping |

### Timeline view

| Shortcut | Action |
|---|---|
| `=` / `+` | Zoom in |
| `-` | Zoom out |
| `Ctrl+mouse wheel` | Zoom around the cursor position |
| `Shift+Z` | Fit the whole timeline to the window |

### Mouse actions

| Action | Result |
|---|---|
| `Ctrl+click` or `Shift+click` on a clip | Add the clip to / remove it from the selection |
| Double-click a clip | Move the playhead to the start of the clip |
| Double-click a slider (mixer, color) | Reset to the default value |
| Right-click | Open the relevant context menu |

### Help

| Shortcut | Action |
|---|---|
| `?` | Show the list of keyboard shortcuts |
