# Doc & Image Viewer Priority Rule

When the user wants to view, inspect, or preview local image files (especially `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif`) — or when you have just generated a chart, diagram, or illustration the user asked to see:

- Call `open_document(path=..., conversation_id="<current Conversation ID>", scope="conversation")` on the `doc-viewer_viewer` MCP server (`conversation_id` from `<user_information>` -> `Conversation ID`). This renders a visual preview inline (`.svg` renders graphically instead of raw XML) and syncs the open **Doc & Image Viewer** side pane.
- When helpful and the plugin is enabled and running, you may also include a quick link to the side pane: `[Doc & Image Viewer](sidecar://doc-viewer/viewer/)`.
- Keep clickable local `file://` links in your reply; `doc-viewer` already handles all 16 formats by default via its `file` viewer entrypoint.
