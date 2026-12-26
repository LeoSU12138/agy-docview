"""Build app.html by splicing vendor libraries, styles, and src/ui.js into the MCP Apps SDK shell."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_HTML = ROOT / "app.html"
UI_JS = ROOT / "src" / "ui.js"
VENDOR_DIR = ROOT / "vendor"
VENDOR_FILES = ("marked.min.js", "mermaid.min.js")

UV_START_MARKER = "var uv=Ng(()=>{gg();"
LICENSE_MARKER = "/*! Bundled license information:"
MAIN_SCRIPT_OPEN = "<script>(()=>{var ll=Object.defineProperty;"
CSS_START_MARKER = "/* DV_V150_CSS_START */"
CSS_END_MARKER = "/* DV_V150_CSS_END */"
VENDOR_START_MARKER = "<!-- DV_VENDOR_START -->"
VENDOR_END_MARKER = "<!-- DV_VENDOR_END -->"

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

V150_CSS = f"""{CSS_START_MARKER}
  .dv-badge-md {{ background: #4f46e5; }}
  .dv-badge-html {{ background: #e11d48; }}
  .dv-badge-mmd {{ background: #0284c7; }}

  /* Spreadsheet search & column filter controls */
  .dv-sheet-search-box {{
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }}
  .dv-sheet-search-input {{
    width: 170px;
    flex: 0 0 auto;
    height: 26px;
    padding: 2px 8px;
    font-size: 12px;
  }}
  .dv-btn-clear {{
    height: 26px;
    padding: 0 6px;
    font-size: 11px;
    color: var(--dv-fg-sec);
  }}
  .dv-sheet-match-pill {{
    padding: 2px 7px;
    border-radius: 999px;
    background: var(--dv-bg-info);
    color: var(--dv-fg-info);
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }}
  .dv-sheet-match-pill.zero {{
    background: var(--dv-bg-danger);
    color: var(--dv-fg-danger);
  }}
  .dv-sheet-col-header {{
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    line-height: 1.25;
  }}
  .dv-sheet-col-sub {{
    font-size: 10px;
    font-weight: 400;
    color: #64748b;
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }}
  .dv-col-filter-row th {{
    position: sticky;
    top: 34px;
    background: #f8fafc;
    padding: 3px 4px;
    z-index: 1;
  }}
  .dv-col-filter-cell {{
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 84px;
  }}
  .dv-col-filter-input {{
    width: 100%;
    min-width: 68px;
    height: 22px;
    padding: 1px 5px;
    font-size: 11px;
    color: #1f2328;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    outline: none;
  }}
  .dv-col-filter-input:focus {{
    border-color: #2563eb;
  }}
  .dv-col-filter-clear {{
    flex: 0 0 auto;
    border: none;
    background: transparent;
    color: #64748b;
    cursor: pointer;
    font-size: 11px;
    padding: 0 3px;
    line-height: 1;
  }}
  .dv-col-filter-clear:hover {{ color: #dc2626; }}
  mark.dv-hl {{
    background: #fef08a;
    color: #1f2328;
    padding: 0 1px;
    border-radius: 2px;
  }}
  .dv-sheet-empty-cell {{
    text-align: center;
    padding: 28px 16px !important;
    color: #64748b;
    white-space: normal !important;
  }}
  .dv-sheet-empty-box {{
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }}

  /* Markdown preview typography */
  .dv-md-body {{
    line-height: 1.7;
    word-wrap: break-word;
  }}
  .dv-md-body h1 {{
    font-size: 24px;
    margin: 18px 0 12px;
    padding-bottom: 6px;
    border-bottom: 1px solid #e2e8f0;
  }}
  .dv-md-body h2 {{
    font-size: 19px;
    margin: 16px 0 10px;
    padding-bottom: 4px;
    border-bottom: 1px solid #f1f5f9;
  }}
  .dv-md-body h3 {{ font-size: 16px; margin: 14px 0 8px; }}
  .dv-md-body h4, .dv-md-body h5, .dv-md-body h6 {{ font-size: 14px; margin: 12px 0 6px; }}
  .dv-md-body p {{ margin: 8px 0; }}
  .dv-md-body ul, .dv-md-body ol {{ margin: 8px 0; padding-left: 24px; }}
  .dv-md-body li {{ margin: 3px 0; }}
  .dv-md-body li.dv-task-item {{ list-style: none; margin-left: -18px; }}
  .dv-md-body input[type="checkbox"] {{ margin-right: 6px; vertical-align: middle; }}
  .dv-md-body blockquote {{
    margin: 10px 0;
    padding: 6px 14px;
    border-left: 4px solid #94a3b8;
    background: #f8fafc;
    color: #475569;
    border-radius: 0 4px 4px 0;
  }}
  .dv-md-body pre {{
    margin: 10px 0;
    padding: 12px 14px;
    background: #f6f8fa;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    overflow-x: auto;
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: 12.5px;
    line-height: 1.55;
  }}
  .dv-md-body code {{
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: 0.92em;
    background: #f1f5f9;
    padding: 1px 5px;
    border-radius: 4px;
  }}
  .dv-md-body pre code {{
    background: transparent;
    padding: 0;
    border-radius: 0;
    font-size: inherit;
  }}
  .dv-md-body hr {{
    border: none;
    border-top: 1px solid #cbd5e1;
    margin: 16px 0;
  }}
  .dv-md-body table {{
    border-collapse: collapse;
    width: 100%;
    margin: 12px 0;
    font-size: 12.5px;
    display: block;
    overflow-x: auto;
  }}
  .dv-md-body th, .dv-md-body td {{
    border: 1px solid #cbd5e1;
    padding: 6px 10px;
    vertical-align: top;
  }}
  .dv-md-body th {{
    background: #f1f5f9;
    font-weight: 600;
  }}
  .dv-md-body img {{
    max-width: 100%;
    height: auto;
    border-radius: 4px;
    margin: 8px 0;
  }}
  .dv-md-body a {{
    color: #2563eb;
    text-decoration: underline;
  }}
  .dv-md-ext-img {{
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    background: #f1f5f9;
    border: 1px dashed #94a3b8;
    color: #475569;
    font-size: 11.5px;
    margin: 2px 0;
  }}
  .dv-md-mermaid-card {{
    margin: 12px 0;
    padding: 14px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #f8fafc;
    overflow-x: auto;
    text-align: center;
  }}
  .dv-md-mermaid-card svg {{
    max-width: 100%;
    height: auto;
  }}
  .dv-md-mermaid-fallback {{
    text-align: left;
  }}

  /* Sandboxed HTML preview */
  .dv-html-stage {{
    height: calc(100vh - 150px);
    min-height: 400px;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    overflow: hidden;
    background: #ffffff;
  }}
  .dv-html-stage.dark {{ background: #0f172a; }}
  .dv-html-frame {{
    width: 100%;
    height: 100%;
    flex: 1;
    border: none;
    background: transparent;
  }}

  /* Mermaid standalone preview */
  .dv-mmd-stage-svg {{
    display: flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
  }}
  .dv-mmd-stage-svg svg {{
    display: block;
    max-width: none;
    height: auto;
  }}
  .dv-mmd-stage-svg.fit svg {{
    max-width: 100%;
    max-height: calc(100vh - 200px);
    width: auto;
    height: auto;
  }}
{CSS_END_MARKER}
"""


def _safe_inline_js(code: str) -> str:
    return re.sub(r"</script", r"<\/script", code, flags=re.IGNORECASE)


def _build_vendor_block() -> str:
    parts: list[str] = []
    for name in VENDOR_FILES:
        fpath = VENDOR_DIR / name
        if fpath.is_file():
            js = _safe_inline_js(fpath.read_text(encoding="utf-8"))
            parts.append(f"<script data-dv-vendor=\"{name}\">\n{js}\n</script>")
    if not parts:
        return ""
    return f"{VENDOR_START_MARKER}\n" + "\n".join(parts) + f"\n{VENDOR_END_MARKER}\n"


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

    # Idempotently inject/replace v1.5.0 CSS block right before </style>.
    css_start = html.find(CSS_START_MARKER)
    css_end = html.find(CSS_END_MARKER)
    if css_start >= 0 and css_end > css_start:
        end_pos = css_end + len(CSS_END_MARKER)
        if end_pos < len(html) and html[end_pos] == "\n":
            end_pos += 1
        html = html[:css_start] + V150_CSS + html[end_pos:]
    else:
        style_end = html.find("</style>")
        if style_end < 0:
            raise RuntimeError("Missing </style> marker in app.html")
        html = html[:style_end] + V150_CSS + html[style_end:]

    # Remove previous vendor block if present, then insert freshly built vendor block.
    vs = html.find(VENDOR_START_MARKER)
    ve = html.find(VENDOR_END_MARKER)
    if vs >= 0 and ve > vs:
        end_pos = ve + len(VENDOR_END_MARKER)
        if end_pos < len(html) and html[end_pos] == "\n":
            end_pos += 1
        html = html[:vs] + html[end_pos:]

    vendor_block = _build_vendor_block()
    if vendor_block:
        script_idx = html.find(MAIN_SCRIPT_OPEN)
        if script_idx < 0:
            raise RuntimeError(f"Missing marker: {MAIN_SCRIPT_OPEN}")
        html = html[:script_idx] + vendor_block + html[script_idx:]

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
    print(f"Built {APP_HTML} ({len(rebuilt)} chars, {len(rebuilt.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()
