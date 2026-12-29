<div align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="Doc &amp; Image Viewer Logo" />
  <h1>Doc &amp; Image Viewer</h1>
  <p><strong>Fast, local, 100% offline preview for images, PDFs, Office files, and technical docs inside Antigravity.</strong></p>

  <p>
    <a href="https://github.com/LeoSU12138/agy-docview/releases/latest"><img src="https://img.shields.io/badge/version-v1.6.3-2563eb?style=flat-square" alt="Version v1.6.3" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-334155?style=flat-square" alt="Windows | macOS | Linux" />
    <img src="https://img.shields.io/badge/formats-34-0f766e?style=flat-square" alt="34 Formats" />
    <img src="https://img.shields.io/badge/offline-100%25-15803d?style=flat-square" alt="100% Offline" />
  </p>

  <p>
    <strong>English</strong> | <a href="README_CN.md">简体中文</a>
  </p>

  <p>
    <a href="#highlights">Highlights</a> ·
    <a href="#quick-install">Quick Install</a> ·
    <a href="#how-to-use">How to Use</a> ·
    <a href="#supported-formats">Supported Formats</a> ·
    <a href="#keyboard-shortcuts--controls">Shortcuts</a> ·
    <a href="#details">Details</a>
  </p>
</div>

<p align="center">
  <img src="assets/preview-pdf.png" alt="Doc &amp; Image Viewer — Full-Page PDF Preview" width="900" />
</p>
<p align="center">
  <sub><em>Full-page viewer: PDF preview with sidebar file list, zoom, scroll/single/text modes, TOC jump, and search.</em></sub>
</p>

<p align="center">
  <img src="assets/preview-popover.png" alt="Doc &amp; Image Viewer — Floating Popover Preview in Antigravity" width="900" />
</p>
<p align="center">
  <sub><em>Titlebar quick popover inside Antigravity alongside the left sidebar entrypoint.</em></sub>
</p>

> **Note on screenshots:** Document text, local file paths, and chat titles in the screenshots above are intentionally blurred/pixelated for privacy. This is manual redaction — actual rendering in **Doc & Image Viewer** is crisp and unblurred.

---

## Highlights

- **34 Formats in One Place** — Preview images (including real SVG graphics rather than XML source), PDFs, Word/Excel/PPT, WPS/ODF/legacy Office, Markdown, HTML, Mermaid, JSON/JSONL, and LaTeX without leaving Antigravity.
- **1:1 Office Layout Without the Wait** — `.docx` and `.pptx` open immediately in fast view and seamlessly upgrade to cached 1:1 PDF layouts via local LibreOffice, Microsoft Office, or WPS Office, with PPT speaker notes and automatic DOCX heading outlines.
- **Built for Reading & Inspection** — Full-text **`Ctrl+F`** search with a highlighted snippet bar across PDFs and 1:1 Office pages, cursor-anchored **`Ctrl + Scroll`** zoom across formats, and cross-column Excel/CSV search with multi-column AND filters.
- **Chat-Aware & Workspace-Ready** — Defaults to files referenced in the active conversation and lets you switch to the full Workspace in one click.
- **100% Offline & Privacy-First** — Bundled Markdown and Mermaid renderers, sandboxed HTML `iframe`, read-only transcript scanning, and zero `~$` lock files created in your source directories.
- **Bilingual & Auto-Bootstrapped** — Live **`Auto / English / 简体中文`** language switcher synced across panes, plus automatic isolated Python `.venv` setup on first run.

## Quick Install

**Requirements:** `Antigravity Desktop` · `Node.js >= 20` (`>= 22` for optional titlebar button) · `Python >= 3.10` (auto-detected; override with `DOC_VIEWER_PYTHON`)

### Option 1: Git Clone (Recommended)

**Windows (PowerShell)**

```powershell
git clone --progress https://github.com/LeoSU12138/agy-docview.git "$env:USERPROFILE\.gemini\config\plugins\doc-viewer"
```

**macOS / Linux**

```bash
git clone --progress https://github.com/LeoSU12138/agy-docview.git ~/.gemini/config/plugins/doc-viewer
```

### Option 2: Release Archive

Download `doc-viewer-v1.6.3.zip` from [Releases](https://github.com/LeoSU12138/agy-docview/releases/latest) and extract it into `~/.gemini/config/plugins/` (`%USERPROFILE%\.gemini\config\plugins\` on Windows) so that `.../plugins/doc-viewer/plugin.json` exists.

> Restart Antigravity or refresh your plugins list to load **Doc & Image Viewer**. On first run, missing Python dependencies are automatically installed into an isolated virtual environment at `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` (your global Python is untouched).

## How to Use

| Entrypoint | Where to Open | Scope & Behavior |
| --- | --- | --- |
| **Default File Viewer** (`file`) | Click a supported file in chat or the file bar | Registers **30** formats by default. Large files (>10 MB) are no longer blocked: the viewer resolves the local file automatically and renders a partial preview (first 15 pages/slides, 2,000 rows/lines, or opening slice) with a bottom card to open the full file in your system app. |
| **Left Sidebar** (`global`) | **`Plugins`** → **`Doc & Image Viewer`** | Full-page view across all **34** formats, with a dropdown to switch conversations or toggle to **Workspace**. |
| **Conversation Side Pane** (`AUX_PANE`) | `Overview` → `Plugins` → **`Doc & Image Viewer`** (or Side Pane **`+`**) | Runs alongside chat; right-click to **Pin Tab** and toggle anytime with **`◫`** (`Ctrl+Shift+B`). |
| **Inline Chat Sync** (`open_document`) | Invoked by the assistant in conversation | Renders an inline preview card and syncs the active file and page to open viewer panes. |

## Supported Formats

| Category | Extensions | Key Capabilities |
| --- | --- | --- |
| **Images** | `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif` | Real SVG graphic view with source toggle & copy; `.tiff` and >6 MB images auto-rendered via `PyMuPDF`; fit window, `15%–800%` anchored zoom, 90° rotate (`R`), drag-to-pan, checker/light/dark backdrop, resolution pill |
| **PDF** | `.pdf` | Continuous lazy-loading scroll with exact page aspect ratios, **`Ctrl+F`** full-text search & snippet bar, `25%–500%` zoom, page jump, TOC jump, plain-text extraction with one-click copy |
| **Word** | `.docx` | Cached 1:1 PDF layout (full-text search, continuous scroll, zoom) with one-click toggle to `mammoth` Reflow View (auto heading outline) and Plain Text |
| **Spreadsheets** | `.xlsx`, `.csv`, `.tsv` | Fast C-`ElementTree` XLSX reader with LRU row cache, multi-sheet tabs, 200-row pagination (200,000-row scan cap), cross-column search, multi-column AND filters, highlighting, sticky headers/row numbers, pinned scrollbar, resize handles, TSV copy |
| **Presentations** | `.pptx` | Cached 1:1 PDF layout preserving slide ratio, masters, shapes, and fonts; speaker notes toggle, full-text search, zoom, plus instant toggle to `python-pptx` Text & Notes |
| **WPS / ODF / Legacy Office** | `.doc`, `.wps`, `.odt`, `.ppt`, `.dps`, `.xls`, `.et`, `.ods` | On-demand isolated conversion (docs/slides → PDF, sheets → XLSX with search & filters); graceful bilingual fallback with **Open in OS** |
| **Markdown** | `.md`, `.markdown` | Offline GFM rendering (headings, lists, task lists, quotes, code, tables, fenced ```` ```mermaid ```` blocks), auto heading outline, working `#anchor` jumps, code-block copy, source/copy toggle, strict allowlist sanitization |
| **HTML** | `.html`, `.htm` | Sandboxed preview (`<iframe sandbox="allow-scripts">`, no `allow-same-origin`) with strict offline CSP, `25%–400%` zoom, light/dark backdrop, source/copy toggle |
| **Mermaid** | `.mmd`, `.mermaid` | Offline SVG rendering with `25%–500%` zoom, checker/light/dark backdrop, source/copy toggle, automatic source fallback on syntax errors |
| **JSON / JSONL** | `.json`, `.jsonl` | `.json`: collapsible color-coded tree, search highlight, path copy, Formatted/Raw toggle. `.jsonl`: streaming pagination, expandable cards, cross-line search, bad-line badges, Card/Table/Source views |
| **LaTeX** | `.tex`, `.ltx` | Clickable section outline, pure-DOM syntax highlighting, line numbers, copy, and optional local `-no-shell-escape` PDF compilation (`xelatex` / `pdflatex` / `lualatex` / `tectonic`) |

> **Note:** 30 formats register as default click-to-open viewers (`FILE_VIEWER_EXTS`). `.json`, `.jsonl`, `.tex`, and `.ltx` stay in `SUPPORTED_EXTS` only so your default code editors are not overridden.

## Keyboard Shortcuts & Controls

| Shortcut / Action | Behavior |
| --- | --- |
| **`Ctrl+F`** | Focus the active search box (PDF / 1:1 Office / spreadsheet / JSON) |
| **`Esc`** | Clear active search / filter input (press again to blur) |
| **`Enter` / `Shift+Enter`** | Jump to next / previous search match |
| **`Ctrl + Scroll`** | Cursor-anchored zoom (toolbar `−` / `+` / presets zoom around viewport center) |
| **`Ctrl+0`** | Reset zoom to default |
| **`R`** | Rotate image 90° clockwise (drag canvas with left button to pan when zoomed) |
| **`←` / `→`** | Flip pages, slides, or images (when focus is outside inputs) |
| **`PageUp` / `PageDown` / `Home` / `End`** | Navigate pages in single-page mode |
| **Drag / Double-click split divider** | Resize file list (`150px–760px`, persisted automatically); double-click resets to `268px` |
| **Top bar `▴` / `▾` tab** | Collapse or expand the top toolbar to maximize reading height in narrow panes (`Ctrl+F` auto-expands) |

## Details

<details>
<summary><strong>Performance &amp; Architecture</strong></summary>

- **Fast startup:** Sidecar `--worker` skips importing `mcp`; Language Server RPC normalizes `localhost` to `127.0.0.1` to avoid Windows IPv6 fallback delays.
- **Persistent Office conversion:** `.docx`/`.pptx` and legacy formats convert through `LibreOffice -> Microsoft Office COM (Windows) -> WPS Office COM (Windows)` using a persistent isolated worker pool with singleflight background pre-conversion, zero window flash, and content SHA-256 + size caching.
- **Lock-free PDF caching & encoding:** Caches PDF byte streams in memory (preventing Windows file locks), encodes pages via a fast stdlib `zlib` PNG encoder (switching to JPEG when >320 KB and <55% size), and prefetches the next page alongside exact `pageSizes` slots so layout does not jump during scroll. Large files (>10 MB) open via safe partial previews (first 15 pages/slides, 2,000 rows/lines, or opening slice; direct disk rasterization for large images) with matching search bounds.
- **Fast spreadsheets & LRU caches:** Reads `.xlsx` via a pure-stdlib `zipfile` + C-`ElementTree` parser (falling back to `openpyxl` when needed) with an LRU row cache for near-instant pagination and search across Excel/CSV/TSV. Rendered static/page documents, conversation lists, `state.json`, and scans all use bounded mtime/size-keyed caches, plus a non-blocking startup pre-warm thread.
- **Lean offline bundle:** `marked@12.0.2` (MIT) is inlined into `app.html`; `mermaid@11.4.1` (MIT) is lazy-loaded on demand into an offline sandbox `iframe`. Conversation and workspace scans use suffix pre-filtering and per-scan path/stat caching alongside LRU caches.
- **Python bootstrap:** `launcher.mjs` and `python_runtime.mjs` locate Python 3.10+ across platforms and redirect `pip` output to `stderr` so MCP `stdout` stays clean.

</details>

<details>
<summary><strong>Security, Privacy &amp; Local Storage</strong></summary>

- **Isolation & sanitization:** HTML previews run in `<iframe sandbox="allow-scripts">` without `allow-same-origin` under a strict offline CSP. Markdown and Word HTML pass through a strict DOM allowlist (external images blocked offline). SVGs render via `<img src="data:image/svg+xml;base64,...">`. Optional LaTeX compilation always enforces `-no-shell-escape` and writes outputs to `plugin_data/doc-viewer/cache/`.
- **Local plugin data:** Only writes `state.json` (language, sidebar width, recent workspace, per-chat selection), `python_runtime.json`, `sidecar_alive.json`, conversion/compile caches, and an optional managed `.venv/` inside `~/.gemini/antigravity/plugin_data/doc-viewer/`.
- **Read-only scanning:** To populate **This Chat**, the server reads `~/.gemini/antigravity/brain/<conversationId>/` and tool-call / user-referenced paths in `transcript.jsonl`, skipping command stdout and never modifying source files.
- **Network access:** Zero runtime outbound requests or telemetry. Only an automatic first-run `.venv` bootstrap invokes `pip` to install packages from `requirements.txt`: `mcp`, `pymupdf`, `mammoth`, `python-docx`, `openpyxl`, `python-pptx`.
- **Optional titlebar shortcut:** `sidecars/viewer/titlebar.mjs` attempts to mount a top-right shortcut icon (and auto-re-mounts after `Ctrl+R` reloads) only when a local Antigravity `DevToolsActivePort` is already active. Otherwise it quietly no-ops and all four official entrypoints continue to work.
- **Manual dependency install (optional):**
  ```bash
  python -m pip install -r ~/.gemini/config/plugins/doc-viewer/requirements.txt
  ```

</details>

<details>
<summary><strong>Uninstall</strong></summary>

1. Disable or uninstall **`Doc & Image Viewer`** in Antigravity's Plugins view.
2. Optionally delete both local directories:
   - `~/.gemini/config/plugins/doc-viewer`
   - `~/.gemini/antigravity/plugin_data/doc-viewer`

</details>

---

<p align="center">
  Released under the <a href="LICENSE">MIT License</a>.
</p>
