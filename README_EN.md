<div align="center">
  <img src="assets/logo.svg" width="64" height="64" alt="Doc &amp; Image Viewer Logo" />
  <h1>Doc &amp; Image Viewer (<code>doc-viewer</code>)</h1>
  <p><strong>Unified offline document &amp; image viewer plugin for Antigravity</strong></p>
  <p>v1.5.0 | MIT License | Windows / macOS / Linux | Node.js &gt;= 20 | Python &gt;= 3.10</p>
  <p><a href="README.md">简体中文</a> | <strong>English</strong></p>
</div>

---

Preview local images, PDFs, and Office documents offline through a **single unified entry** inside Antigravity. It defaults to files associated with the current conversation, lets you switch to the whole workspace in one click, and includes a built-in **`🌐 Auto / 简体中文 / English`** live language selector.

## Features

- **Bilingual UI with Auto-Detection**: A persistent language selector in the top-right toolbar supports **`Auto`** (follows host/system locale), **`简体中文`**, and **`English`**. Changes apply immediately, persist locally, and sync across open viewer panes.
- **Live Spreadsheet Search & Column Filters (New in v1.5.0)**: Excel / CSV / TSV support cross-column case-insensitive search (debounced + `Enter` + one-click clear), collapsible multi-column AND filter row (matches column index, column letter, or header name), pre-pagination streaming scan, match counts, cell keyword highlighting, and current-page TSV copy.
- **Offline Markdown, HTML & Mermaid Preview (New in v1.5.0)**: Bundles MIT-licensed `marked.min.js` and `mermaid.min.js` locally with zero outbound requests. Markdown renders GFM and fenced Mermaid blocks through a strict DOM allowlist; HTML renders inside a strict CSP sandboxed `<iframe sandbox="allow-scripts">` (no `allow-same-origin`); `.mmd`/`.mermaid` render to zoomable SVG with automatic source fallback on syntax errors or missing library.
- **Cross-Platform Python Bootstrap**: `launcher.mjs` and `python_runtime.mjs` auto-detect Python 3.10+ across Windows, macOS, and Linux. If any dependency is missing, an isolated venv is bootstrapped at `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` with `pip` output redirected to `stderr` so MCP `stdout` stays clean.
- **Four Official Entrypoints**:
  1. **Default File Viewer (`file` entrypoint)**: `FILE_VIEWER_EXTS` is decoupled from `SUPPORTED_EXTS` so Antigravity's built-in Markdown/HTML source editors are never hijacked—clicking the original 16 image/PDF/Office formats opens them in this viewer tab (inline `antigravity-file://` reads up to 10 MB; larger files attempt local path resolution).
  2. **Left-Sidebar Global View (`global` entrypoint)**: Open **`Plugins`** → **`Doc & Image Viewer`** from the sidebar to browse any conversation or toggle to **Workspace** mode across all 22 supported formats.
  3. **Conversation Side Pane (Sidecar `AUX_PANE`)**: Open **`Doc & Image Viewer`** from `Overview -> Plugins >` or Side Pane **`+`**. Pin the tab and toggle it anytime with **`◫`** (`Ctrl+Shift+B`).
  4. **Inline Chat Preview & Sync**: Calling `open_document` renders an inline preview card and syncs the selected file and page to open panels.
- **Resizable Split View**: Drag the divider between the file list and preview canvas (`150px`–`760px`), or **double-click** to reset to `268px`. Width is saved automatically.
- **Safe Offline Rendering**: `.svg` files render inside `<img src="data:image/svg+xml;base64,...">` (graphic view by default, optional **SVG Source** toggle and copy). Word/Markdown HTML is sanitized with a strict DOM allowlist. Zero telemetry requests.

## Supported Formats (22)

| Category | Extensions | Capabilities |
| --- | --- | --- |
| **Images** | `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif` | `.svg` graphic view + source toggle/copy; `.tiff` & >6 MB raster auto-rendered via `PyMuPDF`; Fit Window / `50%`–`300%` zoom, checker/light/dark backdrop, resolution pill, Prev / Next |
| **PDF** | `.pdf` | `PyMuPDF`: `75%`–`200%` / Fit Width, page jump, single & continuous batch scroll, TOC jump, plain-text extraction |
| **Word** | `.docx` | `mammoth` + `python-docx`: sanitized rich HTML, tables, embedded images, and plain-text view |
| **Spreadsheets** | `.xlsx`, `.csv`, `.tsv` | `openpyxl` + stdlib `csv`: multi-sheet tabs, 200-row pagination, **streaming cross-column search, multi-column AND filters, highlighting, and TSV copy** (200,000-row scan cap) |
| **Presentations** | `.pptx` | `python-pptx`: single-slide or all-slides view with titles, body text, tables, speaker notes, and embedded images |
| **Markdown** | `.md`, `.markdown` | Offline `marked` (GFM): headings, lists, task lists, quotes, code blocks, tables, rules, safe links, and fenced ```` ```mermaid ```` diagrams; strict DOM allowlist with external images blocked offline |
| **HTML** | `.html`, `.htm` | Sandboxed `<iframe sandbox="allow-scripts">` (no `allow-same-origin`) + strict offline CSP `srcdoc`, preview/source/copy and light/dark backdrop |
| **Mermaid** | `.mmd`, `.mermaid` | Offline `mermaid` SVG rendering with zoom and checker/light/dark backdrop, source/copy toggle, and automatic source fallback on errors or missing bundle |

> Default click-to-open registration (`FILE_VIEWER_EXTS`) covers only the 16 image/PDF/Office formats. `.md`/`.markdown`/`.html`/`.htm`/`.mmd`/`.mermaid` open inside the viewer list or via `open_document` without replacing Antigravity's built-in editors.

## Bundled Offline Frontend Dependencies (`vendor/`)

- `vendor/marked.min.js` (`marked@12.0.2`, MIT License): offline GFM Markdown parser.
- `vendor/mermaid.min.js` (`mermaid@11.4.1`, MIT License): offline single-file Mermaid diagram renderer.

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

Download `doc-viewer-v1.5.0.zip` from [Releases](https://github.com/LeoSU12138/agy-docview/releases) and extract it into `~/.gemini/config/plugins/` (`%USERPROFILE%\.gemini\config\plugins\` on Windows) so that `.../plugins/doc-viewer/plugin.json` exists.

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
