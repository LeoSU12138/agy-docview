---
name: doc-viewer
description: Open and preview local images (.svg, .png, .jpg, .jpeg, .webp, .gif, .bmp, .ico, .tiff, .tif), PDF (.pdf), Word (.docx), Excel (.xlsx/.csv/.tsv with search and column filtering), PowerPoint (.pptx), Markdown (.md/.markdown with offline Mermaid), HTML (.html/.htm sandboxed), and Mermaid (.mmd/.mermaid) files inside the Antigravity unified side pane or full-page viewer. Use whenever the user asks to view, open, browse, or preview an image, SVG/Mermaid diagram, PDF, Word, Excel, PPT, Markdown, or HTML document in Antigravity.
---

# Doc & Image Viewer (`doc-viewer`)

This plugin is registered as Antigravity's default file viewer (`file` entrypoint) for the 16 image, PDF, and Office formats (`.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif`, `.pdf`, `.docx`, `.xlsx`, `.csv`, `.tsv`, `.pptx`), while keeping `FILE_VIEWER_EXTS` decoupled from `SUPPORTED_EXTS` so Antigravity's built-in Markdown/HTML source editors are not hijacked. Inside the viewer (and via `open_document`), all 22 formats are supported including `.md`, `.markdown`, `.html`, `.htm`, `.mmd`, and `.mermaid`.

When the user asks you to open, inspect, browse, or preview a local image or supported document inside Antigravity:

1. Call the `open_document` tool on the `doc-viewer_viewer` MCP server.
2. Always pass the current conversation parameters: `conversation_id` (from `<user_information>` -> `Conversation ID`) and `scope: "conversation"`, so the viewer defaults to files created, uploaded, or referenced in this conversation (users can toggle to **Workspace** in the panel header).
3. If the user specifies a file path, pass `path` (e.g. `D:/project/docs/report.pdf`, `/Users/name/project/report.pdf`, or a `file:///` URI), optional `page` (1-indexed PDF starting page), and for spreadsheets optional `query` (cross-column search) and `column_filters` (dict mapping column index/letter/header name to substring filter).
4. If the user simply wants to open the panel to browse files, call `open_document({"conversation_id": "<Conversation ID>", "scope": "conversation"})` or provide the side pane link `[Doc & Image Viewer](sidecar://doc-viewer/viewer/)` (when the plugin is enabled and running).
5. The viewer renders inline in chat and syncs with the side pane / global view:
   - `.svg` files render as vector graphics by default (with an optional **SVG Source** toggle and copy button).
   - Images support zoom (`50%`–`300%` / Fit Window), checkerboard / light / dark backgrounds, resolution display, and Prev / Next navigation.
   - Spreadsheets (`.xlsx`/`.csv`/`.tsv`) support cross-column search, collapsible multi-column AND filters, match counts, cell highlighting, pagination, and current-page TSV copy.
   - Markdown (`.md`/`.markdown`) renders offline GFM + fenced Mermaid diagrams through a strict DOM allowlist; HTML (`.html`/`.htm`) renders in a strict CSP sandboxed iframe (`sandbox="allow-scripts"`, no `allow-same-origin`); Mermaid (`.mmd`/`.mermaid`) renders to zoomable SVG with automatic source fallback.
   - PDF / Word / PPT support page navigation, continuous scroll, text extraction, slide-by-slide browsing, and opening with the OS default application.
   - Users can switch the UI language anytime via the top-right selector (`Auto` / `简体中文` / `English`).
