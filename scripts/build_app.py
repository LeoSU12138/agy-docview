"""Build app.html by splicing vendor libraries, styles, and src/ui.js into the MCP Apps SDK shell."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_HTML = ROOT / "app.html"
UI_JS = ROOT / "src" / "ui.js"
VENDOR_DIR = ROOT / "vendor"
VENDOR_FILES = ("marked.min.js",)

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
    transform-origin: top left;
  }}
  .dv-html-scroll {{
    position: relative;
    flex: 1;
    width: 100%;
    height: 100%;
    overflow: auto;
  }}
  .dv-zoom-readout {{
    min-width: 44px;
    text-align: center;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--dv-fg-sec);
    padding: 0 2px;
    user-select: none;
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

  /* v1.6.0 badges */
  .dv-badge-json {{ background: #d97706; }}
  .dv-badge-tex {{ background: #0f766e; }}
  .dv-badge-legacy {{ background: #7c3aed; }}

  /* JSON tree viewer */
  .dv-json-tree {{
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: 12.5px;
    line-height: 1.65;
    padding: 14px 18px;
    background: #ffffff;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    overflow: auto;
    color: #1f2328;
  }}
  .dv-json-row {{
    display: flex;
    align-items: flex-start;
    gap: 4px;
    padding: 1px 4px;
    border-radius: 4px;
    white-space: pre-wrap;
    word-break: break-word;
  }}
  .dv-json-row:hover {{ background: #f1f5f9; }}
  .dv-json-toggle {{
    flex: 0 0 16px;
    width: 16px;
    height: 18px;
    padding: 0;
    border: none;
    background: transparent;
    color: #64748b;
    cursor: pointer;
    font-size: 11px;
    line-height: 18px;
    text-align: center;
  }}
  .dv-json-toggle:hover {{ color: #0f172a; }}
  .dv-json-indent {{ display: inline-block; flex: 0 0 auto; }}
  .dv-json-key {{ color: #0f4c81; font-weight: 600; }}
  .dv-json-str {{ color: #047857; }}
  .dv-json-num {{ color: #1d4ed8; }}
  .dv-json-bool {{ color: #7c3aed; font-weight: 600; }}
  .dv-json-null {{ color: #64748b; font-style: italic; }}
  .dv-json-punct {{ color: #64748b; }}
  .dv-json-summary {{ color: #64748b; font-size: 11.5px; font-style: italic; }}
  .dv-json-copy-path {{
    opacity: 0;
    margin-left: 6px;
    padding: 0 5px;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    background: #ffffff;
    color: #475569;
    font-size: 10.5px;
    cursor: pointer;
    line-height: 1.5;
    flex: 0 0 auto;
  }}
  .dv-json-row:hover .dv-json-copy-path,
  .dv-json-copy-path:focus {{ opacity: 1; }}
  .dv-json-copy-path:hover {{ border-color: #2563eb; color: #2563eb; }}

  /* JSONL viewer */
  .dv-jsonl-list {{
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 0 18px;
  }}
  .dv-jsonl-card {{
    background: #ffffff;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    overflow: hidden;
  }}
  .dv-jsonl-card.invalid {{
    border-color: #ef4444;
    background: #fef2f2;
  }}
  .dv-jsonl-card-head {{
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    font-size: 12px;
    cursor: pointer;
  }}
  .dv-jsonl-card.invalid .dv-jsonl-card-head {{
    background: #fee2e2;
    border-bottom-color: #fca5a5;
  }}
  .dv-jsonl-line-no {{
    font-family: ui-monospace, Consolas, monospace;
    font-weight: 600;
    color: #475569;
    font-variant-numeric: tabular-nums;
  }}
  .dv-jsonl-preview {{
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 11.5px;
    color: #334155;
  }}
  .dv-jsonl-card-body {{
    padding: 8px 12px;
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: 12px;
    overflow-x: auto;
  }}
  .dv-jsonl-err-pill {{
    padding: 2px 7px;
    border-radius: 999px;
    background: var(--dv-bg-danger);
    color: var(--dv-fg-danger);
    font-size: 11.5px;
    font-weight: 600;
    white-space: nowrap;
  }}
  .dv-jsonl-bad-row td {{
    background: #fef2f2 !important;
    color: #b91c1c;
  }}

  /* LaTeX viewer */
  .dv-tex-layout {{
    display: flex;
    gap: 12px;
    height: calc(100vh - 150px);
    min-height: 400px;
  }}
  .dv-tex-outline {{
    flex: 0 0 230px;
    overflow-y: auto;
    background: #f8fafc;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    padding: 8px;
  }}
  .dv-tex-outline-title {{
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
    padding: 4px 6px 8px;
    border-bottom: 1px solid #e2e8f0;
    margin-bottom: 6px;
  }}
  .dv-tex-outline-item {{
    display: flex;
    align-items: baseline;
    gap: 6px;
    width: 100%;
    text-align: left;
    border: none;
    background: transparent;
    color: #1f2328;
    font-size: 12px;
    padding: 4px 6px;
    border-radius: 4px;
    cursor: pointer;
    line-height: 1.4;
  }}
  .dv-tex-outline-item:hover {{ background: #e2e8f0; }}
  .dv-tex-outline-ln {{
    flex: 0 0 auto;
    font-size: 10.5px;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }}
  .dv-tex-code-wrap {{
    flex: 1;
    min-width: 0;
    overflow: auto;
    background: #ffffff;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    padding: 10px 0;
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: 12.5px;
    line-height: 1.6;
  }}
  .dv-tex-line {{
    display: flex;
    padding: 0 14px 0 0;
    white-space: pre;
  }}
  .dv-tex-line.highlight {{
    background: #fef9c3;
  }}
  .dv-tex-ln {{
    flex: 0 0 48px;
    padding-right: 10px;
    text-align: right;
    color: #94a3b8;
    user-select: none;
    font-variant-numeric: tabular-nums;
  }}
  .dv-tex-code {{ flex: 1; color: #1f2328; }}
  .dv-tex-cmd {{ color: #0f4c81; font-weight: 600; }}
  .dv-tex-env {{ color: #7c3aed; font-weight: 600; }}
  .dv-tex-comment {{ color: #64748b; font-style: italic; }}
  .dv-tex-math {{ color: #b45309; background: #fffbeb; border-radius: 2px; }}
  .dv-tex-brace {{ color: #047857; }}

  /* Office fallback card */
  .dv-fallback-card {{
    max-width: 560px;
    margin: 48px auto;
    padding: 28px 32px;
    background: #ffffff;
    border: 1px solid var(--dv-border);
    border-radius: 12px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
  }}
  .dv-fallback-title {{
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
  }}
  .dv-fallback-msg {{
    font-size: 13px;
    line-height: 1.6;
    color: #475569;
  }}
  .dv-fallback-meta {{
    font-size: 12px;
    color: #64748b;
  }}
  .dv-fallback-actions {{
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
    margin-top: 6px;
  }}
  .dv-converted-pill {{
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--dv-bg-info);
    color: var(--dv-fg-info);
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
  }}

  /* Keep spreadsheet horizontal scrollbar always visible at bottom of viewport */
  .dv-viewport.dv-viewport-sheet {{
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 10px 12px;
    gap: 8px;
  }}
  .dv-viewport.dv-viewport-sheet > .dv-sheet-wrap {{
    flex: 1 1 auto;
    min-height: 0;
    height: 100%;
    overflow: auto;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table {{
    border-collapse: separate;
    border-spacing: 0;
    border-top: 1px solid #d0d7de;
    border-left: 1px solid #d0d7de;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table th,
  .dv-viewport.dv-viewport-sheet .dv-sheet-table td {{
    border-top: none;
    border-left: none;
    border-right: 1px solid #d0d7de;
    border-bottom: 1px solid #d0d7de;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table thead tr:first-child th {{
    position: sticky;
    top: 0;
    z-index: 3;
    background: #f1f5f9;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-col-filter-row th {{
    position: sticky;
    top: 38px;
    z-index: 2;
    background: #f8fafc;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-row-idx {{
    position: sticky;
    left: 0;
    z-index: 2;
    background: #f8fafc;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table thead .dv-row-idx {{
    z-index: 4;
    background: #e2e8f0;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table {{
    font-size: calc(12px * var(--dv-sheet-zoom, 1));
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table th,
  .dv-viewport.dv-viewport-sheet .dv-sheet-table td {{
    padding: calc(4px * var(--dv-sheet-zoom, 1)) calc(8px * var(--dv-sheet-zoom, 1));
    line-height: 1.4;
    position: relative;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-col-resizer {{
    position: absolute;
    top: 0;
    right: 0;
    width: 6px;
    height: 100%;
    cursor: col-resize;
    user-select: none;
    touch-action: none;
    z-index: 5;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-col-resizer:hover,
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-col-resizer.dragging {{
    background: rgba(37, 99, 235, 0.45);
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-row-resizer {{
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 5px;
    cursor: row-resize;
    user-select: none;
    touch-action: none;
    z-index: 5;
  }}
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-row-resizer:hover,
  .dv-viewport.dv-viewport-sheet .dv-sheet-table .dv-row-resizer.dragging {{
    background: rgba(37, 99, 235, 0.45);
  }}
  body.dv-col-resizing,
  body.dv-col-resizing * {{ cursor: col-resize !important; user-select: none !important; }}
  body.dv-row-resizing,
  body.dv-row-resizing * {{ cursor: row-resize !important; user-select: none !important; }}
  .dv-pager-group {{
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }}
  .dv-page-input {{
    width: 56px;
    height: 26px;
    padding: 2px 4px;
    text-align: center;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }}
  .dv-pdf-stack {{
    width: max-content;
    min-width: 100%;
  }}
  .dv-pdf-card {{
    max-width: none;
    flex-shrink: 0;
    box-shadow: 0 3px 14px rgba(15, 23, 42, 0.10);
  }}
  .dv-pdf-page-slot {{
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f8fafc;
    min-height: 120px;
    max-width: none;
    flex-shrink: 0;
    overflow: hidden;
  }}
  .dv-pdf-page-slot.loaded {{
    background: #ffffff;
    min-height: 0;
  }}
  .dv-pdf-page-slot .dv-pdf-img {{
    width: 100%;
    height: auto;
    display: block;
    max-width: none;
  }}
  .dv-pdf-single-img,
  .dv-pdf-single-img.fit {{
    max-width: none;
  }}
  .dv-img-stage {{
    justify-content: flex-start;
    align-items: flex-start;
  }}
  .dv-img-view,
  .dv-mmd-stage-svg {{
    margin: auto;
    flex-shrink: 0;
  }}
  .dv-viewport.dv-viewport-stage {{
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 12px;
    gap: 8px;
  }}
  .dv-viewport.dv-viewport-stage > .dv-img-stage {{
    flex: 1 1 auto;
    min-height: 0;
    height: 100%;
    overflow: auto;
  }}
  .dv-ppt-stack .dv-slide-card {{
    width: calc(820px * var(--dv-ppt-zoom, 1));
    max-width: none;
    flex-shrink: 0;
    font-size: calc(13px * var(--dv-ppt-zoom, 1));
    padding: calc(22px * var(--dv-ppt-zoom, 1)) calc(28px * var(--dv-ppt-zoom, 1));
  }}
  .dv-ppt-stack .dv-slide-title {{
    font-size: calc(18px * var(--dv-ppt-zoom, 1));
  }}
  .dv-ppt-stack .dv-slide-img {{
    max-height: calc(460px * var(--dv-ppt-zoom, 1));
  }}
  .dv-ppt-stack .dv-docx-table,
  .dv-ppt-stack .dv-slide-notes {{
    font-size: calc(12px * var(--dv-ppt-zoom, 1));
  }}
  .dv-paper {{
    max-width: calc(860px * var(--dv-doc-zoom, 1));
    font-size: calc(13px * var(--dv-doc-zoom, 1));
  }}
  .dv-plain-pre,
  .dv-json-tree,
  .dv-jsonl-card-body,
  .dv-tex-code-wrap {{
    font-size: calc(12.5px * var(--dv-doc-zoom, 1));
  }}
  .dv-pdf-placeholder {{
    font-size: 12px;
    color: #94a3b8;
    font-variant-numeric: tabular-nums;
    user-select: none;
  }}
  .dv-docx-body {{
    padding: 40px 52px;
    font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", "Calibri", sans-serif;
    line-height: 1.72;
    box-shadow: 0 3px 14px rgba(15, 23, 42, 0.09);
  }}
  .dv-docx-body table {{
    border-collapse: collapse;
    width: 100%;
    margin: 14px 0;
    font-size: 12.5px;
  }}
  .dv-docx-body th, .dv-docx-body td {{
    border: 1px solid #cbd5e1;
    padding: 7px 10px;
  }}
  .dv-slide-card {{
    aspect-ratio: var(--dv-slide-aspect, auto);
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    box-shadow: 0 3px 14px rgba(15, 23, 42, 0.10);
  }}

  /* Top subtle progress bar */
  .dv-progress-bar {{
    position: relative;
    height: 2px;
    width: 100%;
    overflow: hidden;
    flex: 0 0 2px;
    background: transparent;
    opacity: 0;
    transition: opacity 0.16s ease;
    pointer-events: none;
  }}
  .dv-progress-bar.active {{
    opacity: 1;
    background: rgba(37, 99, 235, 0.14);
  }}
  .dv-progress-bar.active::after {{
    content: "";
    position: absolute;
    top: 0;
    left: -38%;
    width: 38%;
    height: 100%;
    background: linear-gradient(90deg, transparent, #2563eb, transparent);
    animation: dvProgressSlide 1.15s ease-in-out infinite;
  }}
  @keyframes dvProgressSlide {{
    0% {{ left: -38%; }}
    100% {{ left: 100%; }}
  }}

  /* PDF full-text search controls */
  .dv-pdf-search-box {{
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }}
  .dv-pdf-search-input {{
    width: 148px;
    flex: 0 0 auto;
    height: 26px;
    padding: 2px 8px;
    font-size: 12px;
  }}
  .dv-pdf-search-nav {{
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }}
  .dv-pdf-search-hit-bar {{
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
    font-size: 11.5px;
    color: var(--dv-fg-sec);
    background: #eff6ff;
    border-bottom: 1px solid #bfdbfe;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }}
  .dv-pdf-search-snippet {{
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #1f2328;
  }}

  /* 1:1 PPT speaker notes card below slide */
  .dv-pdf-slide-note {{
    border-top: 1px solid #e2e8f0;
    background: #fffbeb;
    color: #451a03;
    padding: 8px 14px;
    font-size: 12px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
    max-width: none;
  }}

  /* DOCX outline side panel layout */
  .dv-docx-layout {{
    display: flex;
    gap: 12px;
    align-items: flex-start;
    max-width: 100%;
  }}
  .dv-docx-outline {{
    flex: 0 0 220px;
    position: sticky;
    top: 8px;
    max-height: calc(100vh - 170px);
    overflow-y: auto;
    background: #f8fafc;
    border: 1px solid var(--dv-border);
    border-radius: 8px;
    padding: 8px;
  }}
  .dv-docx-layout > .dv-paper {{
    flex: 1 1 auto;
    min-width: 0;
  }}

  /* Collapsible top chrome pull-tab */
  .dv-main.dv-chrome-collapsed > .dv-toolbar,
  .dv-main.dv-chrome-collapsed > .dv-subbar,
  .dv-main.dv-chrome-collapsed > .dv-banner {{
    display: none !important;
  }}
  .dv-main.dv-chrome-collapsed > .dv-banner.dv-banner-error.show {{
    display: block !important;
  }}
  .dv-chrome-toggle-anchor {{
    position: relative;
    height: 0;
    flex-shrink: 0;
    display: flex;
    justify-content: center;
    overflow: visible;
    z-index: 25;
    pointer-events: none;
  }}
  .dv-chrome-toggle {{
    pointer-events: auto;
    position: relative;
    top: -1px;
    width: 44px;
    height: 15px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    line-height: 1;
    color: var(--dv-fg-sec);
    background: var(--dv-bg);
    border: 1px solid var(--dv-border);
    border-top: none;
    border-radius: 0 0 8px 8px;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
    cursor: pointer;
    opacity: 0.82;
    transition: opacity 0.15s ease, background 0.15s ease, color 0.15s ease;
  }}
  .dv-chrome-toggle:hover,
  .dv-chrome-toggle:focus-visible {{
    opacity: 1;
    background: var(--dv-bg-ter);
    color: var(--dv-fg);
    outline: none;
  }}
  .dv-main.dv-chrome-collapsed .dv-chrome-toggle {{
    opacity: 0.72;
    top: 0;
  }}
  .dv-main.dv-chrome-collapsed .dv-chrome-toggle:hover,
  .dv-main.dv-chrome-collapsed .dv-chrome-toggle:focus-visible {{
    opacity: 1;
  }}

  /* Large-file partial preview footer & badge */
  .dv-partial-pill {{
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fcd34d;
    white-space: nowrap;
  }}
  .dv-partial-footer {{
    width: 100%;
    max-width: 820px;
    margin: 16px auto 8px;
    padding: 16px 20px;
    border-radius: 10px;
    border: 1px solid #f5d08a;
    background: #fffbeb;
    color: #78350f;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    box-shadow: 0 2px 10px rgba(120, 53, 15, 0.06);
  }}
  .dv-partial-footer-title {{
    font-size: 14px;
    font-weight: 700;
    color: #92400e;
  }}
  .dv-partial-footer-desc {{
    font-size: 12.5px;
    line-height: 1.6;
    color: #78350f;
    max-width: 640px;
  }}
  .dv-partial-footer-actions {{
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 2px;
  }}
  .dv-partial-footer-hint {{
    font-size: 12px;
    color: #92400e;
    opacity: 0.9;
  }}
  .dv-viewport.dv-viewport-sheet > .dv-partial-footer {{
    flex-shrink: 0;
    margin: 8px 0 0;
    max-width: none;
  }}

  /* Markdown code copy button & image rotate/pan helpers */
  .dv-md-code-wrap {{
    position: relative;
  }}
  .dv-md-code-wrap .dv-md-code-copy {{
    position: absolute;
    top: 6px;
    right: 6px;
    opacity: 0;
    transition: opacity 0.14s ease;
    font-size: 11px;
    padding: 2px 7px;
    z-index: 2;
  }}
  .dv-md-code-wrap:hover .dv-md-code-copy,
  .dv-md-code-wrap:focus-within .dv-md-code-copy {{
    opacity: 1;
  }}
  .dv-img-rot-box {{
    display: flex;
    align-items: center;
    justify-content: center;
    margin: auto;
    flex-shrink: 0;
  }}
  .dv-img-stage.dv-pannable {{
    cursor: grab;
  }}
  .dv-img-stage.dv-panning {{
    cursor: grabbing;
    user-select: none;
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
