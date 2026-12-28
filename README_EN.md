<div align="center">
  <img src="assets/logo.svg" width="64" height="64" alt="Doc &amp; Image Viewer Logo" />
  <h1>Doc &amp; Image Viewer (<code>doc-viewer</code>)</h1>
  <p><strong>Unified offline document &amp; image viewer plugin for Antigravity</strong></p>
  <p>v1.6.0 | MIT License | Windows / macOS / Linux | Node.js &gt;= 20 | Python &gt;= 3.10</p>
  <p><a href="README.md">简体中文</a> | <strong>English</strong></p>
</div>

---

Preview local images, PDFs, and Office documents offline through a **single unified entry** inside Antigravity. It defaults to files associated with the current conversation, lets you switch to the whole workspace in one click, and includes a built-in **`🌐 Auto / 简体中文 / English`** live language selector.

## Features

- **Startup & Rendering Performance**: Sidecar `--worker` skips importing `mcp` for fast cold starts; Language Server RPC normalizes `localhost` to `127.0.0.1` to avoid Windows IPv6 fallback delays; `app.html` lazy-loads `mermaid.min.js` into an offline sandbox iframe instead of inlining it; adds LRU caches for conversation scans and file hashes, a lock-free in-memory PDF cache (smart PNG/JPEG encoding + 2-page initial prefetch), and direct 1:1 open on cache hits.
- **1:1 High-Fidelity Office Layout & Legacy Conversion**: `.pptx` and `.docx` progressively upgrade to 1:1 cached PDF layouts via local **LibreOffice -> Windows Microsoft Office COM -> Windows WPS Office COM** (persistent isolated worker pool + background singleflight pre-conversion, zero window flash, zero lock files in source folders), with a subtle top progress bar and flicker-free toggle back to `Text & Notes` / `Reflow View` / `Plain Text`. 1:1 PPT supports speaker notes display, and DOCX Reflow View builds a clickable heading outline automatically. Legacy `.doc`/`.wps`/`.odt`/`.ppt`/`.dps`/`.xls`/`.et`/`.ods` use the same converter chain with bilingual fallback and **Open in OS**.
- **Full-Text PDF / 1:1 Office Search & Keyboard Navigation**: PDFs and 1:1 rendered PPT/Word/compiled LaTeX support **`Ctrl+F`** full-text search with `Enter` / `Shift+Enter` / Prev-Next navigation, hit counts, and a highlighted snippet bar; continuous scroll lazy-loads pages using exact per-page aspect ratios. Outside inputs, **`←` / `→`** flip pages/slides/images, and single-page mode supports **`PageUp` / `PageDown` / `Home` / `End`**.
- **Cursor-Anchored Free Zoom**: **`Ctrl+Scroll`** zooms around the cursor across formats; toolbar `−`/`+`/preset dropdown zooms around the viewport center; **`Ctrl+0`** resets (PDF / 1:1 Office `25%–500%`, images `15%–800%`, sandboxed HTML `25%–400%`, Mermaid `25%–500%`, spreadsheets/PPT fast view/rich text/source `50%–250%`).
- **JSON / JSONL Preview**: `.json` offers a collapsible color-coded tree (expand/collapse all, keyword highlight, JSON path copy) with Formatted/Raw source toggles; `.jsonl` streams page-by-page with expandable cards, cross-line search, bad-line isolation/badges, and Card/Table/Source toggles.
- **LaTeX Preview & Optional Offline Compile**: `.tex`/`.ltx` provides clickable section outline navigation, pure-DOM syntax highlighting, line numbers, and copy, plus optional `-no-shell-escape` compilation cached in `plugin_data/doc-viewer/cache/` when `xelatex`/`pdflatex`/`lualatex`/`tectonic` is installed locally.
- **Live Spreadsheet Search & Column Filters**: Excel / CSV / TSV support cross-column case-insensitive search (debounced + `Enter` + one-click clear), collapsible multi-column AND filter row (matches column index, column letter, or header name), pre-pagination streaming scan, match counts, cell keyword highlighting, pinned horizontal scrollbar with sticky headers/row numbers, draggable column/row sizes, and current-page TSV copy.
- **Offline Markdown, HTML & Mermaid Preview**: Uses MIT-licensed `marked.min.js` (inlined) and lazy-loaded `mermaid.min.js` locally with zero outbound requests. Markdown renders GFM and fenced Mermaid blocks through a strict DOM allowlist; HTML renders inside a strict CSP sandboxed `<iframe sandbox="allow-scripts">` (no `allow-same-origin`); `.mmd`/`.mermaid` render to zoomable SVG with automatic source fallback on syntax errors or missing library.
- **Bilingual UI with Auto-Detection**: A persistent language selector in the top-right toolbar supports **`Auto`** (follows host/system locale), **`简体中文`**, and **`English`**. Changes apply immediately, persist locally, and sync across open viewer panes.
- **Cross-Platform Python Bootstrap**: `launcher.mjs` and `python_runtime.mjs` auto-detect Python 3.10+ across Windows, macOS, and Linux. If any dependency is missing, an isolated venv is bootstrapped at `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` with `pip` output redirected to `stderr` so MCP `stdout` stays clean.
- **Four Official Entrypoints**:
  1. **Default File Viewer (`file` entrypoint)**: Registers 30 supported formats (images, SVG, PDF, Word, Excel/CSV/TSV, PPT, WPS/ODF/Legacy Office, Markdown, HTML, and Mermaid; `.json`/`.jsonl`/`.tex`/`.ltx` do not override default code editors) so clicking them in chat opens this viewer by default (inline `antigravity-file://` reads up to 10 MB; larger files attempt local path resolution).
  2. **Left-Sidebar Global View (`global` entrypoint)**: Open **`Plugins`** → **`Doc & Image Viewer`** from the sidebar to browse any conversation or toggle to **Workspace** mode across all 34 supported formats.
  3. **Conversation Side Pane (Sidecar `AUX_PANE`)**: Open **`Doc & Image Viewer`** from `Overview -> Plugins >` or Side Pane **`+`**. Pin the tab and toggle it anytime with **`◫`** (`Ctrl+Shift+B`).
  4. **Inline Chat Preview & Sync**: Calling `open_document` renders an inline preview card and syncs the selected file and page to open panels.
- **Resizable Split View & Titlebar Refresh Recovery**: Drag the divider between the file list and preview canvas (`150px`–`760px`), or **double-click** to reset to `268px`. Width is saved automatically. The optional titlebar shortcut automatically re-mounts after `Ctrl+R` window reloads.
- **Safe Offline Rendering**: `.svg` files render inside `<img src="data:image/svg+xml;base64,...">` (graphic view by default, optional **SVG Source** toggle and copy). Word/Markdown HTML is sanitized with a strict DOM allowlist. Zero telemetry requests.

## Supported Formats (34)

| Category | Extensions | Capabilities |
| --- | --- | --- |
| **Images** | `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif` | `.svg` graphic view + source toggle/copy; `.tiff` & >6 MB raster auto-rendered via `PyMuPDF`; Fit Window / `15%`–`800%` cursor-anchored `Ctrl+Scroll` zoom, checker/light/dark backdrop, resolution pill, page jump, Arrow-key Prev / Next |
| **PDF** | `.pdf` | `PyMuPDF` (lock-free cache + smart encoding + prefetch): Fit Width / `25%`–`500%` anchored zoom, **full-text search (`Ctrl+F`) with snippet bar**, exact-aspect continuous lazy-loading scroll, page-number jump, TOC jump, keyboard nav, plain-text extraction |
| **Word** | `.docx` | `LibreOffice` / MS Office / WPS 1:1 cached PDF layout (background pre-convert, continuous scroll, full-text search, free zoom, page jump) + instant toggle to `mammoth` Reflow (with auto outline) / Plain Text |
| **Spreadsheets** | `.xlsx`, `.csv`, `.tsv` | `openpyxl` + stdlib `csv`: multi-sheet tabs, 200-row pagination, **streaming cross-column search, multi-column AND filters, highlighting, pinned horizontal scrollbar & sticky headers, zoom, draggable column/row sizes, and TSV copy** (200,000-row scan cap) |
| **Presentations** | `.pptx` | `LibreOffice` / MS Office / WPS 1:1 cached PDF layout (preserves aspect ratio, backgrounds, shapes, fonts; **speaker notes toggle**, full-text search, continuous scroll, free zoom, page jump) + instant toggle to `python-pptx` Text & Notes |
| **WPS / ODF / Legacy Office** | `.doc`, `.wps`, `.odt`, `.ppt`, `.dps`, `.xls`, `.et`, `.ods` | On-demand isolated conversion via LibreOffice or Windows MS Office / WPS Office cached by SHA-256 + size (docs/slides -> PDF, sheets -> XLSX with search/filters); bilingual fallback + **Open in OS** |
| **Markdown** | `.md`, `.markdown` | Offline `marked` (GFM): headings, lists, task lists, quotes, code blocks, tables, rules, safe links, and fenced ```` ```mermaid ```` diagrams; strict DOM allowlist with external images blocked offline |
| **HTML** | `.html`, `.htm` | Sandboxed `<iframe sandbox="allow-scripts">` (no `allow-same-origin`) + strict offline CSP `srcdoc`, `25%`–`400%` `Ctrl+Scroll` zoom, preview/source/copy and light/dark backdrop |
| **Mermaid** | `.mmd`, `.mermaid` | Lazy-loaded offline sandbox `mermaid` SVG rendering with `25%`–`500%` zoom and checker/light/dark backdrop, source/copy toggle, and automatic source fallback on errors or missing bundle |
| **JSON / JSONL** | `.json`, `.jsonl` | `.json` collapsible color-coded tree (expand/collapse all, search highlight, path copy) + Formatted/Raw source; `.jsonl` streaming pagination, expandable cards, cross-line search, bad-line badges, Card/Table/Source toggles |
| **LaTeX** | `.tex`, `.ltx` | Clickable section outline, pure-DOM syntax highlighting, line numbers, copy, and optional `-no-shell-escape` PDF compilation cached in `plugin_data/doc-viewer/cache/` |

> 30 supported formats are registered in `FILE_VIEWER_EXTS` for default click-to-open preview in chat; `.json`, `.jsonl`, `.tex`, and `.ltx` are in `SUPPORTED_EXTS` only to keep code editors as default.

## Bundled Offline Frontend Dependencies (`vendor/`)

- `vendor/marked.min.js` (`marked@12.0.2`, MIT License): offline GFM Markdown parser (inlined into `app.html` at build time).
- `vendor/mermaid.min.js` (`mermaid@11.4.1`, MIT License): offline single-file Mermaid diagram renderer (lazy-loaded into an offline sandbox iframe).

## Requirements

- **Antigravity Desktop** (with MCP Apps & Sidecar support)
- **Node.js** `>= 20` on `PATH` (optional titlebar popover button requires `Node.js >= 22` built-in `WebSocket`)
- **Python** `>= 3.10` (auto-detected; override with `DOC_VIEWER_PYTHON`)

Python dependencies (`requirements.txt`): `mcp`, `pymupdf`, `mammoth`, `python-docx`, `openpyxl`, `python-pptx`.

## Installation

### Option 1: Git Clone (Recommended)

**Windows (PowerShell)**:

```powershell
git clone --progress https://github.com/LeoSU12138/agy-docview.git "$env:USERPROFILE\.gemini\config\plugins\doc-viewer"
```

**macOS / Linux**:

```bash
git clone --progress https://github.com/LeoSU12138/agy-docview.git ~/.gemini/config/plugins/doc-viewer
```

### Option 2: Release Archive

Download `doc-viewer-v1.6.0.zip` from [Releases](https://github.com/LeoSU12138/agy-docview/releases) and extract it into `~/.gemini/config/plugins/` (`%USERPROFILE%\.gemini\config\plugins\` on Windows) so that `.../plugins/doc-viewer/plugin.json` exists.

### First Run & Optional Manual Dependency Install

Restart Antigravity or refresh plugins. On first launch, if your Python environment lacks any required packages, the plugin automatically creates `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` and installs `requirements.txt`. You can also pre-install manually:

```bash
python -m pip install -r ~/.gemini/config/plugins/doc-viewer/requirements.txt
```

## Storage & Privacy Disclosure

- **Plugin Data**: Only writes `state.json` (language preference, sidebar width, recent workspace, per-chat selection), `python_runtime.json`, `sidecar_alive.json`, and an optional managed `.venv/` inside `~/.gemini/antigravity/plugin_data/doc-viewer/`.
- **Read-Only Chat Scanning**: To populate **This Chat** files, the server reads `~/.gemini/antigravity/brain/<conversationId>/` and tool-call / user-referenced paths in `transcript.jsonl`, skipping command stdout and never modifying source files.
- **Network Access**: Zero runtime outbound requests (only `pip` downloading packages from PyPI if an automatic first-run venv bootstrap is triggered).
- **Optional Titlebar Shortcut Disclosure**: `sidecars/viewer/titlebar.mjs` optionally mounts a top-right popover trigger when a local Antigravity `DevToolsActivePort` is already active. If unavailable, it quietly no-ops and all four official entrypoints continue to work normally.

## Uninstall

1. Disable or uninstall **`Doc & Image Viewer`** in Antigravity's Plugins view.
2. Optionally remove both directories:
   - `~/.gemini/config/plugins/doc-viewer`
   - `~/.gemini/antigravity/plugin_data/doc-viewer`

## License

[MIT License](LICENSE)
