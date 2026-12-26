---
name: doc-viewer
description: Open and preview local images (.svg, .png, .jpg, .jpeg, .webp, .gif, .bmp, .ico, .tiff, .tif), PDF (.pdf), Word (.docx), Excel (.xlsx/.csv/.tsv), and PowerPoint (.pptx) files inside the Antigravity unified side pane or full-page viewer. Use whenever the user asks to view, open, browse, or preview an image, SVG diagram, PDF, Word, Excel, or PPT document in Antigravity.
---

# Doc & Image Viewer (`doc-viewer`)

This plugin is registered as Antigravity's default file viewer (`file` entrypoint) for all 16 supported formats (`.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif`, `.pdf`, `.docx`, `.xlsx`, `.csv`, `.tsv`, `.pptx`). Clicking any of those files in chat or the `Files` panel opens it through the hidden `view_file` tool.

When the user asks you to open, inspect, browse, or preview a local image or supported document inside Antigravity:

1. Call the `open_document` tool on the `doc-viewer_viewer` MCP server.
2. Always pass the current conversation parameters: `conversation_id` (from `<user_information>` -> `Conversation ID`) and `scope: "conversation"`, so the viewer defaults to files created, uploaded, or referenced in this conversation (users can toggle to **Workspace** in the panel header).
3. If the user specifies a file path, pass `path` (e.g. `D:/project/docs/report.pdf`, `/Users/name/project/report.pdf`, or a `file:///` URI) and optional `page` (1-indexed PDF starting page).
4. If the user simply wants to open the panel to browse files, call `open_document({"conversation_id": "<Conversation ID>", "scope": "conversation"})` or provide the side pane link `[Doc & Image Viewer](sidecar://doc-viewer/viewer/)` (when the plugin is enabled and running).
5. The viewer renders inline in chat and syncs with the side pane / global view:
   - `.svg` files render as vector graphics by default (with an optional **SVG Source** toggle and copy button).
   - Images support zoom (`50%`–`300%` / Fit Window), checkerboard / light / dark backgrounds, resolution display, and Prev / Next navigation.
   - PDF / Word / Excel / PPT support page navigation, continuous scroll, text extraction, multi-sheet pagination, slide-by-slide browsing, and opening with the OS default application.
   - Users can switch the UI language anytime via the top-right selector (`Auto` / `简体中文` / `English`).
