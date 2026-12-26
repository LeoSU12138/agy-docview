"""Build app.html by splicing src/ui.js into the bundled MCP Apps SDK shell."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_HTML = ROOT / "app.html"
UI_JS = ROOT / "src" / "ui.js"

UV_START_MARKER = "var uv=Ng(()=>{gg();"
LICENSE_MARKER = "/*! Bundled license information:"
LANG_CSS = """  .dv-lang-select {
    flex: 0 0 auto;
    width: auto;
    min-width: 78px;
    height: 26px;
    padding: 0 6px;
    font-size: 11.5px;
    cursor: pointer;
  }
"""


def main() -> None:
    html = APP_HTML.read_text(encoding="utf-8")
    ui_code = UI_JS.read_text(encoding="utf-8").strip()

    # Update <html lang="..."> and <title>.
    html = re.sub(r'<html\s+lang="[^"]*">', '<html lang="en">', html, count=1)
    html = re.sub(r"<title>.*?</title>", "<title>Doc &amp; Image Viewer</title>", html, count=1)

    # Idempotently add .dv-lang-select CSS right before </style>.
    if ".dv-lang-select" not in html:
        style_end = html.find("</style>")
        if style_end < 0:
            raise RuntimeError("Missing </style> marker in app.html")
        html = html[:style_end] + LANG_CSS + html[style_end:]

    start = html.find(UV_START_MARKER)
    if start < 0:
        raise RuntimeError(f"Missing marker: {UV_START_MARKER}")
    end = html.find(LICENSE_MARKER, start)
    if end < 0:
        raise RuntimeError(f"Missing marker: {LICENSE_MARKER}")

    rebuilt = (
        html[:start]
        + UV_START_MARKER
        + "\n"
        + ui_code
        + "\n});uv();})();\n"
        + html[end:]
    )
    APP_HTML.write_text(rebuilt, encoding="utf-8", newline="\n")
    print(f"Built {APP_HTML} ({len(rebuilt)} chars)")


if __name__ == "__main__":
    main()
