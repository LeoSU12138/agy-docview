---
name: doc-viewer
description: Open and preview local images (.svg, .png, .jpg, .jpeg, .webp, .gif, .bmp, .ico, .tiff, .tif), PDF (.pdf), Word (.docx), Excel (.xlsx/.csv/.tsv with search and column filtering), PowerPoint (.pptx), WPS/ODF/Legacy Office (.doc/.xls/.ppt/.wps/.dps/.et/.odt/.ods via LibreOffice or Windows MS Office / WPS Office), Markdown (.md/.markdown with offline Mermaid), HTML (.html/.htm sandboxed), Mermaid (.mmd/.mermaid), JSON/JSONL (.json/.jsonl), and LaTeX (.tex/.ltx) files inside the Antigravity unified side pane or full-page viewer. Use whenever the user asks to view, open, browse, or preview any supported document, diagram, or image in Antigravity.
---

# Doc & Image Viewer (`doc-viewer`)

This plugin supports 34 local formats offline (30 registered as Antigravity's default `file` viewer; `.json`, `.jsonl`, `.tex`, and `.ltx` are supported inside the viewer without overriding code editors): images (`.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif`), PDF (`.pdf`), Office/tabular documents (`.docx`, `.xlsx`, `.csv`, `.tsv`, `.pptx`), WPS/ODF/Legacy Office (`.doc`, `.xls`, `.ppt`, `.wps`, `.dps`, `.et`, `.odt`, `.ods`), Markdown (`.md`, `.markdown`), HTML (`.html`, `.htm`), Mermaid (`.mmd`, `.mermaid`), JSON/JSONL (`.json`, `.jsonl`), and LaTeX (`.tex`, `.ltx`).

When the user asks you to open, inspect, browse, or preview a local image or supported document inside Antigravity:

1. Call the `open_document` tool on the `doc-viewer_viewer` MCP server.
2. Always pass the current conversation parameters: `conversation_id` (from `<user_information>` -> `Conversation ID`) and `scope: "conversation"`, so the viewer defaults to files created, uploaded, or referenced in this conversation (users can toggle to **Workspace** in the panel header).
3. If the user specifies a file path, pass `path` (e.g. `D:/project/docs/report.pdf`, `/Users/name/project/report.pdf`, or a `file:///` URI), optional `page` (1-indexed PDF starting page), and for spreadsheets/JSONL optional `query` (cross-column/cross-line search) and `column_filters` (dict mapping column index/letter/header name to substring filter).
4. If the user simply wants to open the panel to browse files, call `open_document({"conversation_id": "<Conversation ID>", "scope": "conversation"})` or provide the side pane link `[Doc & Image Viewer](sidecar://doc-viewer/viewer/)` (when the plugin is enabled and running).
5. The viewer renders inline in chat and syncs with the side pane / global view:
   - `.svg` files render as vector graphics by default (with an optional **SVG Source** toggle and copy button).
   - Images support cursor-anchored zoom (`15%`–`800%` / Fit Window), checkerboard / light / dark backgrounds, resolution display, and Arrow-key Prev / Next navigation.
   - Spreadsheets (`.xlsx`/`.csv`/`.tsv`) support cross-column search, collapsible multi-column AND filters, match counts, cell highlighting, pagination, and current-page TSV copy.
   - Markdown (`.md`/`.markdown`) renders offline GFM + fenced Mermaid diagrams through a strict DOM allowlist; HTML (`.html`/`.htm`) renders in a strict CSP sandboxed iframe (`sandbox="allow-scripts"`, no `allow-same-origin`); Mermaid (`.mmd`/`.mermaid`) renders to zoomable SVG with automatic source fallback.
   - JSON (`.json`) renders as a collapsible color-coded tree with search highlight and JSON path copy (plus Formatted/Raw toggles). JSONL (`.jsonl`) streams page-by-page with expandable cards, Table/Source toggles, cross-line search, and bad-line error badges.
   - LaTeX (`.tex`/`.ltx`) provides clickable section outline navigation, pure-DOM syntax highlighting, line numbers, copy, and optional offline PDF compilation via local `xelatex`/`pdflatex`/`lualatex`/`tectonic` (`-no-shell-escape`, cached in `plugin_data/doc-viewer/cache/`).
   - WPS / ODF / Legacy Office (`.doc`/`.xls`/`.ppt`/`.wps`/`.dps`/`.et`/`.odt`/`.ods`) convert on demand in an isolated temporary directory via local LibreOffice (`soffice`), Windows Microsoft Office COM, or Windows WPS Office COM (cached by SHA-256 + size); otherwise show a bilingual fallback card with **Open in OS** / **Reveal** actions.
   - PDF / Word / PPT support 1:1 original-layout PDF preview (for `.pptx`/`.docx`, via LibreOffice / MS Office / WPS with instant fast-view toggle to `Text & Notes` / `Reflow View` / `Plain Text`, speaker notes toggle on 1:1 PPT, and auto heading outline on DOCX Reflow View), `Ctrl+F` full-text search with snippet navigation, default continuous lazy-loading scroll, page-number jump input, `Ctrl+Scroll` cursor-anchored zoom (`25%`–`500%`), keyboard navigation (`←`/`→`, `PageUp`/`PageDown`, `Home`/`End`), text extraction, and opening with the OS default application.
   - Users can switch the UI language anytime via the top-right selector (`Auto` / `简体中文` / `English`).
