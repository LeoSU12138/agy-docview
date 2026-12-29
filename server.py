"""Local PDF & Office Document Viewer MCP App server for Antigravity."""

from __future__ import annotations

import atexit
import base64
import codecs
import concurrent.futures
import csv
import ctypes
import hashlib
import io
import json
import locale
import os
import re
import shutil
import stat as stat_mod
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
import zlib
from collections import OrderedDict, deque
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

_IS_WORKER_MODE = "--worker" in sys.argv[1:]
if _IS_WORKER_MODE:
    types = None  # type: ignore[assignment]
    MCPServer = None  # type: ignore[assignment]

    class _WorkerResult:
        __slots__ = ("content", "structuredContent", "isError")

        def __init__(self, structured: dict[str, Any], is_error: bool = False) -> None:
            self.content: list[Any] = []
            self.structuredContent = structured
            self.isError = is_error

    class _WorkerMCP:
        def __init__(self, _name: str) -> None:
            self.name = _name

        def tool(self, *args: Any, **kwargs: Any) -> Any:
            return lambda fn: fn

        def resource(self, *args: Any, **kwargs: Any) -> Any:
            return lambda fn: fn
else:
    import mcp.types as types
    from mcp.server import MCPServer


def _get_pymupdf() -> Any:
    import pymupdf
    return pymupdf


def _get_mammoth() -> Any:
    import mammoth
    return mammoth


def _get_openpyxl() -> Any:
    import openpyxl
    return openpyxl


def _get_docx_document() -> Any:
    from docx import Document as DocxDocument
    return DocxDocument


def _get_pptx() -> tuple[Any, Any]:
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE
    return Presentation, MSO_SHAPE_TYPE

PLUGIN_ROOT = Path(__file__).resolve().parent
APP_HTML_PATH = PLUGIN_ROOT / "app.html"
STATE_DIR = Path.home() / ".gemini" / "antigravity" / "plugin_data" / "doc-viewer"
STATE_FILE = STATE_DIR / "state.json"
CACHE_DIR = STATE_DIR / "cache"
MAX_CACHE_DIR_BYTES = 200 * 1024 * 1024
APP_DATA_DIR = Path(os.environ.get("ANTIGRAVITY_APP_DATA_DIR") or (Path.home() / ".gemini" / "antigravity"))
BRAIN_DIR = APP_DATA_DIR / "brain"
BRAIN_DIR_RESOLVED = BRAIN_DIR.resolve(strict=False)
CONV_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_~-]{0,127}$")
USER_REQUEST_RE = re.compile(r"<USER_REQUEST>(.*?)</USER_REQUEST>", re.DOTALL | re.IGNORECASE)
CONTEXT_SUMMARY_USER_RE = re.compile(r"#\s*User Requests\s*\n(.*?)(?:\n#|\Z)", re.DOTALL | re.IGNORECASE)
FILE_URI_RE = re.compile(r"file:///[^\s\)\]>\"'`<>]+", re.IGNORECASE)
WIN_PATH_RE = re.compile(r"(?<![A-Za-z0-9:/\\])([A-Za-z]:[\\/][^\s\"'<>|?*;,)\]]+)")
POSIX_PATH_RE = re.compile(r"(?<![A-Za-z0-9:/\\])(/(?:Users|home|tmp|var|opt|mnt|Volumes)/[^\s\"'<>|?*;,)\]]+)")
QUOTED_STR_RE = re.compile(r'"([^"\r\n]+)"|\'([^\'\r\n]+)\'')
LINE_HASH_RE = re.compile(r"(?:#L\d.*|\?.*)$")
COMPILED_SIBLING_SOURCES = {".tex", ".md", ".typ", ".rst"}
COMPILED_EDIT_SOURCES = {".tex", ".typ", ".rst"}
COMPILED_SIBLING_TARGETS = (".pdf", ".docx", ".pptx", ".html")
INTERNAL_PLUGIN_DOC_NAMES = {"skill.md", "agents.md"}
SLASH_ONLY_RE = re.compile(r"^/[a-zA-Z0-9_-]+(?:\s+.*)?$")
SKIP_CONV_SEGMENTS = {".system_generated", ".tempmediaStorage", "scratch"}
VALID_LANG_PREFS = {"auto", "zh-CN", "en"}
ROLE_LABELS: dict[str, dict[str, str]] = {
    "zh-CN": {
        "output": "产物",
        "upload": "上传",
        "preview": "预览",
        "read": "读取",
        "mention": "提及",
    },
    "en": {
        "output": "Output",
        "upload": "Upload",
        "preview": "Preview",
        "read": "Read",
        "mention": "Mention",
    },
}

APP_URI = "ui://doc-viewer/app.html"
IMAGE_EXTS = {".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".ico", ".tiff", ".tif"}
OFFICE_DOC_EXTS = {".pdf", ".docx", ".xlsx", ".csv", ".tsv", ".pptx"}
MARKDOWN_EXTS = {".md", ".markdown"}
HTML_EXTS = {".html", ".htm"}
MERMAID_EXTS = {".mmd", ".mermaid"}
MARKUP_EXTS = MARKDOWN_EXTS | HTML_EXTS | MERMAID_EXTS
JSON_EXTS = {".json", ".jsonl"}
LATEX_EXTS = {".tex", ".ltx"}
CONVERT_DOC_EXTS = {".doc", ".wps", ".odt", ".ppt", ".dps"}
CONVERT_SHEET_EXTS = {".xls", ".et", ".ods"}
CONVERT_EXTS = CONVERT_DOC_EXTS | CONVERT_SHEET_EXTS
SUPPORTED_EXTS = OFFICE_DOC_EXTS | IMAGE_EXTS | MARKUP_EXTS | JSON_EXTS | LATEX_EXTS | CONVERT_EXTS
IMAGE_MIME_MAP = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".ico": "image/x-icon",
}
MAX_LIST_FILES = 300
MAX_LIST_DEPTH = 4
CSV_PAGE_ROWS = 200
JSONL_PAGE_ROWS = 100
MAX_SPREADSHEET_SCAN_ROWS = 200_000
MAX_JSONL_SCAN_LINES = 200_000
MAX_SHEET_COLS = 100
MAX_SHEET_CELL_CHARS = 4000
try:
    csv.field_size_limit(4 * 1024 * 1024)
except (OverflowError, ValueError):
    pass
MAX_OPEN_DOC_IMAGE_URL_LEN = 320_000
MAX_DOCX_HTML_LEN = 6_000_000
MAX_SINGLE_IMAGE_BYTES = 1_500_000
MAX_PREVIEW_IMAGE_BYTES = 6 * 1024 * 1024
MAX_PREVIEW_SVG_BYTES = 5 * 1024 * 1024
MAX_SVG_SOURCE_CHARS = 200_000
MAX_MARKUP_SOURCE_CHARS = 400_000
MAX_HTML_SOURCE_CHARS = 1_500_000
MAX_JSON_SOURCE_CHARS = 1_500_000
MAX_LATEX_SOURCE_CHARS = 1_000_000
MAX_TEXT_FILE_BYTES = 8 * 1024 * 1024
MAX_PPTX_TOTAL_IMAGE_BYTES = 6_000_000
MAX_COM_CONVERT_BYTES = 80 * 1024 * 1024
LARGE_FILE_THRESHOLD_BYTES = 10 * 1024 * 1024
LARGE_PDF_PREVIEW_PAGES = 15
LARGE_PPTX_PREVIEW_SLIDES = 15
LARGE_DOCX_HTML_LEN = 600_000
LARGE_TEXT_HEAD_BYTES = 1 * 1024 * 1024
LARGE_SHEET_PREVIEW_ROWS = 2_000
LARGE_JSONL_PREVIEW_LINES = 2_000
SOFFICE_TIMEOUT_SEC = 60
OFFICE_COM_TIMEOUT_SEC = 45
LATEX_TIMEOUT_SEC = 90
OFFICE_LAYOUT_EXTS = {".pptx", ".docx"}
EXCEL_COM_EXTS = {".xls", ".et", ".ods"}
PPT_COM_EXTS = {".pptx", ".ppt", ".dps"}
WORD_COM_EXTS = {".docx", ".doc", ".wps", ".odt"}
APP_HTML_RESOLVED = APP_HTML_PATH.resolve(strict=False)
LATEX_OUTLINE_RE = re.compile(
    r"\\(part|chapter|section|subsection|subsubsection|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}"
)
LATEX_OUTLINE_LEVELS = {
    "part": 1,
    "chapter": 1,
    "section": 2,
    "subsection": 3,
    "subsubsection": 4,
    "paragraph": 5,
}
LATEX_MATH_ENV_RE = re.compile(r"\\begin\{(?:equation|align|gather|multline|flalign|alignat)\*?\}")
LATEX_COMPILER_NAMES = ("xelatex", "pdflatex", "lualatex", "tectonic")

SKIP_DIR_NAMES = {
    "node_modules",
    ".git",
    ".hg",
    ".svn",
    "__pycache__",
    ".venv",
    "venv",
    "dist",
    "build",
    "out",
    ".next",
    ".nuxt",
    ".cache",
    ".turbo",
    "latex_build",
}

INLINE_META: dict[str, Any] = {
    "ui": {"resourceUri": APP_URI},
}
GLOBAL_META: dict[str, Any] = {
    "ui": {"resourceUri": APP_URI},
    "com.google.antigravity/ui": {
        "entrypoints": [
            {"type": "global", "title": "Doc & Image Viewer"},
        ]
    },
}
# Register supported formats as default file-viewer entrypoints, excluding
# developer text/source formats (.json, .jsonl, .tex, .ltx) so code editors stay default.
FILE_VIEWER_EXTS = sorted(SUPPORTED_EXTS - JSON_EXTS - LATEX_EXTS)
FILE_META: dict[str, Any] = {
    "ui": {"resourceUri": APP_URI},
    "com.google.antigravity/ui": {
        "entrypoints": [
            {
                "type": "file",
                "title": "Doc & Image Viewer",
                "extensions": FILE_VIEWER_EXTS,
            }
        ]
    },
}
APP_ONLY_META: dict[str, Any] = {"ui": {"visibility": ["app"]}}
MAX_BLOB_CACHE_ITEMS = 8
MAX_BLOB_CACHE_TOTAL_BYTES = 80 * 1024 * 1024
MAX_SINGLE_BLOB_BYTES = 50 * 1024 * 1024

_BLOB_CACHE: OrderedDict[str, dict[str, Any]] = OrderedDict()
_BLOB_STAGING: dict[str, dict[str, Any]] = {}

mcp = _WorkerMCP("doc-viewer") if _IS_WORKER_MODE else MCPServer("doc-viewer")


def _normalize_lang_pref(raw: str) -> str:
    s = str(raw or "").strip()
    low = s.lower()
    if low == "auto":
        return "auto"
    if low in {"zh-cn", "zh", "zh-hans", "zh-sg"} or low.startswith("zh"):
        return "zh-CN"
    if low == "en" or low.startswith("en-"):
        return "en"
    return ""


def _get_lang_pref(state: dict[str, Any] | None = None) -> str:
    st = state if isinstance(state, dict) else _load_state()
    raw = str(st.get("language") or "auto").strip()
    norm = _normalize_lang_pref(raw)
    return norm if norm in VALID_LANG_PREFS else "auto"


def _detect_system_lang() -> str:
    for var in ("LC_ALL", "LANG", "LANGUAGE"):
        val = os.environ.get(var, "").strip().lower()
        if val.startswith("zh"):
            return "zh-CN"
    if sys.platform == "win32":
        try:
            lid = int(ctypes.windll.kernel32.GetUserDefaultUILanguage())
            if (lid & 0x3FF) == 0x04:
                return "zh-CN"
        except Exception:
            pass
    try:
        loc = locale.getlocale()
        if loc and loc[0] and str(loc[0]).lower().startswith("zh"):
            return "zh-CN"
    except Exception:
        pass
    return "en"


def _resolve_lang(lang_arg: str = "", state: dict[str, Any] | None = None) -> str:
    norm_arg = _normalize_lang_pref(lang_arg)
    if norm_arg in {"zh-CN", "en"}:
        return norm_arg
    pref = _get_lang_pref(state)
    if pref in {"zh-CN", "en"}:
        return pref
    return _detect_system_lang()


def _tr(lang: str, zh: str, en: str) -> str:
    return zh if lang == "zh-CN" else en


def _default_workspace_path() -> Path:
    try:
        cwd = Path.cwd().resolve()
        if cwd.is_dir() and cwd != PLUGIN_ROOT:
            return cwd
    except Exception:
        pass
    return Path.home().resolve()


_STATE_CACHE: dict[str, Any] = {"mtime_ns": -1, "size": -1, "data": None}


def _copy_state(data: dict[str, Any]) -> dict[str, Any]:
    out = dict(data)
    if isinstance(out.get("recentFiles"), list):
        out["recentFiles"] = list(out["recentFiles"])
    if isinstance(out.get("convSelections"), dict):
        out["convSelections"] = dict(out["convSelections"])
    return out


def _load_state() -> dict[str, Any]:
    try:
        st = STATE_FILE.stat()
        cached = _STATE_CACHE.get("data")
        if (
            isinstance(cached, dict)
            and _STATE_CACHE["mtime_ns"] == st.st_mtime_ns
            and _STATE_CACHE["size"] == st.st_size
        ):
            return _copy_state(cached)
        data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            _STATE_CACHE["mtime_ns"] = st.st_mtime_ns
            _STATE_CACHE["size"] = st.st_size
            _STATE_CACHE["data"] = data
            return _copy_state(data)
    except OSError:
        _STATE_CACHE["mtime_ns"] = -1
        _STATE_CACHE["size"] = -1
        _STATE_CACHE["data"] = None
    except Exception:
        pass
    return {"recentWorkspace": str(_default_workspace_path()), "recentFiles": [], "language": "auto"}


def _save_state(state: dict[str, Any]) -> None:
    try:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        tmp = STATE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(STATE_FILE)
        try:
            st = STATE_FILE.stat()
            _STATE_CACHE["mtime_ns"] = st.st_mtime_ns
            _STATE_CACHE["size"] = st.st_size
            _STATE_CACHE["data"] = _copy_state(state)
        except OSError:
            _STATE_CACHE["mtime_ns"] = -1
            _STATE_CACHE["size"] = -1
            _STATE_CACHE["data"] = None
    except Exception:
        pass


def _record_recent(workspace: Path | None = None, file_path: Path | None = None) -> None:
    state = _load_state()
    if workspace and workspace.is_dir():
        state["recentWorkspace"] = str(workspace)
    if file_path and file_path.is_file():
        fp = str(file_path)
        recents = [x for x in state.get("recentFiles", []) if isinstance(x, str) and x.lower() != fp.lower()]
        recents.insert(0, fp)
        state["recentFiles"] = recents[:20]
    _save_state(state)


def _record_conv_selection(conversation_id: str, file_path: Path | None, page: int = 1) -> float:
    if not _is_valid_conv_id(conversation_id) or file_path is None or not file_path.is_file():
        return 0.0
    ts = round(time.time(), 3)
    state = _load_state()
    conv_sel = state.get("convSelections")
    if not isinstance(conv_sel, dict):
        conv_sel = {}
    conv_sel[conversation_id] = {
        "path": str(file_path).replace("\\", "/"),
        "page": max(1, int(page or 1)),
        "ts": ts,
    }
    if len(conv_sel) > 40:
        keep = sorted(
            conv_sel.keys(),
            key=lambda k: float(conv_sel[k].get("ts", 0.0)) if isinstance(conv_sel[k], dict) else 0.0,
            reverse=True,
        )[:40]
        conv_sel = {k: conv_sel[k] for k in keep}
    state["convSelections"] = conv_sel
    _save_state(state)
    return ts


def _get_sidebar_width(state: dict[str, Any] | None = None) -> int:
    st = state if isinstance(state, dict) else _load_state()
    raw = st.get("sidebarWidth", 268)
    try:
        val = int(raw)
    except (TypeError, ValueError):
        val = 268
    return max(150, min(760, val))


def _get_conv_sync_info(conversation_id: str) -> dict[str, Any]:
    cid = str(conversation_id or "").strip()
    state = _load_state()
    lang_pref = _get_lang_pref(state)
    if not _is_valid_conv_id(cid):
        return {"ok": True, "transcriptMtimeMs": 0.0, "uploadMtimeMs": 0.0, "selection": None, "language": lang_pref}
    cdir = BRAIN_DIR / cid
    transcript_mtime = 0.0
    tfile = cdir / ".system_generated" / "logs" / "transcript.jsonl"
    try:
        if tfile.is_file():
            transcript_mtime = tfile.stat().st_mtime * 1000.0
    except OSError:
        pass
    upload_mtime = 0.0
    up_dir = cdir / ".user_uploaded"
    try:
        if up_dir.is_dir():
            upload_mtime = up_dir.stat().st_mtime * 1000.0
            for entry in os.scandir(up_dir):
                try:
                    upload_mtime = max(upload_mtime, entry.stat(follow_symlinks=False).st_mtime * 1000.0)
                except OSError:
                    continue
    except OSError:
        pass
    conv_sel = state.get("convSelections")
    sel = conv_sel.get(cid) if isinstance(conv_sel, dict) else None
    selection = sel if isinstance(sel, dict) and sel.get("path") else None
    return {
        "ok": True,
        "transcriptMtimeMs": transcript_mtime,
        "uploadMtimeMs": upload_mtime,
        "selection": selection,
        "language": lang_pref,
    }


def _format_size(num_bytes: int) -> str:
    n = float(max(0, num_bytes))
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024 or unit == "GB":
            return f"{int(n)} B" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return f"{num_bytes} B"


def _normalize_local_path(raw: str, base_dir: Path | None = None) -> Path | None:
    text = str(raw or "").strip().strip('"').strip("'")
    if not text:
        return None
    if text.lower().startswith("file://"):
        parsed = urlparse(text)
        decoded = unquote(parsed.path or "")
        if parsed.netloc and parsed.netloc.lower() != "localhost":
            text = f"//{parsed.netloc}{decoded}"
        else:
            if len(decoded) >= 3 and decoded[0] == "/" and decoded[2] == ":":
                decoded = decoded[1:]
            text = decoded
    p = Path(text)
    if not p.is_absolute() and base_dir is not None:
        p = base_dir / p
    try:
        return p.resolve(strict=False)
    except Exception:
        return p


def _resolve_workspace(raw_ws: str = "") -> Path:
    if raw_ws:
        cand = _normalize_local_path(raw_ws)
        if cand and cand.is_dir():
            return cand
    state = _load_state()
    saved = state.get("recentWorkspace", "")
    if saved:
        cand = _normalize_local_path(saved)
        if cand and cand.is_dir():
            return cand
    return _default_workspace_path()


def _should_skip_dir(name: str) -> bool:
    low = name.lower()
    if low in SKIP_DIR_NAMES:
        return True
    if low.startswith("_edge") or (low.startswith(".") and low not in {"."}):
        return True
    return False


_WORKSPACE_SCAN_CACHE: dict[str, tuple[float, int, list[dict[str, Any]]]] = {}


def _scan_docs(workspace: Path, limit: int = MAX_LIST_FILES) -> list[dict[str, Any]]:
    now = time.time()
    cache_key = str(workspace).lower()
    cached = _WORKSPACE_SCAN_CACHE.get(cache_key)
    if cached is not None and (now - cached[0]) < 15.0 and cached[1] >= limit:
        return cached[2][:limit]
    found: list[tuple[float, dict[str, Any]]] = []
    if not workspace.is_dir():
        return []

    def _walk(current: Path, depth: int) -> None:
        if depth > MAX_LIST_DEPTH:
            return
        try:
            entries = list(os.scandir(current))
        except OSError:
            return
        for entry in entries:
            try:
                if entry.is_dir(follow_symlinks=False):
                    if _should_skip_dir(entry.name):
                        continue
                    _walk(Path(entry.path), depth + 1)
                elif entry.is_file(follow_symlinks=False):
                    name = entry.name
                    ext = os.path.splitext(name)[1].lower()
                    if ext not in SUPPORTED_EXTS:
                        continue
                    st = entry.stat(follow_symlinks=False)
                    full_str = entry.path.replace("\\", "/")
                    if name.lower() == "app.html":
                        try:
                            if Path(entry.path).resolve(strict=False) == APP_HTML_RESOLVED:
                                continue
                        except Exception:
                            pass
                    if full_str_prefix_match := full_str[:ws_prefix_len].lower() == ws_prefix_low:
                        rel = full_str[ws_prefix_len:]
                    else:
                        try:
                            rel = str(Path(entry.path).relative_to(workspace)).replace("\\", "/")
                        except ValueError:
                            rel = full_str
                    found.append(
                        (
                            st.st_mtime,
                            {
                                "name": name,
                                "path": full_str,
                                "relPath": rel,
                                "ext": ext.lstrip("."),
                                "size": st.st_size,
                                "sizeText": _format_size(st.st_size),
                                "mtime": datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M"),
                            },
                        )
                    )
            except OSError:
                continue

    ws_str = str(workspace).replace("\\", "/").rstrip("/")
    ws_prefix = ws_str + "/"
    ws_prefix_low = ws_prefix.lower()
    ws_prefix_len = len(ws_prefix)
    _walk(workspace, 0)
    found.sort(key=lambda item: item[0], reverse=True)
    result = [item[1] for item in found[:limit]]
    if len(_WORKSPACE_SCAN_CACHE) > 8:
        _WORKSPACE_SCAN_CACHE.clear()
    _WORKSPACE_SCAN_CACHE[cache_key] = (now, limit, result)
    return result


_VALID_CONV_ID_CACHE: dict[str, bool] = {}
_CONV_LIST_CACHE: dict[str, Any] = {"ts": 0.0, "key": None, "data": []}


def _is_valid_conv_id(cid: str) -> bool:
    if not cid or not isinstance(cid, str) or not CONV_ID_RE.match(cid):
        return False
    cached = _VALID_CONV_ID_CACHE.get(cid)
    if cached is not None:
        return cached
    cand = BRAIN_DIR / cid
    try:
        if not os.path.islink(cand):
            ok = True
        else:
            rp = cand.resolve()
            ok = rp != BRAIN_DIR_RESOLVED and BRAIN_DIR_RESOLVED in rp.parents
    except Exception:
        ok = False
    if len(_VALID_CONV_ID_CACHE) >= 512:
        _VALID_CONV_ID_CACHE.clear()
    _VALID_CONV_ID_CACHE[cid] = ok
    return ok


_APP_HTML_CACHE: dict[str, Any] = {"mtime": -1.0, "text": ""}
_MERMAID_JS_CACHE: dict[str, Any] = {"mtime": -1.0, "text": ""}
_LS_CONV_CACHE: dict[str, Any] = {"ts": 0.0, "data": {}}
_TITLE_CACHE: OrderedDict[tuple[str, int, int], tuple[str, bool]] = OrderedDict()
_CONV_SCAN_CACHE: OrderedDict[tuple[Any, ...], list[dict[str, Any]]] = OrderedDict()
_FILE_HASH_CACHE: OrderedDict[tuple[str, int, int], str] = OrderedDict()
_FAST_SKIP_TYPE_MARKERS = ('"type":"GENERIC"', '"type": "GENERIC"', '"type":"SYSTEM_MESSAGE"', '"type": "SYSTEM_MESSAGE"')


def _normalize_ls_addr(addr: str) -> str:
    raw = str(addr or "").strip()
    if raw == "localhost":
        return "127.0.0.1"
    if raw.lower().startswith("localhost:"):
        return "127.0.0.1:" + raw.split(":", 1)[1]
    return raw


def _fetch_ls_conversations(limit: int = 40) -> dict[str, dict[str, Any]]:
    now = time.time()
    if now - float(_LS_CONV_CACHE["ts"]) < 30.0 and isinstance(_LS_CONV_CACHE["data"], dict):
        return _LS_CONV_CACHE["data"]
    addr = _normalize_ls_addr(os.environ.get("ANTIGRAVITY_LS_ADDRESS", ""))
    if not addr:
        return {}
    token = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
    url = f"http://{addr}/product.v1.ConversationService/ListConversations"
    headers = {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
    }
    if token:
        headers["x-antigravity-csrf-token"] = token
    body = json.dumps({"pageSize": max(1, min(100, limit)), "includeArchived": False}).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    # Bypass local HTTP proxy for localhost Language Server requests.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=0.6) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
        data = json.loads(raw)
        out: dict[str, dict[str, Any]] = {}
        for conv in data.get("conversations", []) or []:
            if not isinstance(conv, dict):
                continue
            cid = str(conv.get("id") or "").strip()
            if not cid:
                continue
            ann = conv.get("annotations") or {}
            st = conv.get("state") or {}
            meta = conv.get("metadata") or {}
            out[cid] = {
                "title": str(ann.get("title") or "").strip(),
                "summary": str(st.get("summary") or "").strip(),
                "updateTime": str(st.get("updateTime") or "").strip(),
                "projectId": str(meta.get("projectId") or "").strip(),
                "parentConversationId": str(meta.get("parentConversationId") or "").strip(),
            }
        _LS_CONV_CACHE["ts"] = now
        _LS_CONV_CACHE["data"] = out
        return out
    except Exception:
        _LS_CONV_CACHE["ts"] = now
        _LS_CONV_CACHE["data"] = {}
        return {}


def _clean_title(text: str, max_len: int = 42) -> str:
    collapsed = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(collapsed) > max_len:
        return collapsed[: max_len - 1].rstrip() + "…"
    return collapsed


def _extract_transcript_title(transcript_file: Path) -> tuple[str, bool]:
    """Return (title, has_user_request_tag)."""
    try:
        st = transcript_file.stat()
    except OSError:
        return "", False
    cache_key = (str(transcript_file).lower(), st.st_mtime_ns, st.st_size)
    cached = _TITLE_CACHE.get(cache_key)
    if cached is not None:
        _TITLE_CACHE.move_to_end(cache_key)
        return cached
    try:
        with transcript_file.open("rb") as f:
            raw = f.read(64 * 1024)
        text = raw.decode("utf-8", errors="replace")
    except OSError:
        return "", False

    fallback_summary_title = ""
    fallback_plain = ""
    has_user_tag = False
    result: tuple[str, bool] | None = None

    for line in text.splitlines():
        line = line.strip()
        if not line or '"USER_INPUT"' not in line:
            continue
        try:
            obj = json.loads(line)
        except Exception:
            continue
        if obj.get("type") != "USER_INPUT":
            continue
        content = str(obj.get("content") or "")
        matches = USER_REQUEST_RE.findall(content)
        if matches:
            has_user_tag = True
            for m in matches:
                cleaned = re.sub(r"\s+", " ", m).strip()
                if not cleaned:
                    continue
                if SLASH_ONLY_RE.match(cleaned) and len(cleaned.split()) == 1:
                    continue
                result = (_clean_title(cleaned), True)
                break
            if result is not None:
                break
        if not fallback_summary_title and "<CONTEXT_SUMMARY>" in content:
            sm = CONTEXT_SUMMARY_USER_RE.search(content)
            if sm:
                for sl in sm.group(1).splitlines():
                    item = re.sub(r"^\s*\d+\.\s*", "", sl).strip()
                    if not item or (SLASH_ONLY_RE.match(item) and len(item.split()) == 1):
                        continue
                    fallback_summary_title = _clean_title(item)
                    break
        if not fallback_plain and content.strip():
            first_line = re.sub(r"<[^>]+>", " ", content).strip()
            if first_line and not (SLASH_ONLY_RE.match(first_line) and len(first_line.split()) == 1):
                fallback_plain = _clean_title(first_line)

    if result is None:
        if fallback_summary_title:
            result = (fallback_summary_title, True)
        elif has_user_tag:
            result = ("", True)
        else:
            result = (fallback_plain, False)
    _TITLE_CACHE[cache_key] = result
    _TITLE_CACHE.move_to_end(cache_key)
    while len(_TITLE_CACHE) > 128:
        _TITLE_CACHE.popitem(last=False)
    return result


def _list_conversations(limit: int = 30) -> list[dict[str, Any]]:
    ls_map = _fetch_ls_conversations(limit=40)
    try:
        b_st = BRAIN_DIR.stat()
        if not stat_mod.S_ISDIR(b_st.st_mode):
            return []
        b_mtime_ns = b_st.st_mtime_ns
    except OSError:
        return []
    now = time.time()
    cache_key = (b_mtime_ns, int(limit), float(_LS_CONV_CACHE.get("ts", 0.0)))
    if (now - float(_CONV_LIST_CACHE["ts"])) < 3.0 and _CONV_LIST_CACHE["key"] == cache_key:
        return [dict(x) for x in _CONV_LIST_CACHE["data"]]
    candidates: list[tuple[float, Path, Path]] = []
    try:
        entries = list(os.scandir(BRAIN_DIR))
    except OSError:
        return []

    for entry in entries:
        try:
            if not entry.is_dir(follow_symlinks=False):
                continue
            cid = entry.name
            if not _is_valid_conv_id(cid):
                continue
            if cid.lower() == "tempmediastorage":
                continue
            cdir = Path(entry.path)
            tfile = cdir / ".system_generated" / "logs" / "transcript.jsonl"
            has_content = tfile.is_file()
            mtime = 0.0
            if has_content:
                mtime = tfile.stat().st_mtime
            else:
                up = cdir / ".user_uploaded"
                if up.is_dir():
                    for sub in os.scandir(up):
                        has_content = True
                        mtime = max(mtime, sub.stat(follow_symlinks=False).st_mtime)
                if not has_content:
                    for sub in os.scandir(cdir):
                        if sub.is_file(follow_symlinks=False) and not sub.name.startswith("."):
                            has_content = True
                            mtime = max(mtime, sub.stat(follow_symlinks=False).st_mtime)
            if not has_content:
                continue
            candidates.append((mtime, cdir, tfile))
        except OSError:
            continue

    candidates.sort(key=lambda x: x[0], reverse=True)
    top_level: list[dict[str, Any]] = []
    other: list[dict[str, Any]] = []

    for mtime, cdir, tfile in candidates[:60]:
        cid = cdir.name
        ls_info = ls_map.get(cid, {})
        if ls_info.get("parentConversationId"):
            continue
        t_title, has_tag = _extract_transcript_title(tfile)
        ls_title = ls_info.get("title", "")
        ls_summary = ls_info.get("summary", "")
        # Prefer human-readable LS title when clean, otherwise transcript request.
        title = t_title or ls_title or ls_summary or cid[:8]
        if ls_title and t_title and len(ls_title) <= 42 and all(ord(c) < 128 or c.isprintable() for c in ls_title):
            # Keep Chinese transcript request if LS title is empty or mojibake
            if any("\u4e00" <= ch <= "\u9fff" for ch in ls_title) or not any("\u4e00" <= ch <= "\u9fff" for ch in t_title):
                title = _clean_title(ls_title)
        item = {
            "id": cid,
            "title": title,
            "mtime": datetime.fromtimestamp(mtime).strftime("%Y-%m-%d %H:%M"),
            "mtimeTs": mtime,
        }
        if has_tag or ls_info:
            top_level.append(item)
        else:
            other.append(item)

    merged = top_level if top_level else other
    if len(merged) < limit and top_level and other:
        # Append only if few top-level conversations exist; keep top-level first.
        for item in other:
            if len(merged) >= limit:
                break
            if any(x["id"] == item["id"] for x in merged):
                continue
            merged.append(item)
    result = merged[:limit]
    _CONV_LIST_CACHE["ts"] = now
    _CONV_LIST_CACHE["key"] = cache_key
    _CONV_LIST_CACHE["data"] = [dict(x) for x in result]
    return result


def _unwrap_arg(val: Any) -> Any:
    cur = val
    for _ in range(2):
        if isinstance(cur, str):
            s = cur.strip()
            if s and s[0] in {'"', "{", "["}:
                try:
                    cur = json.loads(s)
                    continue
                except Exception:
                    break
        break
    return cur


def _strip_uri_fragment(raw: str) -> str:
    s = str(raw or "").strip().strip('"').strip("'")
    if not s:
        return ""
    if s.lower().startswith("file://"):
        s = LINE_HASH_RE.sub("", s)
    return s.rstrip(").,;:!?")


def _path_is_internal_skip(p: Path) -> bool:
    for part in p.parts:
        if part in SKIP_CONV_SEGMENTS:
            return True
    return False


def _scan_conversation_docs(
    conversation_id: str,
    workspace: Path | None = None,
    lang: str = "en",
) -> list[dict[str, Any]]:
    if not _is_valid_conv_id(conversation_id):
        return []
    cdir = BRAIN_DIR / conversation_id
    if not cdir.is_dir():
        return []

    eff_lang = "zh-CN" if lang == "zh-CN" else "en"
    tfile = cdir / ".system_generated" / "logs" / "transcript.jsonl"
    t_mtime_ns = 0
    t_size = 0
    try:
        tst = tfile.stat()
        t_mtime_ns = tst.st_mtime_ns
        t_size = tst.st_size
    except OSError:
        pass
    up_mtime_ns = 0
    up_dir = cdir / ".user_uploaded"
    try:
        if up_dir.is_dir():
            up_mtime_ns = up_dir.stat().st_mtime_ns
            for entry in os.scandir(up_dir):
                try:
                    up_mtime_ns = max(up_mtime_ns, entry.stat(follow_symlinks=False).st_mtime_ns)
                except OSError:
                    continue
    except OSError:
        pass
    ws_key = str(workspace.resolve(strict=False)).lower() if workspace is not None else ""
    scan_cache_key = (conversation_id, t_mtime_ns, t_size, up_mtime_ns, ws_key, eff_lang)
    cached_docs = _CONV_SCAN_CACHE.get(scan_cache_key)
    if cached_docs is not None:
        _CONV_SCAN_CACHE.move_to_end(scan_cache_key)
        return [dict(x) for x in cached_docs]

    role_map = ROLE_LABELS[eff_lang]
    records: dict[str, dict[str, Any]] = {}
    norm_cache: dict[tuple[str, bool], Path | None] = {}
    stat_cache: dict[str, os.stat_result | None] = {}

    ws_resolved: Path | None = None
    if workspace is not None:
        try:
            ws_resolved = workspace.resolve(strict=False)
        except Exception:
            ws_resolved = workspace
    try:
        builtin_dir: Path | None = (APP_DATA_DIR / "builtin").resolve(strict=False)
    except Exception:
        builtin_dir = None
    try:
        mcp_dir: Path | None = (APP_DATA_DIR / "mcp").resolve(strict=False)
    except Exception:
        mcp_dir = None
    try:
        plugins_root: Path | None = (Path.home() / ".gemini" / "config" / "plugins").resolve(strict=False)
    except Exception:
        plugins_root = None

    def _cached_file_stat(rp: Path) -> os.stat_result | None:
        skey = str(rp).lower()
        if skey in stat_cache:
            return stat_cache[skey]
        try:
            st = rp.stat()
            val = st if stat_mod.S_ISREG(st.st_mode) else None
        except OSError:
            val = None
        stat_cache[skey] = val
        return val

    def _is_internal_plugin_read(rp: Path, role_key: str) -> bool:
        if role_key != "read":
            return False
        if ws_resolved is not None and (rp == ws_resolved or ws_resolved in rp.parents):
            return False
        if builtin_dir is not None and builtin_dir in rp.parents:
            return True
        if mcp_dir is not None and mcp_dir in rp.parents:
            return True
        if rp.name.lower() in INTERNAL_PLUGIN_DOC_NAMES and plugins_root is not None and plugins_root in rp.parents:
            return True
        return False

    def _record_file(p: Path, priority: int, role_key: str, step: int, already_resolved: bool = False) -> None:
        if already_resolved:
            rp = p
        else:
            try:
                rp = p.resolve(strict=False)
            except Exception:
                rp = p
        if _path_is_internal_skip(rp):
            return
        if rp == APP_HTML_RESOLVED:
            return
        if rp.suffix.lower() not in SUPPORTED_EXTS:
            return
        if _is_internal_plugin_read(rp, role_key):
            return
        key = str(rp).lower()
        existing = records.get(key)
        if existing is not None:
            if priority > existing["rolePriority"]:
                existing["rolePriority"] = priority
                existing["roleKey"] = role_key
            if step > existing["step"]:
                existing["step"] = step
            return
        if _cached_file_stat(rp) is None:
            return
        records[key] = {
            "path": rp,
            "rolePriority": priority,
            "roleKey": role_key,
            "step": step,
        }

    def _record_compiled_sibling(src_path: Path, sib_path: Path, step: int, already_resolved: bool = False) -> None:
        if already_resolved:
            rp_src = src_path
            rp_sib = sib_path
        else:
            try:
                rp_src = src_path.resolve(strict=False)
                rp_sib = sib_path.resolve(strict=False)
            except Exception:
                rp_src = src_path
                rp_sib = sib_path
        if rp_sib == rp_src:
            return
        if rp_sib.suffix.lower() not in SUPPORTED_EXTS:
            return
        st_sib = _cached_file_stat(rp_sib)
        if st_sib is None:
            return
        st_src = _cached_file_stat(rp_src)
        if st_src is not None and st_sib.st_mtime < st_src.st_mtime - 60:
            return
        _record_file(rp_sib, 4, "output", step, already_resolved=True)

    def _add_candidate(
        raw_path: Any,
        priority: int,
        role_key: str,
        step: int,
        base_dir: Path | None = None,
        check_compiled_siblings: bool = False,
        compiled_source_exts: set[str] | None = None,
    ) -> None:
        val = _unwrap_arg(raw_path)
        if not isinstance(val, str):
            return
        cleaned = _strip_uri_fragment(val)
        if not cleaned or cleaned.startswith(("http://", "https://", "sidecar://", "customization://")):
            return
        probe = cleaned.split("?", 1)[0]
        raw_ext = os.path.splitext(probe)[1].lower()
        allowed_sources = compiled_source_exts if compiled_source_exts is not None else COMPILED_SIBLING_SOURCES
        want_self = raw_ext in SUPPORTED_EXTS
        want_sib = bool(check_compiled_siblings and raw_ext in allowed_sources)
        if not want_self and not want_sib:
            return
        nkey = (cleaned, base_dir is not None)
        if nkey in norm_cache:
            p = norm_cache[nkey]
        else:
            p = _normalize_local_path(cleaned, base_dir=base_dir)
            norm_cache[nkey] = p
        if p is None:
            return
        if want_self:
            _record_file(p, priority, role_key, step, already_resolved=True)
        if want_sib:
            for tgt_ext in COMPILED_SIBLING_TARGETS:
                if tgt_ext not in SUPPORTED_EXTS:
                    continue
                sib = p.with_suffix(tgt_ext)
                _record_compiled_sibling(p, sib, step, already_resolved=True)
                if base_dir is not None and not Path(cleaned).is_absolute():
                    sib_ws = (base_dir / Path(cleaned)).with_suffix(tgt_ext)
                    if sib_ws != sib:
                        _record_compiled_sibling(p, sib_ws, step)

    def _scan_dir_uploads(root: Path, depth: int) -> None:
        if depth > 2:
            return
        try:
            entries = list(os.scandir(root))
        except OSError:
            return
        for entry in entries:
            try:
                if entry.name in SKIP_CONV_SEGMENTS:
                    continue
                if entry.is_dir(follow_symlinks=False):
                    _scan_dir_uploads(Path(entry.path), depth + 1)
                elif entry.is_file(follow_symlinks=False):
                    _record_file(Path(entry.path), 3, "upload", 0)
            except OSError:
                continue

    _scan_dir_uploads(cdir, 0)

    tfile = cdir / ".system_generated" / "logs" / "transcript.jsonl"
    if tfile.is_file():
        try:
            with tfile.open("r", encoding="utf-8", errors="replace") as f:
                for line_no, raw_line in enumerate(f, start=1):
                    raw_line = raw_line.strip()
                    if not raw_line:
                        continue
                    if any(mk in raw_line for mk in _FAST_SKIP_TYPE_MARKERS):
                        continue
                    try:
                        obj = json.loads(raw_line)
                    except Exception:
                        continue
                    if not isinstance(obj, dict):
                        continue
                    entry_type = str(obj.get("type") or "")
                    # Ignore tool output / command stdout completely so directory listings never pollute conversation docs.
                    if entry_type == "GENERIC":
                        continue
                    if entry_type == "SYSTEM_MESSAGE":
                        continue
                    step = obj.get("step_index")
                    step_num = int(step) if isinstance(step, (int, float)) else line_no

                    if entry_type == "USER_INPUT":
                        content = str(obj.get("content") or "")
                        for req_body in USER_REQUEST_RE.findall(content):
                            for uri in FILE_URI_RE.findall(req_body):
                                _add_candidate(uri, 1, "mention", step_num, workspace)
                            for wp in WIN_PATH_RE.findall(req_body):
                                _add_candidate(wp, 1, "mention", step_num, workspace)
                            for pp in POSIX_PATH_RE.findall(req_body):
                                _add_candidate(pp, 1, "mention", step_num, workspace)
                        continue

                    tool_calls = obj.get("tool_calls") or []
                    is_model_turn = bool(tool_calls) or entry_type in {
                        "PLANNER_RESPONSE",
                        "EXECUTOR_RESPONSE",
                        "MODEL_RESPONSE",
                    }
                    if not is_model_turn:
                        continue

                    content = str(obj.get("content") or "")
                    if "file://" in content.lower():
                        for uri in FILE_URI_RE.findall(content):
                            _add_candidate(uri, 4, "output", step_num, workspace)

                    if isinstance(tool_calls, list):
                        for tc in tool_calls:
                            if not isinstance(tc, dict):
                                continue
                            name = str(tc.get("name") or "")
                            args = tc.get("args") or {}
                            if not isinstance(args, dict):
                                args = _unwrap_arg(args)
                                if not isinstance(args, dict):
                                    continue
                            if name in {"write_file", "edit_file"}:
                                _add_candidate(
                                    args.get("Path"),
                                    4,
                                    "output",
                                    step_num,
                                    workspace,
                                    check_compiled_siblings=True,
                                    compiled_source_exts=COMPILED_EDIT_SOURCES,
                                )
                            elif name == "read_file":
                                _add_candidate(args.get("Path"), 1, "read", step_num, workspace)
                            elif name == "open_document":
                                _add_candidate(args.get("path"), 2, "preview", step_num, workspace)
                            elif name == "call_mcp_tool":
                                tname = _unwrap_arg(args.get("ToolName"))
                                if tname == "open_document":
                                    mcp_args = _unwrap_arg(args.get("Arguments"))
                                    if isinstance(mcp_args, dict):
                                        _add_candidate(mcp_args.get("path"), 2, "preview", step_num, workspace)
                            elif name == "run_command":
                                cmd = _unwrap_arg(args.get("CommandLine"))
                                if isinstance(cmd, str) and cmd:
                                    for m in QUOTED_STR_RE.finditer(cmd):
                                        tok = (m.group(1) if m.group(1) is not None else m.group(2) or "").strip()
                                        if not tok:
                                            continue
                                        has_sep = "/" in tok or "\\" in tok or tok.lower().startswith("file://") or bool(re.match(r"^[A-Za-z]:", tok))
                                        is_bare_source = (
                                            not has_sep
                                            and len(tok) <= 180
                                            and not any(ch in tok for ch in " \t\r\n=()[]{};,<>|")
                                            and Path(tok).suffix.lower() in COMPILED_SIBLING_SOURCES
                                        )
                                        if has_sep or is_bare_source:
                                            _add_candidate(tok, 1, "read", step_num, workspace, check_compiled_siblings=True)
                                    for wp in WIN_PATH_RE.findall(cmd):
                                        _add_candidate(wp, 1, "read", step_num, workspace, check_compiled_siblings=True)
                                    for pp in POSIX_PATH_RE.findall(cmd):
                                        _add_candidate(pp, 1, "read", step_num, workspace, check_compiled_siblings=True)
        except OSError:
            pass

    items: list[tuple[tuple[int, int, float], dict[str, Any]]] = []
    for rec in records.values():
        rp: Path = rec["path"]
        st = _cached_file_stat(rp)
        if st is None:
            continue
        rel = str(rp).replace("\\", "/")
        if ws_resolved is not None:
            try:
                rel = str(rp.relative_to(ws_resolved)).replace("\\", "/")
            except ValueError:
                pass
        rkey = str(rec["roleKey"])
        item = {
            "name": rp.name,
            "path": str(rp).replace("\\", "/"),
            "relPath": rel,
            "ext": rp.suffix.lower().lstrip("."),
            "size": st.st_size,
            "sizeText": _format_size(st.st_size),
            "mtime": datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M"),
            "roleKey": rkey,
            "role": role_map.get(rkey, rkey),
            "rolePriority": rec["rolePriority"],
            "step": rec["step"],
        }
        items.append(((-rec["rolePriority"], -rec["step"], -st.st_mtime), item))

    items.sort(key=lambda x: x[0])
    result = [x[1] for x in items]
    _CONV_SCAN_CACHE[scan_cache_key] = result
    _CONV_SCAN_CACHE.move_to_end(scan_cache_key)
    while len(_CONV_SCAN_CACHE) > 16:
        _CONV_SCAN_CACHE.popitem(last=False)
    return [dict(x) for x in result]


def _resolve_scope_and_conv(scope: str, conversation_id: str, convs: list[dict[str, Any]]) -> tuple[str, str]:
    req_scope = str(scope or "").strip().lower()
    req_cid = str(conversation_id or "").strip()
    valid_cid = req_cid if _is_valid_conv_id(req_cid) else ""
    fallback_cid = convs[0]["id"] if convs else ""
    if req_scope == "workspace":
        return "workspace", valid_cid or fallback_cid
    eff_cid = valid_cid or fallback_cid
    if eff_cid:
        return "conversation", eff_cid
    return "workspace", ""


def _put_blob_cache(
    blob_key: str,
    name: str,
    data: bytes,
    local_path: Path | None = None,
    matched_cid: str = "",
) -> None:
    key = str(blob_key or "").strip()
    if not key:
        return
    _BLOB_CACHE[key] = {
        "name": Path(name).name or "Untitled",
        "data": data,
        "localPath": local_path,
        "matchedCid": matched_cid,
        "ts": time.time(),
    }
    _BLOB_CACHE.move_to_end(key)
    while len(_BLOB_CACHE) > MAX_BLOB_CACHE_ITEMS:
        _BLOB_CACHE.popitem(last=False)
    total = sum(len(v["data"]) for v in _BLOB_CACHE.values())
    while len(_BLOB_CACHE) > 1 and total > MAX_BLOB_CACHE_TOTAL_BYTES:
        _, evicted = _BLOB_CACHE.popitem(last=False)
        total -= len(evicted["data"])


def _get_blob_cache(blob_key: str) -> dict[str, Any] | None:
    key = str(blob_key or "").strip()
    if not key:
        return None
    entry = _BLOB_CACHE.get(key)
    if entry is None:
        return None
    _BLOB_CACHE.move_to_end(key)
    return entry


def _resolve_matching_local_file(
    name: str,
    raw_bytes: bytes | None = None,
    size_hint: int = -1,
    head_bytes: bytes | None = None,
    workspace: Path | None = None,
    convs: list[dict[str, Any]] | None = None,
) -> tuple[Path | None, str]:
    target_name = Path(str(name or "")).name.lower()
    if not target_name or Path(target_name).suffix.lower() not in SUPPORTED_EXTS:
        return None, ""
    exp_size = len(raw_bytes) if raw_bytes is not None else int(size_hint if size_hint is not None else -1)
    exp_head = raw_bytes[:4096] if raw_bytes is not None else head_bytes

    candidates: list[tuple[Path, str]] = []
    seen: set[str] = set()

    def _add(p: Path | None, cid: str) -> None:
        if p is None:
            return
        try:
            rp = p.resolve(strict=False)
        except Exception:
            rp = p
        if rp.name.lower() != target_name:
            return
        k = str(rp).lower()
        if k in seen:
            return
        seen.add(k)
        candidates.append((rp, cid))

    def _check_match(cand: Path, owning_cid: str) -> tuple[Path | None, str]:
        try:
            if not cand.is_file():
                return None, ""
            st = cand.stat()
            if exp_size >= 0 and st.st_size != exp_size:
                return None, ""
            if exp_head is not None:
                with cand.open("rb") as f:
                    actual = f.read(len(exp_head))
                if actual != exp_head:
                    return None, ""
            return cand, owning_cid
        except OSError:
            return None, ""

    # Fast path 1: recentFiles (O(1) per file, no directory walk or transcript scan)
    state = _load_state()
    for rf in state.get("recentFiles", []) or []:
        if isinstance(rf, str):
            _add(_normalize_local_path(rf), "")
    for cand, owning_cid in candidates:
        hit = _check_match(cand, owning_cid)
        if hit[0] is not None:
            return hit

    # Fast path 2: workspace scan (bounded)
    if workspace is not None and workspace.is_dir():
        for item in _scan_docs(workspace):
            if str(item.get("name") or "").lower() == target_name:
                _add(_normalize_local_path(str(item.get("path") or "")), "")
        for cand, owning_cid in candidates:
            hit = _check_match(cand, owning_cid)
            if hit[0] is not None:
                return hit

    # Fallback: scan recent conversations (wider window when inline host read failed with size_hint < 0)
    conv_limit = 10 if exp_size < 0 else 3
    conv_list = convs if isinstance(convs, list) else []
    for c in conv_list[:conv_limit]:
        cid = str(c.get("id") or "") if isinstance(c, dict) else ""
        if not cid:
            continue
        for item in _scan_conversation_docs(cid, workspace):
            if str(item.get("name") or "").lower() == target_name:
                _add(_normalize_local_path(str(item.get("path") or "")), cid)
        for cand, owning_cid in candidates:
            hit = _check_match(cand, owning_cid)
            if hit[0] is not None:
                return hit
    return None, ""


def _bytes_meta(name: str, size: int, local_path: Path | None = None, lang: str = "en") -> dict[str, Any]:
    if local_path is not None:
        try:
            if local_path.is_file():
                return _file_meta(local_path)
        except OSError:
            pass
    clean_name = Path(str(name or "")).name or _tr(lang, "未命名文件", "Untitled")
    return {
        "name": clean_name,
        "path": "",
        "ext": Path(clean_name).suffix.lower().lstrip("."),
        "size": max(0, int(size)),
        "sizeText": _format_size(size),
        "mtime": "",
    }


def _file_meta(p: Path) -> dict[str, Any]:
    st = p.stat()
    return {
        "name": p.name,
        "path": str(p).replace("\\", "/"),
        "ext": p.suffix.lower().lstrip("."),
        "size": st.st_size,
        "sizeText": _format_size(st.st_size),
        "mtime": datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M"),
    }


MAX_PDF_CACHE_DOCS = 3
MAX_PDF_CACHE_BYTES = 40 * 1024 * 1024
MAX_PDF_SINGLE_CACHE_BYTES = 25 * 1024 * 1024
MAX_PDF_PREFETCH_BYTES = 1_200_000
_PDF_MEM_CACHE: OrderedDict[tuple[Any, ...], dict[str, Any]] = OrderedDict()
_PDF_CACHE_LOCK = threading.RLock()


MAX_PREVIEW_IMAGE_PIXELS = 4_200_000
MAX_PREVIEW_IMAGE_DIM = 6000.0


def _compute_image_preview_scale(w: float, h: float) -> float:
    ww = max(float(w or 0.0), 1.0)
    hh = max(float(h or 0.0), 1.0)
    dim_scale = min(1.0, MAX_PREVIEW_IMAGE_DIM / max(ww, hh))
    area_scale = min(1.0, (MAX_PREVIEW_IMAGE_PIXELS / max(ww * hh, 1.0)) ** 0.5)
    return min(dim_scale, area_scale)


def _fast_png_from_pixmap(pix: Any, level: int = 1) -> bytes:
    n = int(getattr(pix, "n", 0) or 0)
    if n not in (1, 3, 4):
        return pix.tobytes("png")
    w = int(pix.width)
    h = int(pix.height)
    stride = w * n
    step = stride + 1
    samples = memoryview(pix.samples)
    raw = bytearray(step * h)
    mv = memoryview(raw)
    for y in range(h):
        base = y * step
        raw[base] = 0
        mv[base + 1 : base + step] = samples[y * stride : (y + 1) * stride]
    comp = zlib.compress(raw, level)
    ctype = 2 if n == 3 else (6 if n == 4 else 0)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, ctype, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", len(ihdr)) + b"IHDR" + ihdr + struct.pack(">I", zlib.crc32(b"IHDR" + ihdr) & 0xFFFFFFFF)
        + struct.pack(">I", len(comp)) + b"IDAT" + comp + struct.pack(">I", zlib.crc32(b"IDAT" + comp) & 0xFFFFFFFF)
        + b"\x00\x00\x00\x00IEND\xaeB`\x82"
    )


def _pixmap_to_data_url(pix: Any) -> tuple[str, int]:
    try:
        png_bytes = _fast_png_from_pixmap(pix, level=1)
    except Exception:
        png_bytes = pix.tobytes("png")
    if len(png_bytes) > 320_000:
        try:
            jpg_bytes = pix.tobytes("jpeg", jpg_quality=88)
            if 0 < len(jpg_bytes) < len(png_bytes) * 0.55:
                b64 = base64.b64encode(jpg_bytes).decode("ascii")
                return f"data:image/jpeg;base64,{b64}", len(jpg_bytes)
        except Exception:
            pass
    b64 = base64.b64encode(png_bytes).decode("ascii")
    return f"data:image/png;base64,{b64}", len(png_bytes)


def _evict_pdf_mem_cache(max_docs: int = MAX_PDF_CACHE_DOCS, max_bytes: int = MAX_PDF_CACHE_BYTES) -> None:
    while len(_PDF_MEM_CACHE) > max_docs:
        _, evicted = _PDF_MEM_CACHE.popitem(last=False)
        try:
            evicted["doc"].close()
        except Exception:
            pass
    total = sum(int(v.get("bytes", 0)) for v in _PDF_MEM_CACHE.values())
    while len(_PDF_MEM_CACHE) > 1 and total > max_bytes:
        _, evicted = _PDF_MEM_CACHE.popitem(last=False)
        total -= int(evicted.get("bytes", 0))
        try:
            evicted["doc"].close()
        except Exception:
            pass


def _with_pdf_doc(
    src_path: Path | None,
    raw_bytes: bytes | None,
    blob_key: str,
    fn: Any,
) -> Any:
    pymupdf = _get_pymupdf()
    with _PDF_CACHE_LOCK:
        cache_key: tuple[Any, ...] | None = None
        doc: Any = None
        temp_doc = False
        if src_path is not None:
            st = src_path.stat()
            if st.st_size <= MAX_PDF_SINGLE_CACHE_BYTES:
                cache_key = ("file", str(src_path).lower(), st.st_mtime_ns, st.st_size)
                entry = _PDF_MEM_CACHE.get(cache_key)
                if entry is not None:
                    _PDF_MEM_CACHE.move_to_end(cache_key)
                    doc = entry["doc"]
                else:
                    # Open from memory stream so Windows never locks the source PDF file.
                    data = raw_bytes if raw_bytes is not None else src_path.read_bytes()
                    doc = pymupdf.open(stream=data, filetype="pdf")
                    _PDF_MEM_CACHE[cache_key] = {"doc": doc, "bytes": len(data)}
                    _PDF_MEM_CACHE.move_to_end(cache_key)
                    _evict_pdf_mem_cache()
            else:
                doc = pymupdf.open(str(src_path))
                temp_doc = True
        elif raw_bytes is not None:
            if blob_key and len(raw_bytes) <= MAX_PDF_SINGLE_CACHE_BYTES:
                cache_key = ("blob", str(blob_key), len(raw_bytes))
                entry = _PDF_MEM_CACHE.get(cache_key)
                if entry is not None:
                    _PDF_MEM_CACHE.move_to_end(cache_key)
                    doc = entry["doc"]
                else:
                    doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
                    _PDF_MEM_CACHE[cache_key] = {"doc": doc, "bytes": len(raw_bytes)}
                    _PDF_MEM_CACHE.move_to_end(cache_key)
                    _evict_pdf_mem_cache()
            else:
                doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
                temp_doc = True
        else:
            raise ValueError("Missing PDF source")

        try:
            return fn(doc)
        finally:
            if temp_doc and doc is not None:
                try:
                    doc.close()
                except Exception:
                    pass


def _partial_preview_meta(file_size: int, unit: str, shown: int = 0, total: int = 0) -> dict[str, Any]:
    sz = max(0, int(file_size or 0))
    return {
        "partialPreview": True,
        "partialPreviewInfo": {
            "fileSize": sz,
            "fileSizeText": _format_size(sz),
            "unit": str(unit or "head"),
            "shownCount": max(0, int(shown or 0)),
            "totalCount": max(0, int(total or 0)),
        },
    }


def _render_pdf_doc(
    doc: Any,
    meta: dict[str, Any],
    page: int = 1,
    zoom: float = 1.5,
    include_toc: bool = True,
    prefetch_extra: int = 0,
    lang: str = "en",
    source_size: int | None = None,
) -> dict[str, Any]:
    clamped_zoom = max(0.5, min(3.0, float(zoom or 1.5)))
    page_count = doc.page_count
    if page_count <= 0:
        raise ValueError(_tr(lang, "PDF 文件不包含任何页面。", "This PDF file contains no pages."))
    eff_size = int(source_size) if source_size is not None else int(meta.get("size") or 0)
    is_partial = eff_size > LARGE_FILE_THRESHOLD_BYTES and page_count > LARGE_PDF_PREVIEW_PAGES
    visible_page_count = LARGE_PDF_PREVIEW_PAGES if is_partial else page_count
    idx = max(0, min(visible_page_count - 1, int(page or 1) - 1))
    pg = doc[idx]
    pymupdf = _get_pymupdf()
    mat = pymupdf.Matrix(clamped_zoom, clamped_zoom)
    pix = pg.get_pixmap(matrix=mat, alpha=False)
    img_url, primary_len = _pixmap_to_data_url(pix)
    text = pg.get_text("text") or ""
    page_sizes = [
        [round(float(doc[i].rect.width), 1), round(float(doc[i].rect.height), 1)]
        for i in range(min(visible_page_count, 500))
    ]
    payload: dict[str, Any] = {
        "kind": "pdf",
        **meta,
        "page": idx + 1,
        "pageCount": visible_page_count,
        "zoom": clamped_zoom,
        "width": pix.width,
        "height": pix.height,
        "imageDataUrl": img_url,
        "pageText": text,
        "pageSizes": page_sizes,
    }
    if is_partial:
        payload["totalPageCount"] = page_count
        payload.update(_partial_preview_meta(eff_size, "pages", shown=visible_page_count, total=page_count))
    if prefetch_extra > 0 and visible_page_count > 1:
        prefetch_pages: list[dict[str, Any]] = []
        used_bytes = primary_len
        end_idx = min(visible_page_count, idx + 1 + max(0, min(4, int(prefetch_extra))))
        for p_idx in range(idx + 1, end_idx):
            if used_bytes >= MAX_PDF_PREFETCH_BYTES:
                break
            p_pix = doc[p_idx].get_pixmap(matrix=mat, alpha=False)
            p_url, p_len = _pixmap_to_data_url(p_pix)
            used_bytes += p_len
            prefetch_pages.append({
                "page": p_idx + 1,
                "width": p_pix.width,
                "height": p_pix.height,
                "imageDataUrl": p_url,
                "renderedZoom": clamped_zoom,
            })
        if prefetch_pages:
            payload["prefetchPages"] = prefetch_pages
    if include_toc:
        raw_toc = doc.get_toc(simple=True) or []
        payload["toc"] = [
            {"level": int(item[0]), "title": str(item[1]), "page": int(item[2])}
            for item in raw_toc[:120]
            if len(item) >= 3 and 1 <= int(item[2]) <= visible_page_count
        ]
    return payload


def _render_pdf_page(
    p: Path,
    page: int = 1,
    zoom: float = 1.5,
    include_toc: bool = True,
    prefetch_extra: int = 0,
    lang: str = "en",
    source_size: int | None = None,
) -> dict[str, Any]:
    meta = _file_meta(p)
    return _with_pdf_doc(
        p,
        None,
        "",
        lambda doc: _render_pdf_doc(
            doc,
            meta,
            page=page,
            zoom=zoom,
            include_toc=include_toc,
            prefetch_extra=prefetch_extra,
            lang=lang,
            source_size=source_size,
        ),
    )


def _render_pdf_bytes(
    raw: bytes,
    meta: dict[str, Any],
    page: int = 1,
    zoom: float = 1.5,
    include_toc: bool = True,
    blob_key: str = "",
    prefetch_extra: int = 0,
    lang: str = "en",
    source_size: int | None = None,
) -> dict[str, Any]:
    return _with_pdf_doc(
        None,
        raw,
        blob_key,
        lambda doc: _render_pdf_doc(
            doc,
            meta,
            page=page,
            zoom=zoom,
            include_toc=include_toc,
            prefetch_extra=prefetch_extra,
            lang=lang,
            source_size=source_size,
        ),
    )


def _search_pdf_doc(doc: Any, query: str, max_hits: int = 120, max_pages: int = 0) -> dict[str, Any]:
    q = str(query or "").strip()
    if not q:
        return {"ok": True, "query": "", "totalMatches": 0, "matchedPages": 0, "truncated": False, "hits": []}
    q_low = q.lower()
    cap = max(1, min(300, int(max_hits or 120)))
    page_limit = min(doc.page_count, int(max_pages)) if (max_pages and int(max_pages) > 0) else doc.page_count
    hits: list[dict[str, Any]] = []
    total_matches = 0
    matched_pages = 0
    truncated = False
    for idx in range(page_limit):
        txt = doc[idx].get_text("text") or ""
        t_low = txt.lower()
        pos = t_low.find(q_low)
        if pos < 0:
            continue
        matched_pages += 1
        cnt = t_low.count(q_low)
        total_matches += cnt
        if len(hits) < cap:
            s_start = max(0, pos - 36)
            s_end = min(len(txt), pos + len(q) + 56)
            snippet = re.sub(r"\s+", " ", txt[s_start:s_end]).strip()
            if s_start > 0:
                snippet = "…" + snippet
            if s_end < len(txt):
                snippet = snippet + "…"
            hits.append({"page": idx + 1, "count": cnt, "snippet": snippet})
        else:
            truncated = True
    return {
        "ok": True,
        "query": q,
        "totalMatches": total_matches,
        "matchedPages": matched_pages,
        "truncated": truncated,
        "hits": hits,
    }


_DOCX_W_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def _extract_docx_text_and_counts_fast(raw: bytes) -> tuple[int, int, str]:
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    body = root.find(f"{_DOCX_W_NS}body")
    if body is None:
        return 0, 0, ""
    w_p = f"{_DOCX_W_NS}p"
    w_tbl = f"{_DOCX_W_NS}tbl"
    w_tr = f"{_DOCX_W_NS}tr"
    w_tc = f"{_DOCX_W_NS}tc"
    w_t = f"{_DOCX_W_NS}t"
    w_tab = f"{_DOCX_W_NS}tab"
    w_br = f"{_DOCX_W_NS}br"

    def _collect_text(node: ET.Element) -> str:
        parts: list[str] = []
        for elem in node.iter():
            tag = elem.tag
            if tag == w_t and elem.text:
                parts.append(elem.text)
            elif tag == w_tab:
                parts.append("\t")
            elif tag == w_br:
                parts.append("\n")
        return "".join(parts)

    para_count = 0
    table_count = 0
    plain_lines: list[str] = []
    total_chars = 0
    for child in body:
        if child.tag == w_p:
            para_count += 1
            if total_chars < 200_000:
                t = _collect_text(child).strip()
                if t:
                    plain_lines.append(t)
                    total_chars += len(t) + 1
        elif child.tag == w_tbl:
            table_count += 1
            if total_chars < 200_000:
                for row in child.findall(w_tr):
                    vals = [_collect_text(cell).replace("\n", " ").strip() for cell in row.findall(w_tc)]
                    if any(vals):
                        line = " | ".join(vals)
                        plain_lines.append(line)
                        total_chars += len(line) + 1
                        if total_chars >= 200_000:
                            break
    return para_count, table_count, "\n".join(plain_lines)[:200_000]


def _extract_pptx_notes_fast(src_path: Path | None, raw_bytes: bytes | None) -> list[str]:
    try:
        zf_ctx = zipfile.ZipFile(io.BytesIO(raw_bytes)) if raw_bytes is not None else zipfile.ZipFile(str(src_path))
    except Exception:
        return []
    try:
        with zf_ctx as zf:
            names = set(zf.namelist())
            if "ppt/presentation.xml" not in names or "ppt/_rels/presentation.xml.rels" not in names:
                return []
            pres_root = ET.fromstring(zf.read("ppt/presentation.xml"))
            rels_root = ET.fromstring(zf.read("ppt/_rels/presentation.xml.rels"))

            def _resolve_zip_target(base_dir: str, target: str) -> str:
                t = str(target or "").replace("\\", "/")
                if t.startswith("/"):
                    norm = t.lstrip("/")
                else:
                    norm = f"{base_dir}/{t}" if base_dir else t
                parts: list[str] = []
                for seg in norm.split("/"):
                    if not seg or seg == ".":
                        continue
                    if seg == "..":
                        if parts:
                            parts.pop()
                    else:
                        parts.append(seg)
                return "/".join(parts)

            rid_to_target: dict[str, str] = {}
            for rel in rels_root:
                rid = rel.attrib.get("Id", "")
                tgt = rel.attrib.get("Target", "")
                if rid and tgt:
                    rid_to_target[rid] = _resolve_zip_target("ppt", tgt)

            slide_paths: list[str] = []
            for elem in pres_root.iter():
                if elem.tag.endswith("}sldId") or elem.tag == "sldId":
                    rid = ""
                    for ak, av in elem.attrib.items():
                        if ak.endswith("}id") or ak == "r:id":
                            rid = av
                            break
                    sp = rid_to_target.get(rid, "")
                    if sp:
                        slide_paths.append(sp)

            if not slide_paths:
                return []

            notes_list: list[str] = []
            for sp in slide_paths:
                base, fname = sp.rsplit("/", 1) if "/" in sp else ("", sp)
                rels_path = f"{base}/_rels/{fname}.rels" if base else f"_rels/{fname}.rels"
                note_text = ""
                if rels_path in names:
                    try:
                        srels = ET.fromstring(zf.read(rels_path))
                        note_path = ""
                        for rel in srels:
                            rtype = rel.attrib.get("Type", "")
                            if rtype.endswith("/notesSlide"):
                                note_path = _resolve_zip_target(base, rel.attrib.get("Target", ""))
                                break
                        if note_path and note_path in names:
                            nroot = ET.fromstring(zf.read(note_path))
                            n_paras: list[str] = []
                            for sp_el in nroot.iter():
                                if not (sp_el.tag.endswith("}sp") or sp_el.tag == "sp"):
                                    continue
                                ph_type = ""
                                for sub in sp_el.iter():
                                    if sub.tag.endswith("}ph") or sub.tag == "ph":
                                        ph_type = sub.attrib.get("type", "").lower()
                                        break
                                if ph_type in {"sldnum", "sldimg", "hdr", "ftr", "dt"}:
                                    continue
                                if ph_type and ph_type != "body":
                                    continue
                                for p_el in sp_el.iter():
                                    if p_el.tag.endswith("}p") or p_el.tag == "p":
                                        t_parts = [
                                            t_el.text for t_el in p_el.iter()
                                            if (t_el.tag.endswith("}t") or t_el.tag == "t") and t_el.text
                                        ]
                                        line = "".join(t_parts).strip()
                                        if line:
                                            n_paras.append(line)
                            note_text = "\n".join(n_paras).strip()
                    except Exception:
                        note_text = ""
                notes_list.append(note_text)
            return notes_list if any(notes_list) else []
    except Exception:
        return []


def _render_docx_bytes(raw: bytes, meta: dict[str, Any], lang: str = "en") -> dict[str, Any]:
    total_img_bytes = 0
    eff_size = int(meta.get("size") or len(raw))
    html_limit = LARGE_DOCX_HTML_LEN if eff_size > LARGE_FILE_THRESHOLD_BYTES else MAX_DOCX_HTML_LEN

    def _convert_image(image: Any) -> dict[str, str]:
        nonlocal total_img_bytes
        if total_img_bytes >= html_limit // 2:
            return {"alt": _tr(lang, "[预览图片配额已满，其余图片已略过]", "[Preview image budget reached; remaining images omitted]")}
        with image.open() as img_stream:
            img_raw = img_stream.read()
        ctype = getattr(image, "content_type", "") or "image/png"
        if not ctype.startswith("image/"):
            return {"alt": _tr(lang, "[不支持的内嵌对象]", "[Unsupported embedded object]")}
        if len(img_raw) > MAX_SINGLE_IMAGE_BYTES or total_img_bytes + len(img_raw) > html_limit // 2:
            return {"alt": _tr(lang, f"[图片过大已略过: {_format_size(len(img_raw))}]", f"[Large image omitted: {_format_size(len(img_raw))}]")}
        total_img_bytes += len(img_raw)
        encoded = base64.b64encode(img_raw).decode("ascii")
        return {"src": f"data:{ctype};base64,{encoded}"}

    mammoth = _get_mammoth()
    result = mammoth.convert_to_html(io.BytesIO(raw), convert_image=mammoth.images.img_element(_convert_image))
    html = result.value or ""
    truncated = False
    if len(html) > html_limit:
        html = html[:html_limit]
        truncated = True

    para_count = 0
    table_count = 0
    plain_text = ""
    try:
        para_count, table_count, plain_text = _extract_docx_text_and_counts_fast(raw)
    except Exception:
        plain_lines: list[str] = []
        try:
            d = _get_docx_document()(io.BytesIO(raw))
            para_count = len(d.paragraphs)
            table_count = len(d.tables)
            for para in d.paragraphs:
                t = para.text.strip()
                if t:
                    plain_lines.append(t)
            for tbl in d.tables:
                for row in tbl.rows:
                    vals = [c.text.replace("\n", " ").strip() for c in row.cells]
                    if any(vals):
                        plain_lines.append(" | ".join(vals))
            plain_text = "\n".join(plain_lines)[:200_000]
        except Exception:
            pass

    warnings = [str(m.message) for m in (result.messages or [])[:10]]
    out: dict[str, Any] = {
        "kind": "docx",
        **meta,
        "html": html,
        "truncated": truncated,
        "plainText": plain_text,
        "paragraphCount": para_count,
        "tableCount": table_count,
        "warnings": warnings,
    }
    if truncated or eff_size > LARGE_FILE_THRESHOLD_BYTES:
        out.update(_partial_preview_meta(eff_size, "head"))
    return out


def _render_docx(p: Path, lang: str = "en") -> dict[str, Any]:
    return _render_docx_bytes(p.read_bytes(), _file_meta(p), lang=lang)


def _col_idx_to_letter(idx: int) -> str:
    n = int(idx) + 1
    out = ""
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _col_letter_to_idx(raw: str) -> int | None:
    s = str(raw or "").strip().upper()
    if not s or len(s) > 3 or not s.isascii() or not s.isalpha():
        return None
    val = 0
    for ch in s:
        val = val * 26 + (ord(ch) - 64)
    idx = val - 1
    return idx if 0 <= idx < MAX_SHEET_COLS else None


def _normalize_column_filters(raw_filters: dict[str, Any] | str | None) -> dict[str, str]:
    obj = _unwrap_arg(raw_filters)
    if not isinstance(obj, dict):
        return {}
    cleaned: dict[str, str] = {}
    for k, v in obj.items():
        ks = str(k or "").strip()
        vs = str(v if v is not None else "").strip()
        if ks and vs:
            cleaned[ks] = vs
    return cleaned


def _resolve_column_filters(
    clean_filters: dict[str, str],
    first_row: list[str],
) -> tuple[list[tuple[int, str]], bool]:
    if not clean_filters:
        return [], False
    header_map: dict[str, int] = {}
    for idx, cell in enumerate(first_row):
        low = str(cell or "").strip().lower()
        if low and low not in header_map:
            header_map[low] = idx

    resolved: list[tuple[int, str]] = []
    has_unmatched_col = False
    for k, val in clean_filters.items():
        ks = k.strip()
        val_low = val.lower()
        if ks.isdigit():
            cidx = int(ks)
            if 0 <= cidx < MAX_SHEET_COLS:
                resolved.append((cidx, val_low))
            else:
                has_unmatched_col = True
        elif ks.lower() in header_map:
            resolved.append((header_map[ks.lower()], val_low))
        else:
            letter_idx = _col_letter_to_idx(ks)
            if letter_idx is not None:
                resolved.append((letter_idx, val_low))
            else:
                has_unmatched_col = True
    return resolved, has_unmatched_col


def _clip_sheet_row(vals: list[str]) -> list[str]:
    return [c if len(c) <= MAX_SHEET_CELL_CHARS else (c[:MAX_SHEET_CELL_CHARS] + "…") for c in vals]


def _stream_filter_rows(
    row_iter: Any,
    meta: dict[str, Any],
    sheets: list[str],
    active_sheet: str,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    scan_limit: int = MAX_SPREADSHEET_SCAN_ROWS,
    source_size: int | None = None,
    preset_scan_truncated: bool = False,
) -> dict[str, Any]:
    clean_query = str(query or "").strip()
    q_low = clean_query.lower()
    clean_filters = _normalize_column_filters(column_filters)
    start = max(0, int(row_offset or 0))
    eff_size = int(source_size) if source_size is not None else int(meta.get("size") or 0)
    is_large_sheet = eff_size > LARGE_FILE_THRESHOLD_BYTES
    eff_limit = min(int(scan_limit or MAX_SPREADSHEET_SCAN_ROWS), LARGE_SHEET_PREVIEW_ROWS) if is_large_sheet else int(scan_limit or MAX_SPREADSHEET_SCAN_ROWS)

    first_row: list[str] = []
    resolved_filters: list[tuple[int, str]] = []
    has_unmatched_col = False

    total_rows = 0
    filtered_rows = 0
    max_cols = 0
    scan_truncated = bool(preset_scan_truncated)

    page_rows: list[list[str]] = []
    page_row_nums: list[int] = []
    tail_buf: deque[tuple[int, list[str]]] = deque(maxlen=CSV_PAGE_ROWS)

    for idx, raw_row in enumerate(row_iter):
        if idx >= eff_limit:
            scan_truncated = True
            break
        vals = ["" if v is None else str(v) for v in raw_row[:MAX_SHEET_COLS]]
        total_rows = idx + 1
        if len(vals) > max_cols:
            max_cols = len(vals)
        if idx == 0:
            first_row = vals
            resolved_filters, has_unmatched_col = _resolve_column_filters(clean_filters, first_row)

        if has_unmatched_col:
            continue
        if q_low and not any(q_low in cell.lower() for cell in vals):
            continue
        if resolved_filters:
            matched_all = True
            for cidx, needle_low in resolved_filters:
                if cidx >= len(vals) or needle_low not in vals[cidx].lower():
                    matched_all = False
                    break
            if not matched_all:
                continue

        match_pos = filtered_rows
        filtered_rows += 1
        clipped = _clip_sheet_row(vals)
        if start <= match_pos < start + CSV_PAGE_ROWS:
            page_rows.append(clipped)
            page_row_nums.append(idx + 1)
        tail_buf.append((idx + 1, clipped))

    clamped_start = start
    if filtered_rows > 0 and start >= filtered_rows:
        clamped_start = max(0, ((filtered_rows - 1) // CSV_PAGE_ROWS) * CSV_PAGE_ROWS)
        tail_len = filtered_rows - clamped_start
        if tail_len <= len(tail_buf):
            tail_list = list(tail_buf)[-tail_len:]
            page_row_nums = [item[0] for item in tail_list]
            page_rows = [item[1] for item in tail_list]
    elif filtered_rows == 0:
        clamped_start = 0

    if filtered_rows == 0:
        if total_rows == 0:
            empty_hint = _tr(lang, "当前工作表没有数据", "This sheet is empty")
        else:
            empty_hint = _tr(
                lang,
                f"未找到匹配行（共 {total_rows} 行）",
                f"No matching rows found (out of {total_rows} rows)",
            )
    else:
        empty_hint = ""

    out: dict[str, Any] = {
        "kind": "spreadsheet",
        **meta,
        "sheets": sheets,
        "activeSheet": active_sheet,
        "rows": page_rows,
        "rowNumbers": page_row_nums,
        "headerRow": _clip_sheet_row(first_row),
        "rowOffset": clamped_start,
        "pageSize": CSV_PAGE_ROWS,
        "totalRows": total_rows,
        "filteredRows": filtered_rows,
        "maxCols": min(max_cols, MAX_SHEET_COLS),
        "activeQuery": clean_query,
        "activeColumnFilters": clean_filters,
        "emptyHint": empty_hint,
        "scanTruncated": scan_truncated,
    }
    if is_large_sheet or (eff_limit < MAX_SPREADSHEET_SCAN_ROWS and scan_truncated):
        out.update(_partial_preview_meta(eff_size, "rows", shown=min(total_rows, eff_limit)))
    return out


def _detect_text_encoding(sample: bytes, is_truncated: bool = False) -> str:
    for enc in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            codecs.getincrementaldecoder(enc)("strict").decode(sample, final=not is_truncated)
            return enc
        except UnicodeDecodeError:
            continue
    return "latin-1"


def _decode_text_bytes(raw_bytes: bytes, is_truncated: bool = False) -> str:
    for enc in ("utf-8-sig", "utf-8", "gb18030", "latin-1"):
        try:
            return codecs.getincrementaldecoder(enc)("strict").decode(raw_bytes, final=not is_truncated)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def _read_delimited_bytes(
    raw_bytes: bytes,
    meta: dict[str, Any],
    delimiter: str,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
) -> dict[str, Any]:
    text = _decode_text_bytes(raw_bytes)
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=delimiter)
    sheet_name = str(meta.get("name") or _tr(lang, "数据", "Data"))
    return _stream_filter_rows(
        reader,
        meta=meta,
        sheets=[sheet_name],
        active_sheet=sheet_name,
        row_offset=row_offset,
        query=query,
        column_filters=column_filters,
        lang=lang,
    )


MAX_SHEET_CACHE_ITEMS = 4
MAX_SHEET_CACHE_ROWS = 50_000
_SHEET_ROW_CACHE: OrderedDict[tuple[Any, ...], dict[str, Any]] = OrderedDict()
_SHEET_CACHE_LOCK = threading.RLock()
_BUILTIN_DATE_NUMFMT_IDS = {14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47}
_DATE_TOKEN_STRIP_RE = re.compile(r'"[^"]*"|\\.|\[[^\]]*\]')


def _get_cached_sheet_rows(key: tuple[Any, ...]) -> dict[str, Any] | None:
    with _SHEET_CACHE_LOCK:
        entry = _SHEET_ROW_CACHE.get(key)
        if entry is not None:
            _SHEET_ROW_CACHE.move_to_end(key)
            return entry
    return None


def _put_cached_sheet_rows(
    key: tuple[Any, ...],
    sheets: list[str],
    active_sheet: str,
    rows: list[list[str]],
    scan_truncated: bool,
) -> None:
    if len(rows) > MAX_SHEET_CACHE_ROWS:
        return
    with _SHEET_CACHE_LOCK:
        _SHEET_ROW_CACHE[key] = {
            "sheets": list(sheets),
            "activeSheet": active_sheet,
            "rows": rows,
            "scanTruncated": bool(scan_truncated),
        }
        _SHEET_ROW_CACHE.move_to_end(key)
        while len(_SHEET_ROW_CACHE) > MAX_SHEET_CACHE_ITEMS:
            _SHEET_ROW_CACHE.popitem(last=False)


def _excel_col_index_from_ref(cell_ref: str) -> int | None:
    if not cell_ref:
        return None
    col = 0
    seen = False
    for ch in cell_ref:
        oc = ord(ch)
        if 65 <= oc <= 90:
            col = col * 26 + (oc - 64)
            seen = True
        elif 97 <= oc <= 122:
            col = col * 26 + (oc - 96)
            seen = True
        else:
            break
    return (col - 1) if seen else None


def _format_excel_serial_date(raw_num: str, date1904: bool) -> str:
    try:
        val = float(raw_num)
    except (TypeError, ValueError):
        return raw_num
    if not (0.0 <= val < 2958466.0):
        return raw_num
    try:
        if date1904:
            dt = datetime(1904, 1, 1) + timedelta(days=val)
        else:
            # Excel 1900 leap-year bug compatibility (matches openpyxl)
            if val < 1.0:
                total_sec = int(round(val * 86400.0))
                hh, rem = divmod(total_sec, 3600)
                mm, ss = divmod(rem, 60)
                return f"{hh:02d}:{mm:02d}:{ss:02d}"
            dt = datetime(1899, 12, 30) + timedelta(days=val)
        if abs(val - round(val)) < 1e-7:
            return dt.strftime("%Y-%m-%d")
        return dt.strftime("%Y-%m-%d %H:%M:%S")
    except Exception:
        return raw_num


def _xml_text_skip_rph(node: ET.Element) -> str:
    parts: list[str] = []

    def _walk(el: ET.Element) -> None:
        tag = el.tag
        if tag.endswith("}rPh") or tag == "rPh":
            return
        if el.text:
            parts.append(el.text)
        for ch in el:
            _walk(ch)
            if ch.tail:
                parts.append(ch.tail)

    _walk(node)
    return "".join(parts)


def _xlsx_parse_date_xf_indices(zf: zipfile.ZipFile, name_set: set[str]) -> set[int]:
    if "xl/styles.xml" not in name_set:
        return set()
    try:
        root = ET.fromstring(zf.read("xl/styles.xml"))
    except Exception:
        return set()
    custom_date_ids: set[int] = set()
    for nf in root.iter():
        if nf.tag.endswith("}numFmt") or nf.tag == "numFmt":
            nid_s = nf.attrib.get("numFmtId", "")
            code = nf.attrib.get("formatCode", "")
            if nid_s.isdigit() and code:
                stripped = _DATE_TOKEN_STRIP_RE.sub("", code).lower()
                if any(tok in stripped for tok in ("y", "m", "d", "h", "s")):
                    custom_date_ids.add(int(nid_s))
    all_date_ids = _BUILTIN_DATE_NUMFMT_IDS | custom_date_ids
    date_xfs: set[int] = set()
    cell_xfs = None
    for el in root:
        if el.tag.endswith("}cellXfs") or el.tag == "cellXfs":
            cell_xfs = el
            break
    if cell_xfs is not None:
        for idx, xf in enumerate(cell_xfs):
            if xf.tag.endswith("}xf") or xf.tag == "xf":
                nid_s = xf.attrib.get("numFmtId", "")
                if nid_s.isdigit() and int(nid_s) in all_date_ids:
                    date_xfs.add(idx)
    return date_xfs


def _read_xlsx_fast_rows(
    zf: zipfile.ZipFile,
    requested_sheet: str,
    row_limit: int,
) -> tuple[list[str], str, list[list[str]], bool] | None:
    """Fast pure-stdlib C-ElementTree XLSX sheet reader; returns None to fall back to openpyxl."""
    try:
        name_set = set(zf.namelist())
        if "xl/workbook.xml" not in name_set or "xl/_rels/workbook.xml.rels" not in name_set:
            return None
        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))

        date1904 = False
        for el in wb_root.iter():
            if el.tag.endswith("}workbookPr") or el.tag == "workbookPr":
                if el.attrib.get("date1904", "").lower() in {"1", "true"}:
                    date1904 = True
                break

        rid_to_target: dict[str, str] = {}
        for rel in rels_root:
            rid = rel.attrib.get("Id", "")
            tgt = rel.attrib.get("Target", "").replace("\\", "/")
            if rid and tgt:
                if tgt.startswith("/"):
                    norm = tgt.lstrip("/")
                else:
                    parts: list[str] = []
                    for seg in f"xl/{tgt}".split("/"):
                        if not seg or seg == ".":
                            continue
                        if seg == "..":
                            if parts:
                                parts.pop()
                        else:
                            parts.append(seg)
                    norm = "/".join(parts)
                rid_to_target[rid] = norm

        sheet_entries: list[tuple[str, str]] = []
        r_ns = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
        for sh in wb_root.iter():
            if sh.tag.endswith("}sheet") or sh.tag == "sheet":
                s_name = sh.attrib.get("name", "")
                rid = sh.attrib.get(f"{r_ns}id") or sh.attrib.get("id") or ""
                if s_name and rid in rid_to_target:
                    sheet_entries.append((s_name, rid_to_target[rid]))
        if not sheet_entries:
            return None

        sheets = [n for n, _ in sheet_entries]
        active_name, target_xml = sheet_entries[0]
        if requested_sheet:
            for s_name, s_tgt in sheet_entries:
                if s_name == requested_sheet:
                    active_name, target_xml = s_name, s_tgt
                    break
        if target_xml not in name_set:
            return None

        date_xfs = _xlsx_parse_date_xf_indices(zf, name_set)
        sst: list[str] = []
        if "xl/sharedStrings.xml" in name_set:
            with zf.open("xl/sharedStrings.xml") as sf:
                for _, elem in ET.iterparse(sf, events=("end",)):
                    if elem.tag.endswith("}si") or elem.tag == "si":
                        sst.append(_xml_text_skip_rph(elem))
                        elem.clear()

        rows: list[list[str]] = []
        scan_truncated = False
        with zf.open(target_xml) as wf:
            cur_row: list[str] = []
            seq_col = 0
            for _, elem in ET.iterparse(wf, events=("end",)):
                tag = elem.tag
                if tag.endswith("}c") or tag == "c":
                    ref = elem.attrib.get("r", "")
                    cidx = _excel_col_index_from_ref(ref)
                    if cidx is None:
                        cidx = seq_col
                    seq_col = cidx + 1
                    if cidx < MAX_SHEET_COLS:
                        t_attr = elem.attrib.get("t", "")
                        val = ""
                        if t_attr == "inlineStr":
                            is_el = None
                            for ch in elem:
                                if ch.tag.endswith("}is") or ch.tag == "is":
                                    is_el = ch
                                    break
                            val = _xml_text_skip_rph(is_el) if is_el is not None else _xml_text_skip_rph(elem)
                        else:
                            v_el = None
                            for ch in elem:
                                if ch.tag.endswith("}v") or ch.tag == "v":
                                    v_el = ch
                                    break
                            if v_el is not None and v_el.text is not None:
                                raw_v = v_el.text
                                if t_attr == "s":
                                    try:
                                        si_idx = int(raw_v)
                                        val = sst[si_idx] if 0 <= si_idx < len(sst) else ""
                                    except ValueError:
                                        val = raw_v
                                elif t_attr == "b":
                                    val = "TRUE" if raw_v == "1" else "FALSE"
                                elif t_attr in ("str", "e"):
                                    val = raw_v
                                else:
                                    s_attr = elem.attrib.get("s", "")
                                    if date_xfs and s_attr.isdigit() and int(s_attr) in date_xfs:
                                        val = _format_excel_serial_date(raw_v, date1904)
                                    else:
                                        val = raw_v
                        if cidx >= len(cur_row):
                            cur_row.extend([""] * (cidx - len(cur_row)))
                            cur_row.append(val)
                        else:
                            cur_row[cidx] = val
                    elem.clear()
                elif tag.endswith("}row") or tag == "row":
                    if len(rows) >= row_limit:
                        scan_truncated = True
                        elem.clear()
                        break
                    rows.append(cur_row)
                    cur_row = []
                    seq_col = 0
                    elem.clear()
        return sheets, active_name, rows, scan_truncated
    except Exception:
        return None


def _read_delimited(
    p: Path,
    delimiter: str,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
) -> dict[str, Any]:
    meta = _file_meta(p)
    st = p.stat()
    eff_limit = LARGE_SHEET_PREVIEW_ROWS if st.st_size > LARGE_FILE_THRESHOLD_BYTES else MAX_SPREADSHEET_SCAN_ROWS
    sheet_name = p.name or _tr(lang, "数据", "Data")
    cache_key = ("csv", str(p).lower(), st.st_mtime_ns, st.st_size, delimiter, eff_limit)
    cached = _get_cached_sheet_rows(cache_key)
    if cached is not None:
        return _stream_filter_rows(
            cached["rows"],
            meta=meta,
            sheets=cached["sheets"],
            active_sheet=cached["activeSheet"],
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            preset_scan_truncated=bool(cached.get("scanTruncated")),
        )
    with p.open("rb") as fb:
        sample = fb.read(65536)
    enc = _detect_text_encoding(sample, is_truncated=(len(sample) == 65536))
    try:
        with p.open("r", encoding=enc, errors="replace", newline="") as ft:
            reader = csv.reader(ft, delimiter=delimiter)
            rows: list[list[str]] = []
            scan_truncated = False
            for idx, raw_row in enumerate(reader):
                if idx >= eff_limit:
                    scan_truncated = True
                    break
                rows.append(["" if v is None else str(v) for v in raw_row[:MAX_SHEET_COLS]])
            _put_cached_sheet_rows(cache_key, [sheet_name], sheet_name, rows, scan_truncated)
            return _stream_filter_rows(
                rows,
                meta=meta,
                sheets=[sheet_name],
                active_sheet=sheet_name,
                row_offset=row_offset,
                query=query,
                column_filters=column_filters,
                lang=lang,
                scan_limit=eff_limit,
                preset_scan_truncated=scan_truncated,
            )
    except UnicodeError:
        return _read_delimited_bytes(
            p.read_bytes(),
            meta,
            delimiter=delimiter,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )


def _read_csv_bytes(
    raw_bytes: bytes,
    meta: dict[str, Any],
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    delimiter: str = ",",
    lang: str = "en",
) -> dict[str, Any]:
    return _read_delimited_bytes(
        raw_bytes,
        meta,
        delimiter=delimiter,
        row_offset=row_offset,
        query=query,
        column_filters=column_filters,
        lang=lang,
    )


def _read_csv(
    p: Path,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    delimiter: str = ",",
    lang: str = "en",
) -> dict[str, Any]:
    return _read_delimited(
        p,
        delimiter=delimiter,
        row_offset=row_offset,
        query=query,
        column_filters=column_filters,
        lang=lang,
    )


def _read_xlsx_bytes(
    raw: bytes,
    meta: dict[str, Any],
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    source_size: int | None = None,
) -> dict[str, Any]:
    eff_size = int(source_size) if source_size is not None else int(meta.get("size") or len(raw))
    eff_limit = LARGE_SHEET_PREVIEW_ROWS if eff_size > LARGE_FILE_THRESHOLD_BYTES else MAX_SPREADSHEET_SCAN_ROWS
    cache_key = ("xlsx_b", _sha256_bytes(raw)[:16], len(raw), str(sheet or ""), eff_limit)
    cached = _get_cached_sheet_rows(cache_key)
    if cached is not None:
        return _stream_filter_rows(
            cached["rows"],
            meta=meta,
            sheets=cached["sheets"],
            active_sheet=cached["activeSheet"],
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=bool(cached.get("scanTruncated")),
        )
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            fast = _read_xlsx_fast_rows(zf, sheet, eff_limit)
    except Exception:
        fast = None
    if fast is not None:
        sheets, active, rows, scan_truncated = fast
        _put_cached_sheet_rows(cache_key, sheets, active, rows, scan_truncated)
        return _stream_filter_rows(
            rows,
            meta=meta,
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=scan_truncated,
        )
    wb = _get_openpyxl().load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError(_tr(lang, "Excel 工作簿不包含任何工作表。", "This Excel workbook contains no sheets."))
        active = sheet if sheet in sheets else sheets[0]
        ws = wb[active]
        rows_fb: list[list[str]] = []
        scan_truncated = False
        for idx, raw_row in enumerate(ws.iter_rows(values_only=True)):
            if idx >= eff_limit:
                scan_truncated = True
                break
            rows_fb.append(["" if v is None else str(v) for v in raw_row[:MAX_SHEET_COLS]])
        _put_cached_sheet_rows(cache_key, sheets, active, rows_fb, scan_truncated)
        return _stream_filter_rows(
            rows_fb,
            meta=meta,
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=scan_truncated,
        )
    finally:
        wb.close()


def _read_xlsx(
    p: Path,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    source_size: int | None = None,
) -> dict[str, Any]:
    meta = _file_meta(p)
    st = p.stat()
    eff_size = int(source_size) if source_size is not None else st.st_size
    eff_limit = LARGE_SHEET_PREVIEW_ROWS if eff_size > LARGE_FILE_THRESHOLD_BYTES else MAX_SPREADSHEET_SCAN_ROWS
    cache_key = ("xlsx", str(p).lower(), st.st_mtime_ns, st.st_size, str(sheet or ""), eff_limit)
    cached = _get_cached_sheet_rows(cache_key)
    if cached is not None:
        return _stream_filter_rows(
            cached["rows"],
            meta=meta,
            sheets=cached["sheets"],
            active_sheet=cached["activeSheet"],
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=bool(cached.get("scanTruncated")),
        )
    try:
        with zipfile.ZipFile(str(p)) as zf:
            fast = _read_xlsx_fast_rows(zf, sheet, eff_limit)
    except Exception:
        fast = None
    if fast is not None:
        sheets, active, rows, scan_truncated = fast
        _put_cached_sheet_rows(cache_key, sheets, active, rows, scan_truncated)
        return _stream_filter_rows(
            rows,
            meta=meta,
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=scan_truncated,
        )
    wb = _get_openpyxl().load_workbook(str(p), read_only=True, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError(_tr(lang, "Excel 工作簿不包含任何工作表。", "This Excel workbook contains no sheets."))
        active = sheet if sheet in sheets else sheets[0]
        ws = wb[active]
        rows_fb: list[list[str]] = []
        scan_truncated = False
        for idx, raw_row in enumerate(ws.iter_rows(values_only=True)):
            if idx >= eff_limit:
                scan_truncated = True
                break
            rows_fb.append(["" if v is None else str(v) for v in raw_row[:MAX_SHEET_COLS]])
        _put_cached_sheet_rows(cache_key, sheets, active, rows_fb, scan_truncated)
        return _stream_filter_rows(
            rows_fb,
            meta=meta,
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            scan_limit=eff_limit,
            source_size=source_size,
            preset_scan_truncated=scan_truncated,
        )
    finally:
        wb.close()


def _render_text_markup_bytes(
    raw: bytes,
    meta: dict[str, Any],
    kind: str,
    max_chars: int,
    lang: str = "en",
) -> dict[str, Any]:
    orig_size = len(raw)
    is_large_head = orig_size > MAX_TEXT_FILE_BYTES
    head_raw = raw[:LARGE_TEXT_HEAD_BYTES] if is_large_head else raw
    text = _decode_text_bytes(head_raw, is_truncated=is_large_head)
    truncated = is_large_head or len(text) > max_chars
    out: dict[str, Any] = {
        "kind": kind,
        **meta,
        "source": text[:max_chars],
        "truncated": truncated,
        "lineCount": text.count("\n") + (1 if text else 0),
    }
    if is_large_head:
        out.update(_partial_preview_meta(max(orig_size, int(meta.get("size") or 0)), "head"))
    return out


def _render_text_markup_file(
    p: Path,
    kind: str,
    max_chars: int,
    lang: str = "en",
) -> dict[str, Any]:
    meta = _file_meta(p)
    st_size = int(meta.get("size") or 0)
    if st_size > MAX_TEXT_FILE_BYTES:
        with p.open("rb") as fb:
            head_raw = fb.read(LARGE_TEXT_HEAD_BYTES)
        text = _decode_text_bytes(head_raw, is_truncated=True)
        out: dict[str, Any] = {
            "kind": kind,
            **meta,
            "source": text[:max_chars],
            "truncated": True,
            "lineCount": text.count("\n") + (1 if text else 0),
        }
        out.update(_partial_preview_meta(st_size, "head"))
        return out
    return _render_text_markup_bytes(p.read_bytes(), meta, kind=kind, max_chars=max_chars, lang=lang)


def _ensure_cache_dir() -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    return CACHE_DIR


def _prune_cache_dir(max_bytes: int = MAX_CACHE_DIR_BYTES) -> None:
    try:
        if not CACHE_DIR.is_dir():
            return
        files: list[tuple[float, int, Path]] = []
        total = 0
        for entry in os.scandir(CACHE_DIR):
            try:
                if entry.is_file(follow_symlinks=False):
                    st = entry.stat(follow_symlinks=False)
                    total += st.st_size
                    files.append((st.st_mtime, st.st_size, Path(entry.path)))
            except OSError:
                continue
        if total <= max_bytes:
            return
        files.sort(key=lambda x: x[0])
        for _, sz, fp in files:
            if total <= max_bytes:
                break
            try:
                fp.unlink(missing_ok=True)
                total -= sz
            except OSError:
                continue
    except Exception:
        pass


def _sha256_bytes(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def _sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


_SOFFICE_CACHE: dict[str, Any] = {"checked": False, "path": ""}
_OFFICE_CONVERTER_CACHE: dict[str, Any] = {"checked": False, "apps": {}, "has_win32com": False, "has_pwsh": False}


def _find_soffice() -> str:
    if _SOFFICE_CACHE["checked"]:
        cached = str(_SOFFICE_CACHE["path"] or "")
        if not cached or Path(cached).is_file():
            return cached
    found = shutil.which("soffice") or shutil.which("libreoffice") or ""
    if not found:
        candidates: list[Path] = []
        if sys.platform == "win32":
            for base in (
                os.environ.get("ProgramFiles", r"C:\Program Files"),
                os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"),
                r"D:\Program Files",
                r"E:\Program Files",
            ):
                if base:
                    candidates.append(Path(base) / "LibreOffice" / "program" / "soffice.exe")
        elif sys.platform == "darwin":
            candidates.append(Path("/Applications/LibreOffice.app/Contents/MacOS/soffice"))
        else:
            candidates.extend([Path("/usr/bin/soffice"), Path("/usr/bin/libreoffice"), Path("/usr/local/bin/soffice")])
        for cand in candidates:
            try:
                if cand.is_file():
                    found = str(cand)
                    break
            except OSError:
                continue
    _SOFFICE_CACHE["checked"] = True
    _SOFFICE_CACHE["path"] = found
    return found


def _detect_win_com_apps() -> dict[str, Any]:
    if _OFFICE_CONVERTER_CACHE["checked"]:
        return _OFFICE_CONVERTER_CACHE
    apps: dict[str, bool] = {}
    has_win32com = False
    has_pwsh = False
    if sys.platform == "win32":
        import importlib.util
        import winreg

        has_win32com = importlib.util.find_spec("win32com") is not None
        has_pwsh = bool(shutil.which("powershell"))
        prog_ids = (
            "Word.Application",
            "Kwps.Application",
            "WPS.Application",
            "PowerPoint.Application",
            "Kwpp.Application",
            "WPP.Application",
            "Excel.Application",
            "Ket.Application",
            "ET.Application",
        )
        for pid in prog_ids:
            try:
                with winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, f"{pid}\\CLSID"):
                    apps[pid] = True
            except OSError:
                apps[pid] = False
    _OFFICE_CONVERTER_CACHE["checked"] = True
    _OFFICE_CONVERTER_CACHE["apps"] = apps
    _OFFICE_CONVERTER_CACHE["has_win32com"] = has_win32com
    _OFFICE_CONVERTER_CACHE["has_pwsh"] = has_pwsh
    return _OFFICE_CONVERTER_CACHE


def _com_candidates_for_ext(ext: str) -> tuple[str, list[tuple[str, str]]]:
    low = str(ext or "").lower()
    if low == ".wps":
        return "word", [("Kwps.Application", "wps"), ("WPS.Application", "wps"), ("Word.Application", "ms_office")]
    if low in WORD_COM_EXTS:
        return "word", [("Word.Application", "ms_office"), ("Kwps.Application", "wps"), ("WPS.Application", "wps")]
    if low == ".dps":
        return "ppt", [("Kwpp.Application", "wps"), ("WPP.Application", "wps"), ("PowerPoint.Application", "ms_office")]
    if low in PPT_COM_EXTS:
        return "ppt", [("PowerPoint.Application", "ms_office"), ("Kwpp.Application", "wps"), ("WPP.Application", "wps")]
    if low == ".et":
        return "excel", [("Ket.Application", "wps"), ("ET.Application", "wps"), ("Excel.Application", "ms_office")]
    if low in EXCEL_COM_EXTS:
        return "excel", [("Excel.Application", "ms_office"), ("Ket.Application", "wps"), ("ET.Application", "wps")]
    return "", []


def _can_convert_office_ext(ext: str) -> bool:
    if _find_soffice():
        return True
    if sys.platform != "win32":
        return False
    info = _detect_win_com_apps()
    if not (info.get("has_win32com") or info.get("has_pwsh")):
        return False
    _, cands = _com_candidates_for_ext(ext)
    apps = info.get("apps") or {}
    return any(apps.get(pid) for pid, _ in cands)


def _file_digest16_cached(p: Path) -> str:
    st = p.stat()
    key = (str(p).lower(), st.st_size, st.st_mtime_ns)
    cached = _FILE_HASH_CACHE.get(key)
    if cached is not None:
        _FILE_HASH_CACHE.move_to_end(key)
        return cached
    digest = _sha256_file(p)[:16]
    _FILE_HASH_CACHE[key] = digest
    _FILE_HASH_CACHE.move_to_end(key)
    while len(_FILE_HASH_CACHE) > 128:
        _FILE_HASH_CACHE.popitem(last=False)
    return digest


def _office_cache_key(src_path: Path | None, raw_bytes: bytes | None) -> tuple[str, int] | None:
    try:
        if raw_bytes is not None:
            if len(raw_bytes) > MAX_COM_CONVERT_BYTES:
                return None
            return _sha256_bytes(raw_bytes)[:16], len(raw_bytes)
        if src_path is not None and src_path.is_file():
            st = src_path.stat()
            if st.st_size > MAX_COM_CONVERT_BYTES:
                return None
            return _file_digest16_cached(src_path), st.st_size
    except OSError:
        return None
    return None


def _office_cache_paths(digest: str, size: int, target_ext: str) -> tuple[Path, Path]:
    cache_dir = _ensure_cache_dir()
    base = cache_dir / f"ofc_{digest}_{size}.{target_ext}"
    meta = cache_dir / f"ofc_{digest}_{size}.{target_ext}.meta.json"
    return base, meta


def _read_cache_via(meta_path: Path, default: str = "libreoffice") -> str:
    try:
        if meta_path.is_file():
            data = json.loads(meta_path.read_text(encoding="utf-8"))
            via = str(data.get("via") or "").strip()
            if via:
                return via
    except Exception:
        pass
    return default


def _lookup_cached_office_file(
    src_path: Path | None,
    raw_bytes: bytes | None,
    ext: str,
    target_ext: str,
) -> tuple[Path | None, str]:
    key = _office_cache_key(src_path, raw_bytes)
    if key is None:
        return None, ""
    digest, size = key
    cached_file, meta_file = _office_cache_paths(digest, size, target_ext)
    try:
        if cached_file.is_file() and cached_file.stat().st_size > 0:
            try:
                os.utime(cached_file, None)
            except OSError:
                pass
            return cached_file, _read_cache_via(meta_file, "libreoffice")
    except OSError:
        pass
    return None, ""


def _office_fallback_payload(
    meta: dict[str, Any],
    ext: str,
    reason: str,
    error_detail: str = "",
    lang: str = "en",
) -> dict[str, Any]:
    target_kind = "spreadsheet" if ext in CONVERT_SHEET_EXTS else "pdf"
    if reason == "no_converter":
        msg = _tr(
            lang,
            f"未检测到本地 LibreOffice、Microsoft Office 或 WPS Office，无法直接在线转换预览 {ext.upper()} 文件。安装上述任一软件后自动启用转换预览，或点击下方按钮用系统默认软件打开。",
            f"Neither LibreOffice, Microsoft Office, nor WPS Office was detected locally, so {ext.upper()} files cannot be converted for preview yet. Install any of them to enable automatic conversion, or open the file with your system default app.",
        )
    else:
        msg = _tr(
            lang,
            f"转换 {ext.upper()} 失败：{error_detail or '未知错误'}。请尝试用系统默认软件打开。",
            f"Failed to convert {ext.upper()}: {error_detail or 'unknown error'}. Please try opening it with your system default app.",
        )
    return {
        "kind": "office_fallback",
        **meta,
        "originalExt": ext.lstrip("."),
        "targetKind": target_kind,
        "reason": reason,
        "message": msg,
        "error": error_detail,
    }


_WIN_PWSH_COM_SCRIPT = r"""
param([string]$Family, [string]$InPath, [string]$OutPath, [string]$CandsJson)
$ErrorActionPreference = 'Stop'
$cands = $CandsJson | ConvertFrom-Json
$errs = @()
foreach ($c in $cands) {
  $progId = $c.progId
  $via = $c.via
  $app = $null
  $doc = $null
  $wasRunning = $false
  $wasVisible = $false
  $hadItems = $false
  $origSec = $null
  $origAlerts = $null
  try {
    try {
      [System.Runtime.InteropServices.Marshal]::GetActiveObject($progId) | Out-Null
      $wasRunning = $true
    } catch { $wasRunning = $false }
    $app = New-Object -ComObject $progId
    try { $wasVisible = [bool]$app.Visible } catch { $wasVisible = $false }
    if ($Family -eq 'word') {
      if (-not $wasRunning -or -not $wasVisible) { try { $app.Visible = $false } catch {} }
      try { $origAlerts = $app.DisplayAlerts; $app.DisplayAlerts = 0 } catch {}
      try { $origSec = $app.AutomationSecurity; $app.AutomationSecurity = 3 } catch {}
      try { $doc = $app.Documents.Open($InPath, $false, $true, $false, '__dv_nopass__') } catch { $doc = $app.Documents.Open($InPath, $false, $true, $false) }
      try { $doc.ExportAsFixedFormat($OutPath, 17) } catch { $doc.SaveAs($OutPath, 17) }
    } elseif ($Family -eq 'ppt') {
      try { $hadItems = ([int]$app.Presentations.Count -gt 0) } catch { $hadItems = $false }
      try { $origAlerts = $app.DisplayAlerts; $app.DisplayAlerts = 1 } catch {}
      try { $origSec = $app.AutomationSecurity; $app.AutomationSecurity = 3 } catch {}
      $doc = $app.Presentations.Open($InPath, -1, 0, 0)
      try { $doc.SaveAs($OutPath, 32) } catch { $doc.ExportAsFixedFormat($OutPath, 2) }
    } elseif ($Family -eq 'excel') {
      if (-not $wasRunning -or -not $wasVisible) { try { $app.Visible = $false } catch {} }
      try { $origAlerts = $app.DisplayAlerts; $app.DisplayAlerts = $false } catch {}
      try { $origSec = $app.AutomationSecurity; $app.AutomationSecurity = 3 } catch {}
      try { $app.AskToUpdateLinks = $false } catch {}
      try { $doc = $app.Workbooks.Open($InPath, 0, $true, [Type]::Missing, '__dv_nopass__') } catch { $doc = $app.Workbooks.Open($InPath, 0, $true) }
      $doc.SaveAs($OutPath, 51)
    }
    if ((Test-Path -LiteralPath $OutPath) -and ((Get-Item -LiteralPath $OutPath).Length -gt 0)) {
      @{ ok = $true; via = $via; progId = $progId } | ConvertTo-Json -Compress
      exit 0
    }
    throw 'Empty output'
  } catch {
    $errs += ("${progId}: " + $_.Exception.Message)
  } finally {
    if ($null -ne $doc) {
      try {
        if ($Family -eq 'ppt') { $doc.Close() }
        elseif ($Family -eq 'excel') { $doc.Close($false) }
        else { $doc.Close(0) }
      } catch {}
    }
    if ($null -ne $app) {
      if ($null -ne $origSec) { try { $app.AutomationSecurity = $origSec } catch {} }
      if ($null -ne $origAlerts) { try { $app.DisplayAlerts = $origAlerts } catch {} }
      try {
        if ($Family -eq 'word' -and -not $wasRunning -and -not $wasVisible -and [int]$app.Documents.Count -eq 0) { $app.Quit(0) }
        elseif ($Family -eq 'ppt' -and -not $wasRunning -and -not $wasVisible -and -not $hadItems -and [int]$app.Presentations.Count -eq 0) { $app.Quit() }
        elseif ($Family -eq 'excel' -and -not $wasRunning -and -not $wasVisible -and [int]$app.Workbooks.Count -eq 0) { $app.Quit() }
      } catch {}
    }
  }
}
@{ ok = $false; error = ($errs -join '; ') } | ConvertTo-Json -Compress
exit 1
"""


_WIN_COM_DAEMON_SCRIPT = r"""
import json, os, queue, sys, threading, time
import pythoncom
import win32com.client

if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

IDLE_TIMEOUT_SEC = 75.0
cached_apps = {}
req_q = queue.Queue()

def _stdin_reader():
    try:
        for line in sys.stdin:
            req_q.put(line)
    except Exception:
        pass
    finally:
        req_q.put(None)

def _quit_cached_app(family, app):
    try:
        if family == "word":
            app.Quit(0)
        elif family == "excel":
            app.Quit()
    except Exception:
        pass

def _cleanup_all():
    for (family, _pid), app in list(cached_apps.items()):
        _quit_cached_app(family, app)
    cached_apps.clear()

def _handle_one(req):
    family = req.get("family", "")
    in_path = os.path.abspath(req.get("in_path", ""))
    out_path = os.path.abspath(req.get("out_path", ""))
    candidates = req.get("candidates", [])
    errors = []

    for prog_id, via in candidates:
        app = None
        doc = None
        is_cached = False
        used_dispatch_ex = False
        was_running = False
        was_visible = False
        had_items = False
        orig_sec = None
        orig_alerts = None
        drop_cached = False
        try:
            if family in ("word", "excel"):
                ckey = (family, prog_id)
                existing = cached_apps.get(ckey)
                if existing is not None:
                    try:
                        _ = int(existing.Documents.Count) if family == "word" else int(existing.Workbooks.Count)
                        app = existing
                        is_cached = True
                        used_dispatch_ex = True
                    except Exception:
                        cached_apps.pop(ckey, None)
                        _quit_cached_app(family, existing)
                if app is None:
                    try:
                        app = win32com.client.DispatchEx(prog_id)
                        used_dispatch_ex = True
                        cached_apps[ckey] = app
                        is_cached = True
                    except Exception:
                        try:
                            win32com.client.GetActiveObject(prog_id)
                            was_running = True
                        except Exception:
                            was_running = False
                        app = win32com.client.Dispatch(prog_id)
                try:
                    was_visible = bool(app.Visible)
                except Exception:
                    was_visible = False
                if used_dispatch_ex or not was_visible:
                    try:
                        app.Visible = False
                    except Exception:
                        pass
                try:
                    orig_alerts = app.DisplayAlerts
                    app.DisplayAlerts = 0 if family == "word" else False
                except Exception:
                    pass
                try:
                    orig_sec = app.AutomationSecurity
                    app.AutomationSecurity = 3
                except Exception:
                    pass

                if family == "word":
                    try:
                        doc = app.Documents.Open(in_path, False, True, False, "__dv_nopass__")
                    except Exception:
                        doc = app.Documents.Open(in_path, False, True, False)
                    exported = False
                    last_err = None
                    for fn in (
                        lambda: doc.ExportAsFixedFormat(out_path, 17),
                        lambda: doc.SaveAs2(out_path, 17),
                        lambda: doc.SaveAs(out_path, 17),
                    ):
                        try:
                            fn()
                            if os.path.isfile(out_path) and os.path.getsize(out_path) > 0:
                                exported = True
                                break
                        except Exception as e:
                            last_err = e
                    if not exported:
                        raise RuntimeError(str(last_err or "Word PDF export produced empty output"))
                else:
                    try:
                        app.AskToUpdateLinks = False
                    except Exception:
                        pass
                    try:
                        doc = app.Workbooks.Open(in_path, 0, True, None, "__dv_nopass__")
                    except Exception:
                        doc = app.Workbooks.Open(in_path, 0, True)
                    doc.SaveAs(out_path, 51)
                    if not (os.path.isfile(out_path) and os.path.getsize(out_path) > 0):
                        raise RuntimeError("Excel XLSX export produced empty output")
            elif family == "ppt":
                # Never keep the single-instance PowerPoint COM server alive across requests.
                try:
                    win32com.client.GetActiveObject(prog_id)
                    was_running = True
                except Exception:
                    was_running = False
                app = win32com.client.Dispatch(prog_id)
                try:
                    was_visible = bool(app.Visible)
                except Exception:
                    was_visible = False
                try:
                    had_items = int(app.Presentations.Count) > 0
                except Exception:
                    had_items = False
                try:
                    orig_alerts = app.DisplayAlerts
                    app.DisplayAlerts = 1
                except Exception:
                    pass
                try:
                    orig_sec = app.AutomationSecurity
                    app.AutomationSecurity = 3
                except Exception:
                    pass
                doc = app.Presentations.Open(in_path, -1, 0, 0)
                exported = False
                last_err = None
                for fn in (
                    lambda: doc.SaveAs(out_path, 32),
                    lambda: doc.ExportAsFixedFormat(out_path, 2),
                ):
                    try:
                        fn()
                        if os.path.isfile(out_path) and os.path.getsize(out_path) > 0:
                            exported = True
                            break
                    except Exception as e:
                        last_err = e
                if not exported:
                    raise RuntimeError(str(last_err or "PowerPoint PDF export produced empty output"))
            else:
                raise RuntimeError(f"Unsupported family: {family}")

            return {"ok": True, "via": via, "progId": prog_id}
        except Exception as exc:
            errors.append(f"{prog_id}: {str(exc)[:180]}")
            if is_cached:
                drop_cached = True
        finally:
            if doc is not None:
                try:
                    if family == "ppt":
                        doc.Close()
                    else:
                        doc.Close(False if family == "excel" else 0)
                except Exception:
                    pass
            if app is not None:
                try:
                    if orig_sec is not None:
                        app.AutomationSecurity = orig_sec
                except Exception:
                    pass
                try:
                    if orig_alerts is not None:
                        app.DisplayAlerts = orig_alerts
                except Exception:
                    pass
                if drop_cached and family in ("word", "excel"):
                    cached_apps.pop((family, prog_id), None)
                    _quit_cached_app(family, app)
                elif not is_cached:
                    try:
                        if family == "word":
                            cnt = int(app.Documents.Count)
                            if used_dispatch_ex or (not was_running and not was_visible and cnt == 0):
                                app.Quit(0)
                        elif family == "ppt":
                            cnt = int(app.Presentations.Count)
                            if not was_running and not was_visible and not had_items and cnt == 0:
                                app.Quit()
                        elif family == "excel":
                            cnt = int(app.Workbooks.Count)
                            if used_dispatch_ex or (not was_running and not was_visible and cnt == 0):
                                app.Quit()
                    except Exception:
                        pass

    return {"ok": False, "error": "; ".join(errors) or "No COM converter succeeded"}

pythoncom.CoInitialize()
reader = threading.Thread(target=_stdin_reader, daemon=True)
reader.start()
last_used = time.monotonic()
try:
    while True:
        try:
            raw = req_q.get(timeout=5.0)
        except queue.Empty:
            if (time.monotonic() - last_used) > IDLE_TIMEOUT_SEC:
                break
            continue
        if raw is None:
            break
        line = raw.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            res = _handle_one(req)
        except Exception as exc:
            res = {"ok": False, "error": str(exc)[:300]}
        res["id"] = req_id
        sys.stdout.write(json.dumps(res, ensure_ascii=False) + "\n")
        sys.stdout.flush()
        last_used = time.monotonic()
finally:
    _cleanup_all()
    try:
        pythoncom.CoUninitialize()
    except Exception:
        pass
"""


class _WarmComPool:
    """Thread-safe manager for a persistent isolated win32com daemon subprocess."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._proc: subprocess.Popen[str] | None = None
        self._next_id = 1

    def _kill_unlocked(self) -> None:
        proc = self._proc
        self._proc = None
        if proc is None:
            return
        try:
            if proc.stdin:
                proc.stdin.close()
        except Exception:
            pass
        try:
            proc.kill()
            proc.wait(timeout=2.0)
        except Exception:
            pass

    def _ensure_proc_unlocked(self) -> subprocess.Popen[str]:
        if self._proc is not None and self._proc.poll() is None:
            return self._proc
        kwargs: dict[str, Any] = {
            "stdin": subprocess.PIPE,
            "stdout": subprocess.PIPE,
            "stderr": subprocess.DEVNULL,
            "text": True,
            "encoding": "utf-8",
            "bufsize": 1,
            "env": {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"},
        }
        if sys.platform == "win32":
            kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self._proc = subprocess.Popen([sys.executable, "-c", _WIN_COM_DAEMON_SCRIPT], **kwargs)
        return self._proc

    def convert(
        self,
        family: str,
        in_file: Path,
        out_file: Path,
        candidates: list[tuple[str, str]],
        timeout_sec: int = OFFICE_COM_TIMEOUT_SEC,
    ) -> tuple[bool, str, str]:
        with self._lock:
            try:
                proc = self._ensure_proc_unlocked()
            except Exception as exc:
                return False, "", str(exc)[:400]
            req_id = self._next_id
            self._next_id += 1
            payload = json.dumps({
                "id": req_id,
                "family": family,
                "in_path": str(in_file),
                "out_path": str(out_file),
                "candidates": candidates,
            }, ensure_ascii=False)
            try:
                assert proc.stdin is not None and proc.stdout is not None
                proc.stdin.write(payload + "\n")
                proc.stdin.flush()
            except Exception as exc:
                self._kill_unlocked()
                return False, "", f"COM daemon write failed: {str(exc)[:200]}"

            result_box: dict[str, Any] = {}

            def _read_resp() -> None:
                try:
                    assert proc.stdout is not None
                    while True:
                        ln = proc.stdout.readline()
                        if not ln:
                            result_box["eof"] = True
                            return
                        ln = ln.strip()
                        if ln.startswith("{") and ln.endswith("}"):
                            try:
                                parsed = json.loads(ln)
                                if parsed.get("id") == req_id:
                                    result_box["msg"] = parsed
                                    return
                            except Exception:
                                continue
                except Exception as exc:
                    result_box["err"] = str(exc)

            reader = threading.Thread(target=_read_resp, daemon=True)
            reader.start()
            reader.join(timeout=timeout_sec)
            if reader.is_alive():
                self._kill_unlocked()
                return False, "", f"Office/WPS COM conversion timed out after {timeout_sec}s"
            msg = result_box.get("msg")
            if not isinstance(msg, dict):
                self._kill_unlocked()
                err = str(result_box.get("err") or "COM daemon exited unexpectedly")[:300]
                return False, "", err
            if msg.get("ok") and out_file.is_file() and out_file.stat().st_size > 0:
                return True, str(msg.get("via") or "ms_office"), ""
            return False, "", str(msg.get("error") or "COM conversion failed")[:400]

    def shutdown(self) -> None:
        with self._lock:
            proc = self._proc
            self._proc = None
            if proc is None:
                return
            try:
                if proc.stdin:
                    proc.stdin.close()
            except Exception:
                pass
            try:
                proc.wait(timeout=3.0)
            except Exception:
                try:
                    proc.kill()
                    proc.wait(timeout=1.5)
                except Exception:
                    pass


_WARM_COM_POOL = _WarmComPool()
atexit.register(_WARM_COM_POOL.shutdown)


def _convert_with_windows_com(
    in_file: Path,
    out_file: Path,
    ext: str,
) -> tuple[bool, str, str]:
    """Return (ok, via_tag, error_detail). Always runs in an isolated subprocess."""
    if sys.platform != "win32":
        return False, "", "Not Windows"
    info = _detect_win_com_apps()
    family, raw_cands = _com_candidates_for_ext(ext)
    apps = info.get("apps") or {}
    filtered = [(pid, via) for pid, via in raw_cands if apps.get(pid)]
    if not family or not filtered:
        return False, "", "No Office/WPS COM server registered"

    try:
        if info.get("has_win32com"):
            return _WARM_COM_POOL.convert(family, in_file, out_file, filtered, timeout_sec=OFFICE_COM_TIMEOUT_SEC)
        elif info.get("has_pwsh"):
            kwargs: dict[str, Any] = {
                "stdout": subprocess.PIPE,
                "stderr": subprocess.PIPE,
                "timeout": OFFICE_COM_TIMEOUT_SEC,
                "check": False,
                "creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0),
            }
            cands_json = json.dumps([{"progId": pid, "via": via} for pid, via in filtered])
            cmd = [
                "powershell",
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                _WIN_PWSH_COM_SCRIPT,
                family,
                str(in_file),
                str(out_file),
                cands_json,
            ]
            proc = subprocess.run(cmd, **kwargs)
            stdout = (proc.stdout or b"").decode("utf-8", errors="replace").strip()
            stderr = (proc.stderr or b"").decode("utf-8", errors="replace").strip()
            parsed: dict[str, Any] = {}
            for ln in reversed(stdout.splitlines()):
                ln = ln.strip()
                if ln.startswith("{") and ln.endswith("}"):
                    try:
                        parsed = json.loads(ln)
                        break
                    except Exception:
                        continue
            if proc.returncode == 0 and parsed.get("ok") and out_file.is_file() and out_file.stat().st_size > 0:
                return True, str(parsed.get("via") or "ms_office"), ""
            err = str(parsed.get("error") or stderr or stdout or f"exit code {proc.returncode}")[:400]
            return False, "", err
        else:
            return False, "", "Neither win32com nor PowerShell available"
    except subprocess.TimeoutExpired:
        return False, "", f"Office/WPS COM conversion timed out after {OFFICE_COM_TIMEOUT_SEC}s"
    except Exception as exc:
        return False, "", str(exc)[:400]


def _convert_with_libreoffice_to_file(
    soffice: str,
    in_file: Path,
    out_dir: Path,
    profile_dir: Path,
    target_ext: str,
) -> tuple[Path | None, str]:
    try:
        profile_dir.mkdir(parents=True, exist_ok=True)
        out_dir.mkdir(parents=True, exist_ok=True)
        profile_uri = profile_dir.resolve().as_uri()
        cmd = [
            soffice,
            "--headless",
            "--nologo",
            "--nofirststartwizard",
            f"-env:UserInstallation={profile_uri}",
            "--convert-to",
            target_ext,
            "--outdir",
            str(out_dir),
            str(in_file),
        ]
        kwargs: dict[str, Any] = {
            "stdout": subprocess.PIPE,
            "stderr": subprocess.PIPE,
            "timeout": SOFFICE_TIMEOUT_SEC,
            "check": False,
        }
        if sys.platform == "win32":
            kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        proc = subprocess.run(cmd, **kwargs)
        produced = out_dir / f"{in_file.stem}.{target_ext}"
        if not produced.is_file():
            matches = list(out_dir.glob(f"*.{target_ext}"))
            produced = matches[0] if matches else produced
        if produced.is_file() and produced.stat().st_size > 0:
            return produced, ""
        stderr = (proc.stderr or b"").decode("utf-8", errors="replace").strip()
        stdout = (proc.stdout or b"").decode("utf-8", errors="replace").strip()
        return None, (stderr or stdout or f"exit code {proc.returncode}")[:400]
    except subprocess.TimeoutExpired:
        return None, f"LibreOffice timed out after {SOFFICE_TIMEOUT_SEC}s"
    except Exception as exc:
        return None, str(exc)[:400]


def _convert_office_file(
    src_path: Path | None,
    raw_bytes: bytes | None,
    ext: str,
    target_ext: str,
) -> tuple[Path | None, str, str, str]:
    """Return (converted_path, via, reason, error_detail). Never writes locks to source dir."""
    key = _office_cache_key(src_path, raw_bytes)
    if key is None:
        return None, "", "convert_failed", "Missing source or exceeds 80 MB conversion limit"
    digest, size = key
    cached_file, meta_file = _office_cache_paths(digest, size, target_ext)
    try:
        if cached_file.is_file() and cached_file.stat().st_size > 0:
            try:
                os.utime(cached_file, None)
            except OSError:
                pass
            return cached_file, _read_cache_via(meta_file, "libreoffice"), "", ""
    except OSError:
        pass

    soffice = _find_soffice()
    can_com = sys.platform == "win32" and _can_convert_office_ext(ext) and bool(_com_candidates_for_ext(ext)[1])
    if not soffice and not can_com:
        return None, "", "no_converter", ""

    cache_dir = _ensure_cache_dir()
    errors: list[str] = []
    try:
        with tempfile.TemporaryDirectory(prefix="dv_ofc_", dir=str(cache_dir)) as tmp_dir:
            tmp_path = Path(tmp_dir)
            in_file = tmp_path / f"input{ext}"
            if src_path is not None and src_path.is_file():
                shutil.copy2(src_path, in_file)
            elif raw_bytes is not None:
                in_file.write_bytes(raw_bytes)
            else:
                return None, "", "convert_failed", "Missing source"

            out_dir = tmp_path / "out"
            out_dir.mkdir(parents=True, exist_ok=True)
            produced: Path | None = None
            via = ""

            if soffice:
                produced, lo_err = _convert_with_libreoffice_to_file(
                    soffice,
                    in_file,
                    out_dir,
                    tmp_path / "profile",
                    target_ext,
                )
                if produced is not None:
                    via = "libreoffice"
                elif lo_err:
                    errors.append(f"LibreOffice: {lo_err}")

            if produced is None and sys.platform == "win32":
                com_out = out_dir / f"output.{target_ext}"
                ok, com_via, com_err = _convert_with_windows_com(in_file, com_out, ext)
                if ok and com_out.is_file():
                    produced = com_out
                    via = com_via or "ms_office"
                elif com_err and com_err != "No Office/WPS COM server registered":
                    errors.append(com_err)

            if produced is None or not produced.is_file() or produced.stat().st_size <= 0:
                reason = "no_converter" if not errors else "convert_failed"
                return None, "", reason, "; ".join(errors)[:400]

            tmp_target = cached_file.with_suffix(f".{target_ext}.tmp")
            shutil.copy2(produced, tmp_target)
            tmp_target.replace(cached_file)
            try:
                meta_file.write_text(json.dumps({"via": via, "ext": ext.lstrip("."), "ts": time.time()}), encoding="utf-8")
            except OSError:
                pass
            _prune_cache_dir()
            return cached_file, via, "", ""
    except Exception as exc:
        return None, "", "convert_failed", str(exc)[:400]


def _render_converted_office(
    src_path: Path | None,
    raw_bytes: bytes | None,
    meta: dict[str, Any],
    ext: str,
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
) -> dict[str, Any]:
    target_ext = "xlsx" if ext in CONVERT_SHEET_EXTS else "pdf"
    conv_path, via, reason, detail = _convert_office_file(src_path, raw_bytes, ext, target_ext)
    if conv_path is None:
        return _office_fallback_payload(meta, ext, reason, detail, lang=lang)
    if target_ext == "xlsx":
        payload = _read_xlsx(
            conv_path,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
            source_size=int(meta.get("size") or 0),
        )
    else:
        payload = _render_pdf_page(
            conv_path,
            page=page,
            zoom=zoom,
            include_toc=True,
            lang=lang,
            source_size=int(meta.get("size") or 0),
        )
    payload.update({
        "name": meta.get("name") or payload.get("name"),
        "path": meta.get("path") or "",
        "ext": meta.get("ext") or ext.lstrip("."),
        "size": meta.get("size", payload.get("size")),
        "sizeText": meta.get("sizeText", payload.get("sizeText")),
        "mtime": meta.get("mtime", payload.get("mtime")),
        "convertedFrom": ext.lstrip("."),
        "convertedVia": via or "libreoffice",
        "convertedPath": str(conv_path).replace("\\", "/"),
    })
    return payload


_OFFICE_BG_EXECUTOR = concurrent.futures.ThreadPoolExecutor(max_workers=2, thread_name_prefix="dv-ofc")
_OFFICE_BG_FUTURES: dict[tuple[str, int, str], concurrent.futures.Future[tuple[Path | None, str, str, str]]] = {}
_OFFICE_BG_LOCK = threading.Lock()


def _trigger_office_bg_convert(
    src_path: Path | None,
    raw_bytes: bytes | None,
    ext: str,
    target_ext: str,
) -> concurrent.futures.Future[tuple[Path | None, str, str, str]] | None:
    if not _can_convert_office_ext(ext):
        return None
    key = _office_cache_key(src_path, raw_bytes)
    if key is None:
        return None
    digest, size = key
    cached_file, _ = _office_cache_paths(digest, size, target_ext)
    try:
        if cached_file.is_file() and cached_file.stat().st_size > 0:
            return None
    except OSError:
        pass
    fkey = (digest, size, target_ext)
    with _OFFICE_BG_LOCK:
        existing = _OFFICE_BG_FUTURES.get(fkey)
        if existing is not None and not existing.done():
            return existing
        fut = _OFFICE_BG_EXECUTOR.submit(
            _convert_office_file,
            src_path if raw_bytes is None else None,
            raw_bytes,
            ext,
            target_ext,
        )
        _OFFICE_BG_FUTURES[fkey] = fut

        def _cleanup(done_fut: concurrent.futures.Future[Any]) -> None:
            with _OFFICE_BG_LOCK:
                if _OFFICE_BG_FUTURES.get(fkey) is done_fut:
                    _OFFICE_BG_FUTURES.pop(fkey, None)

        fut.add_done_callback(_cleanup)
        return fut


def _await_or_convert_office_file(
    src_path: Path | None,
    raw_bytes: bytes | None,
    ext: str,
    target_ext: str,
) -> tuple[Path | None, str, str, str]:
    key = _office_cache_key(src_path, raw_bytes)
    if key is not None:
        fkey = (key[0], key[1], target_ext)
        with _OFFICE_BG_LOCK:
            bg_fut = _OFFICE_BG_FUTURES.get(fkey)
        if bg_fut is not None:
            try:
                return bg_fut.result(timeout=OFFICE_COM_TIMEOUT_SEC + 15)
            except Exception as exc:
                return None, "", "convert_failed", str(exc)[:400]
    fut = _trigger_office_bg_convert(src_path, raw_bytes, ext, target_ext)
    if fut is not None:
        try:
            return fut.result(timeout=OFFICE_COM_TIMEOUT_SEC + 15)
        except Exception as exc:
            return None, "", "convert_failed", str(exc)[:400]
    return _convert_office_file(src_path, raw_bytes, ext, target_ext)


def _render_office_layout_or_fast(
    src_path: Path | None,
    raw_bytes: bytes | None,
    meta: dict[str, Any],
    ext: str,
    page: int = 1,
    zoom: float = 1.5,
    prefer_mode: str = "",
    prefetch_extra: int = 1,
    lang: str = "en",
) -> dict[str, Any]:
    pref = str(prefer_mode or "").strip().lower()
    eff_size = int(meta.get("size") or (len(raw_bytes) if raw_bytes is not None else 0))
    cached_pdf, cached_via = _lookup_cached_office_file(src_path, raw_bytes, ext, "pdf")
    can_conv = _can_convert_office_ext(ext) and eff_size <= MAX_COM_CONVERT_BYTES

    def _attach_pdf_extras(payload: dict[str, Any], conv_path: Path, via_name: str) -> dict[str, Any]:
        payload.update({
            "name": meta.get("name") or payload.get("name"),
            "path": meta.get("path") or "",
            "ext": meta.get("ext") or ext.lstrip("."),
            "size": meta.get("size", payload.get("size")),
            "sizeText": meta.get("sizeText", payload.get("sizeText")),
            "mtime": meta.get("mtime", payload.get("mtime")),
            "convertedFrom": ext.lstrip("."),
            "convertedVia": via_name or "ms_office",
            "convertedPath": str(conv_path).replace("\\", "/"),
            "supportsFastMode": True,
        })
        if ext == ".pptx":
            notes = _extract_pptx_notes_fast(src_path, raw_bytes)
            if notes:
                payload["slideNotes"] = notes
        return payload

    def _build_fast(layout_pending: bool) -> dict[str, Any]:
        data = raw_bytes if raw_bytes is not None else (src_path.read_bytes() if src_path is not None else b"")
        if ext == ".pptx":
            out = _render_pptx_bytes(data, meta)
        else:
            out = _render_docx_bytes(data, meta, lang=lang)
        out["canRenderLayout"] = bool(can_conv or cached_pdf is not None)
        out["hasCachedLayout"] = cached_pdf is not None
        out["layoutPending"] = bool(layout_pending)
        if layout_pending:
            _trigger_office_bg_convert(src_path, data if raw_bytes is not None else None, ext, "pdf")
        return out

    if pref == "fast":
        return _build_fast(False)

    if pref == "layout":
        conv_path, via, reason, detail = _await_or_convert_office_file(src_path, raw_bytes, ext, "pdf")
        if conv_path is None:
            raise RuntimeError(detail or reason or "Office layout conversion failed")
        payload = _render_pdf_page(
            conv_path,
            page=page,
            zoom=zoom,
            include_toc=True,
            prefetch_extra=prefetch_extra,
            lang=lang,
            source_size=eff_size,
        )
        return _attach_pdf_extras(payload, conv_path, via)

    # Default open (""): instant 1:1 PDF when cached, otherwise instant fast view + background layoutPending
    if cached_pdf is not None:
        payload = _render_pdf_page(
            cached_pdf,
            page=page,
            zoom=zoom,
            include_toc=True,
            prefetch_extra=prefetch_extra,
            lang=lang,
            source_size=eff_size,
        )
        return _attach_pdf_extras(payload, cached_pdf, cached_via)

    return _build_fast(can_conv)


_LATEX_COMPILER_CACHE: dict[str, Any] = {"checked": False, "info": None}


def _find_latex_compilers() -> dict[str, Any]:
    if _LATEX_COMPILER_CACHE["checked"] and isinstance(_LATEX_COMPILER_CACHE["info"], dict):
        return _LATEX_COMPILER_CACHE["info"]
    compilers: list[dict[str, str]] = []
    seen_names: set[str] = set()
    for name in LATEX_COMPILER_NAMES:
        found = shutil.which(name) or ""
        if not found and sys.platform == "win32":
            extra_cands = [
                Path(rf"C:\texlive\2026\bin\windows\{name}.exe"),
                Path(rf"C:\texlive\2025\bin\windows\{name}.exe"),
                Path(rf"C:\texlive\2024\bin\windows\{name}.exe"),
                Path(rf"D:\texlive\2026\bin\windows\{name}.exe"),
                Path(rf"D:\texlive\2025\bin\windows\{name}.exe"),
                Path(rf"D:\texlive\2024\bin\windows\{name}.exe"),
                Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "MiKTeX" / "miktex" / "bin" / "x64" / f"{name}.exe",
            ]
            for c in extra_cands:
                try:
                    if c.is_file():
                        found = str(c)
                        break
                except OSError:
                    continue
        if found and name not in seen_names:
            seen_names.add(name)
            compilers.append({"name": name, "path": found})
    info = {
        "available": len(compilers) > 0,
        "preferred": compilers[0]["name"] if compilers else "",
        "compilers": compilers,
    }
    _LATEX_COMPILER_CACHE["checked"] = True
    _LATEX_COMPILER_CACHE["info"] = info
    return info


def _extract_latex_outline(text: str) -> tuple[list[dict[str, Any]], int]:
    outline: list[dict[str, Any]] = []
    math_count = 0
    for line_no, raw_line in enumerate(text.splitlines(), start=1):
        # Strip unescaped % comments
        clean = re.sub(r"(?<!\\)%.*$", "", raw_line)
        if not clean.strip():
            continue
        for m in LATEX_OUTLINE_RE.finditer(clean):
            cmd = m.group(1)
            raw_title = m.group(2).strip()
            title = re.sub(r"\\[a-zA-Z]+\*?\s*", "", raw_title)
            title = title.replace("{", "").replace("}", "").strip() or raw_title
            outline.append({
                "level": LATEX_OUTLINE_LEVELS.get(cmd, 2),
                "cmd": cmd,
                "title": title[:160],
                "line": line_no,
            })
        math_count += len(LATEX_MATH_ENV_RE.findall(clean))
        math_count += len(re.findall(r"\$\$[^$]+\$\$", clean))
        math_count += len(re.findall(r"\\\[", clean))
        math_count += len(re.findall(r"(?<!\\)\$(?!\$)[^$\n]+(?<!\\)\$", clean))
    return outline[:200], math_count


def _render_latex_bytes(
    raw: bytes,
    meta: dict[str, Any],
    lang: str = "en",
) -> dict[str, Any]:
    orig_size = len(raw)
    is_large_head = orig_size > MAX_TEXT_FILE_BYTES
    head_raw = raw[:LARGE_TEXT_HEAD_BYTES] if is_large_head else raw
    text = _decode_text_bytes(head_raw, is_truncated=is_large_head)
    outline, math_count = _extract_latex_outline(text)
    comp_info = _find_latex_compilers()
    cached_pdf = ""
    if not is_large_head:
        digest = _sha256_bytes(raw)[:16]
        for comp in comp_info.get("compilers") or []:
            cand = CACHE_DIR / f"tex_{digest}_{comp['name']}.pdf"
            if cand.is_file() and cand.stat().st_size > 0:
                cached_pdf = str(cand).replace("\\", "/")
                break
    out: dict[str, Any] = {
        "kind": "latex",
        **meta,
        "source": text[:MAX_LATEX_SOURCE_CHARS],
        "truncated": is_large_head or len(text) > MAX_LATEX_SOURCE_CHARS,
        "lineCount": text.count("\n") + (1 if text else 0),
        "outline": outline,
        "outlineCount": len(outline),
        "mathCount": math_count,
        "latexCompiler": {
            "available": bool(comp_info.get("available")),
            "preferred": str(comp_info.get("preferred") or ""),
            "names": [c["name"] for c in (comp_info.get("compilers") or [])],
        },
        "hasCompiledPdf": bool(cached_pdf),
        "compiledPdfPath": cached_pdf,
    }
    if is_large_head:
        out.update(_partial_preview_meta(max(orig_size, int(meta.get("size") or 0)), "head"))
    return out


def _render_latex_file(p: Path, lang: str = "en") -> dict[str, Any]:
    meta = _file_meta(p)
    st_size = int(meta.get("size") or 0)
    if st_size > MAX_TEXT_FILE_BYTES:
        with p.open("rb") as fb:
            head_raw = fb.read(LARGE_TEXT_HEAD_BYTES)
        text = _decode_text_bytes(head_raw, is_truncated=True)
        outline, math_count = _extract_latex_outline(text)
        comp_info = _find_latex_compilers()
        out: dict[str, Any] = {
            "kind": "latex",
            **meta,
            "source": text[:MAX_LATEX_SOURCE_CHARS],
            "truncated": True,
            "lineCount": text.count("\n") + (1 if text else 0),
            "outline": outline,
            "outlineCount": len(outline),
            "mathCount": math_count,
            "latexCompiler": {
                "available": bool(comp_info.get("available")),
                "preferred": str(comp_info.get("preferred") or ""),
                "names": [c["name"] for c in (comp_info.get("compilers") or [])],
            },
            "hasCompiledPdf": False,
            "compiledPdfPath": "",
        }
        out.update(_partial_preview_meta(st_size, "head"))
        return out
    raw = p.read_bytes()
    out = _render_latex_bytes(raw, meta, lang=lang)
    try:
        digest = _file_digest16_cached(p)
        comp_info = _find_latex_compilers()
        for comp in comp_info.get("compilers") or []:
            cand = CACHE_DIR / f"tex_{digest}_{comp['name']}.pdf"
            if cand.is_file() and cand.stat().st_size > 0:
                out["hasCompiledPdf"] = True
                out["compiledPdfPath"] = str(cand).replace("\\", "/")
                break
    except OSError:
        pass
    return out


def _extract_latex_error_log(log_path: Path) -> str:
    if not log_path.is_file():
        return ""
    try:
        content = log_path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    lines = content.splitlines()
    hits: list[str] = []
    for idx, ln in enumerate(lines):
        if ln.startswith("! "):
            hits.append(ln)
            for nxt in lines[idx + 1: idx + 4]:
                if nxt.strip():
                    hits.append(nxt)
            if len(hits) >= 12:
                break
    if hits:
        return "\n".join(hits)[:600]
    return "\n".join(lines[-10:])[:600]


def _compile_latex_to_pdf(
    src_path: Path | None,
    raw_bytes: bytes | None,
    compiler_name: str = "",
    lang: str = "en",
) -> tuple[Path | None, str, str]:
    """Return (pdf_path, compiler_used, error_msg). Never writes into source directory."""
    comp_info = _find_latex_compilers()
    compilers: list[dict[str, str]] = list(comp_info.get("compilers") or [])
    if not compilers:
        return None, "", _tr(
            lang,
            "未检测到本地 LaTeX 编译器（xelatex / pdflatex / lualatex / tectonic）。",
            "No local LaTeX compiler detected (xelatex / pdflatex / lualatex / tectonic).",
        )
    chosen = compilers[0]
    req = str(compiler_name or "").strip().lower()
    if req:
        for c in compilers:
            if c["name"] == req:
                chosen = c
                break
    c_name = chosen["name"]
    c_path = chosen["path"]

    try:
        cache_dir = _ensure_cache_dir()
        if raw_bytes is None and src_path is not None and src_path.is_file():
            raw_bytes = src_path.read_bytes()
        if raw_bytes is None:
            return None, c_name, _tr(lang, "找不到 LaTeX 源文件。", "LaTeX source file not found.")
        digest = _sha256_bytes(raw_bytes)[:16]
        cached_pdf = cache_dir / f"tex_{digest}_{c_name}.pdf"
        if cached_pdf.is_file() and cached_pdf.stat().st_size > 0:
            try:
                os.utime(cached_pdf, None)
            except OSError:
                pass
            return cached_pdf, c_name, ""

        with tempfile.TemporaryDirectory(prefix="dv_tex_", dir=str(cache_dir)) as tmp_dir:
            tmp_path = Path(tmp_dir)
            if src_path is not None and src_path.is_file():
                job_stem = src_path.stem
                target_input = src_path
                run_cwd = src_path.parent
            else:
                job_stem = "document"
                target_input = tmp_path / "document.tex"
                target_input.write_bytes(raw_bytes)
                run_cwd = tmp_path

            if c_name == "tectonic":
                cmd = [c_path, "--outdir", str(tmp_path), str(target_input)]
            else:
                cmd = [
                    c_path,
                    "-no-shell-escape",
                    "-interaction=nonstopmode",
                    "-halt-on-error",
                    f"-output-directory={tmp_path}",
                    f"-jobname={job_stem}",
                    str(target_input),
                ]
            kwargs: dict[str, Any] = {
                "cwd": str(run_cwd),
                "stdout": subprocess.PIPE,
                "stderr": subprocess.PIPE,
                "timeout": LATEX_TIMEOUT_SEC,
                "check": False,
            }
            if sys.platform == "win32":
                kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            proc = subprocess.run(cmd, **kwargs)
            produced = tmp_path / f"{job_stem}.pdf"
            if not produced.is_file():
                pdfs = list(tmp_path.glob("*.pdf"))
                produced = pdfs[0] if pdfs else produced
            if not produced.is_file() or produced.stat().st_size <= 0:
                log_err = _extract_latex_error_log(tmp_path / f"{job_stem}.log")
                if not log_err:
                    log_err = (proc.stderr or proc.stdout or b"").decode("utf-8", errors="replace").strip()[-500:]
                return None, c_name, log_err or f"exit code {proc.returncode}"

            tmp_target = cached_pdf.with_suffix(".pdf.tmp")
            shutil.copy2(produced, tmp_target)
            tmp_target.replace(cached_pdf)
            _prune_cache_dir()
            return cached_pdf, c_name, ""
    except subprocess.TimeoutExpired:
        return None, c_name, _tr(
            lang,
            f"编译超时（>{LATEX_TIMEOUT_SEC}s）。",
            f"Compilation timed out (>{LATEX_TIMEOUT_SEC}s).",
        )
    except Exception as exc:
        return None, c_name, str(exc)[:400]


def _json_stats(obj: Any, max_nodes: int = 200_000) -> dict[str, Any]:
    root_type = (
        "object" if isinstance(obj, dict)
        else "array" if isinstance(obj, list)
        else "string" if isinstance(obj, str)
        else "boolean" if isinstance(obj, bool)
        else "number" if isinstance(obj, (int, float))
        else "null"
    )
    nodes = 0
    max_depth = 0
    stack: list[tuple[Any, int]] = [(obj, 1)]
    while stack:
        cur, depth = stack.pop()
        nodes += 1
        if depth > max_depth:
            max_depth = depth
        if nodes >= max_nodes:
            break
        if isinstance(cur, dict):
            for v in cur.values():
                if isinstance(v, (dict, list)):
                    stack.append((v, depth + 1))
        elif isinstance(cur, list):
            for v in cur:
                if isinstance(v, (dict, list)):
                    stack.append((v, depth + 1))
    top_count = len(obj) if isinstance(obj, (dict, list)) else 1
    return {
        "rootType": root_type,
        "topCount": top_count,
        "nodeCount": nodes,
        "maxDepth": max_depth,
        "truncated": nodes >= max_nodes,
    }


def _render_json_bytes(raw: bytes, meta: dict[str, Any], lang: str = "en") -> dict[str, Any]:
    orig_size = len(raw)
    if orig_size > MAX_TEXT_FILE_BYTES:
        text = _decode_text_bytes(raw[:LARGE_TEXT_HEAD_BYTES], is_truncated=True)
        out: dict[str, Any] = {
            "kind": "json",
            **meta,
            "valid": False,
            "parseError": "",
            "source": text[:MAX_JSON_SOURCE_CHARS],
            "pretty": "",
            "truncated": True,
            "lineCount": text.count("\n") + (1 if text else 0),
            "stats": {"rootType": "large", "topCount": 0, "nodeCount": 0, "maxDepth": 0, "truncated": True},
        }
        out.update(_partial_preview_meta(max(orig_size, int(meta.get("size") or 0)), "head"))
        return out
    text = _decode_text_bytes(raw)
    line_count = text.count("\n") + (1 if text else 0)
    try:
        parsed = json.loads(text)
        pretty = json.dumps(parsed, ensure_ascii=False, indent=2)
        stats = _json_stats(parsed)
        return {
            "kind": "json",
            **meta,
            "valid": True,
            "parseError": "",
            "source": text[:MAX_JSON_SOURCE_CHARS],
            "pretty": pretty[:MAX_JSON_SOURCE_CHARS],
            "truncated": len(text) > MAX_JSON_SOURCE_CHARS or len(pretty) > MAX_JSON_SOURCE_CHARS,
            "lineCount": line_count,
            "stats": stats,
        }
    except json.JSONDecodeError as exc:
        err_msg = _tr(
            lang,
            f"JSON 解析失败（第 {exc.lineno} 行，第 {exc.colno} 列）：{exc.msg}",
            f"JSON parse error (line {exc.lineno}, column {exc.colno}): {exc.msg}",
        )
        return {
            "kind": "json",
            **meta,
            "valid": False,
            "parseError": err_msg,
            "source": text[:MAX_JSON_SOURCE_CHARS],
            "pretty": "",
            "truncated": len(text) > MAX_JSON_SOURCE_CHARS,
            "lineCount": line_count,
            "stats": {"rootType": "invalid", "topCount": 0, "nodeCount": 0, "maxDepth": 0, "truncated": False},
        }


def _render_json_file(p: Path, lang: str = "en") -> dict[str, Any]:
    meta = _file_meta(p)
    st_size = int(meta.get("size") or 0)
    if st_size > MAX_TEXT_FILE_BYTES:
        with p.open("rb") as fb:
            head_raw = fb.read(LARGE_TEXT_HEAD_BYTES)
        text = _decode_text_bytes(head_raw, is_truncated=True)
        out: dict[str, Any] = {
            "kind": "json",
            **meta,
            "valid": False,
            "parseError": "",
            "source": text[:MAX_JSON_SOURCE_CHARS],
            "pretty": "",
            "truncated": True,
            "lineCount": text.count("\n") + (1 if text else 0),
            "stats": {"rootType": "large", "topCount": 0, "nodeCount": 0, "maxDepth": 0, "truncated": True},
        }
        out.update(_partial_preview_meta(st_size, "head"))
        return out
    return _render_json_bytes(p.read_bytes(), meta, lang=lang)


def _stream_jsonl_lines(
    line_iter: Any,
    meta: dict[str, Any],
    row_offset: int = 0,
    query: str = "",
    lang: str = "en",
    scan_limit: int = MAX_JSONL_SCAN_LINES,
) -> dict[str, Any]:
    clean_query = str(query or "").strip()
    q_low = clean_query.lower()
    start = max(0, int(row_offset or 0))
    eff_size = int(meta.get("size") or 0)
    is_large_jsonl = eff_size > LARGE_FILE_THRESHOLD_BYTES
    eff_limit = min(int(scan_limit or MAX_JSONL_SCAN_LINES), LARGE_JSONL_PREVIEW_LINES) if is_large_jsonl else int(scan_limit or MAX_JSONL_SCAN_LINES)

    total_lines = 0
    filtered_lines = 0
    total_error_count = 0
    scan_truncated = False

    page_records: list[dict[str, Any]] = []
    tail_buf: deque[tuple[int, str]] = deque(maxlen=JSONL_PAGE_ROWS)

    for idx, raw_line in enumerate(line_iter):
        if idx >= eff_limit:
            scan_truncated = True
            break
        line = str(raw_line).rstrip("\r\n")
        if not line.strip():
            continue
        total_lines += 1
        if q_low and q_low not in line.lower():
            continue
        match_pos = filtered_lines
        filtered_lines += 1
        line_no = idx + 1
        if start <= match_pos < start + JSONL_PAGE_ROWS:
            try:
                parsed = json.loads(line)
                page_records.append({
                    "line": line_no,
                    "valid": True,
                    "parsed": parsed,
                    "raw": line[:8000],
                    "rawTruncated": len(line) > 8000,
                    "error": "",
                })
            except json.JSONDecodeError as exc:
                total_error_count += 1
                page_records.append({
                    "line": line_no,
                    "valid": False,
                    "parsed": None,
                    "raw": line[:8000],
                    "rawTruncated": len(line) > 8000,
                    "error": f"Line {line_no}, col {exc.colno}: {exc.msg}",
                })
        else:
            # Lightweight bad-line check capped for first 5,000 lines so large JSONL stays snappy
            if total_lines <= 5000 and len(line) <= 65536:
                try:
                    json.loads(line)
                except json.JSONDecodeError:
                    total_error_count += 1
        tail_buf.append((line_no, line))

    clamped_start = start
    if filtered_lines > 0 and start >= filtered_lines:
        clamped_start = max(0, ((filtered_lines - 1) // JSONL_PAGE_ROWS) * JSONL_PAGE_ROWS)
        tail_len = filtered_lines - clamped_start
        if tail_len <= len(tail_buf):
            page_records = []
            for line_no, line in list(tail_buf)[-tail_len:]:
                try:
                    parsed = json.loads(line)
                    page_records.append({
                        "line": line_no,
                        "valid": True,
                        "parsed": parsed,
                        "raw": line[:8000],
                        "rawTruncated": len(line) > 8000,
                        "error": "",
                    })
                except json.JSONDecodeError as exc:
                    page_records.append({
                        "line": line_no,
                        "valid": False,
                        "parsed": None,
                        "raw": line[:8000],
                        "rawTruncated": len(line) > 8000,
                        "error": f"Line {line_no}, col {exc.colno}: {exc.msg}",
                    })
    elif filtered_lines == 0:
        clamped_start = 0

    col_order: list[str] = []
    col_seen: set[str] = set()
    page_error_count = 0
    for rec in page_records:
        if not rec["valid"]:
            page_error_count += 1
            continue
        p = rec["parsed"]
        if isinstance(p, dict):
            for k in p.keys():
                ks = str(k)
                if ks not in col_seen and len(col_order) < 40:
                    col_seen.add(ks)
                    col_order.append(ks)

    empty_hint = ""
    if filtered_lines == 0:
        if total_lines == 0:
            empty_hint = _tr(lang, "JSONL 文件为空", "This JSONL file is empty")
        else:
            empty_hint = _tr(
                lang,
                f"未找到匹配记录（共 {total_lines} 条非空行）",
                f"No matching records (out of {total_lines} non-empty lines)",
            )

    out: dict[str, Any] = {
        "kind": "jsonl",
        **meta,
        "records": page_records,
        "columns": col_order,
        "rowOffset": clamped_start,
        "pageSize": JSONL_PAGE_ROWS,
        "totalLines": total_lines,
        "filteredLines": filtered_lines,
        "pageErrorCount": page_error_count,
        "totalErrorCount": total_error_count,
        "activeQuery": clean_query,
        "emptyHint": empty_hint,
        "scanTruncated": scan_truncated,
    }
    if is_large_jsonl or (eff_limit < MAX_JSONL_SCAN_LINES and scan_truncated):
        out.update(_partial_preview_meta(eff_size, "lines", shown=min(total_lines, eff_limit)))
    return out


def _read_jsonl_bytes(
    raw: bytes,
    meta: dict[str, Any],
    row_offset: int = 0,
    query: str = "",
    lang: str = "en",
) -> dict[str, Any]:
    text = _decode_text_bytes(raw)
    return _stream_jsonl_lines(io.StringIO(text, newline=""), meta=meta, row_offset=row_offset, query=query, lang=lang)


def _read_jsonl(
    p: Path,
    row_offset: int = 0,
    query: str = "",
    lang: str = "en",
) -> dict[str, Any]:
    with p.open("rb") as fb:
        sample = fb.read(65536)
    enc = _detect_text_encoding(sample, is_truncated=(len(sample) == 65536))
    with p.open("r", encoding=enc, errors="replace", newline="") as ft:
        return _stream_jsonl_lines(ft, meta=_file_meta(p), row_offset=row_offset, query=query, lang=lang)


def _render_pptx_bytes(raw: bytes, meta: dict[str, Any]) -> dict[str, Any]:
    Presentation, MSO_SHAPE_TYPE = _get_pptx()
    prs = Presentation(io.BytesIO(raw))
    slide_aspect = 16.0 / 9.0
    try:
        sw = float(prs.slide_width or 0)
        sh = float(prs.slide_height or 0)
        if sw > 0 and sh > 0:
            slide_aspect = max(0.5, min(3.0, round(sw / sh, 4)))
    except Exception:
        pass
    slides_out: list[dict[str, Any]] = []
    total_img_bytes = 0
    eff_size = int(meta.get("size") or len(raw))
    total_slides = len(prs.slides)
    is_partial = eff_size > LARGE_FILE_THRESHOLD_BYTES and total_slides > LARGE_PPTX_PREVIEW_SLIDES
    slide_cap = LARGE_PPTX_PREVIEW_SLIDES if is_partial else total_slides
    for idx, slide in enumerate(prs.slides, start=1):
        if idx > slide_cap:
            break
        title = ""
        texts: list[str] = []
        tables: list[list[list[str]]] = []
        images: list[dict[str, str]] = []
        for shape in slide.shapes:
            try:
                if shape == slide.shapes.title and shape.has_text_frame:
                    title = shape.text_frame.text.strip()
                    continue
            except Exception:
                pass
            if getattr(shape, "has_text_frame", False):
                t = shape.text_frame.text.strip()
                if t:
                    texts.append(t)
            if getattr(shape, "has_table", False):
                tbl_data: list[list[str]] = []
                for row in shape.table.rows:
                    tbl_data.append([cell.text.strip() for cell in row.cells])
                if tbl_data:
                    tables.append(tbl_data)
            if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                if total_img_bytes >= MAX_PPTX_TOTAL_IMAGE_BYTES:
                    continue
                try:
                    img = shape.image
                    blob = img.blob
                    ctype = img.content_type or "image/png"
                    if ctype.startswith("image/") and len(blob) <= MAX_SINGLE_IMAGE_BYTES and total_img_bytes + len(blob) <= MAX_PPTX_TOTAL_IMAGE_BYTES:
                        total_img_bytes += len(blob)
                        b64 = base64.b64encode(blob).decode("ascii")
                        images.append({"src": f"data:{ctype};base64,{b64}", "name": shape.name or f"Image {len(images) + 1}"})
                except Exception:
                    pass
        notes = ""
        try:
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
                notes = slide.notes_slide.notes_text_frame.text.strip()
        except Exception:
            pass
        slides_out.append(
            {
                "index": idx,
                "title": title,
                "texts": texts,
                "tables": tables,
                "images": images,
                "notes": notes,
            }
        )
    out: dict[str, Any] = {
        "kind": "pptx",
        **meta,
        "slideCount": len(slides_out),
        "slideAspect": slide_aspect,
        "slides": slides_out,
    }
    if is_partial:
        out["totalSlideCount"] = total_slides
        out.update(_partial_preview_meta(eff_size, "slides", shown=len(slides_out), total=total_slides))
    return out


def _render_pptx(p: Path) -> dict[str, Any]:
    return _render_pptx_bytes(p.read_bytes(), _file_meta(p))


def _render_image_bytes(raw: bytes, meta: dict[str, Any], ext: str, lang: str = "en") -> dict[str, Any]:
    low_ext = str(ext or "").lower()
    st_size = len(raw)
    if low_ext in {".tiff", ".tif"} or (low_ext != ".svg" and st_size > MAX_PREVIEW_IMAGE_BYTES):
        pymupdf = _get_pymupdf()
        with pymupdf.open(stream=raw, filetype=low_ext.lstrip(".") or "png") as doc:
            if doc.page_count <= 0:
                raise ValueError(_tr(lang, "图片文件不包含可渲染页面。", "This image file contains no renderable pages."))
            pg = doc[0]
            rect = pg.rect
            scale = _compute_image_preview_scale(rect.width, rect.height)
            pix = pg.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            img_url, _ = _pixmap_to_data_url(pix)
            out: dict[str, Any] = {
                "kind": "image",
                **meta,
                "mimeType": "image/jpeg" if img_url.startswith("data:image/jpeg") else "image/png",
                "imageDataUrl": img_url,
                "width": pix.width,
                "height": pix.height,
                "renderedVia": "pymupdf",
                "isSvg": False,
            }
            if st_size > LARGE_FILE_THRESHOLD_BYTES:
                out.update(_partial_preview_meta(st_size, "image"))
            return out

    if low_ext == ".svg":
        if st_size > MAX_PREVIEW_SVG_BYTES:
            if st_size <= 30 * 1024 * 1024:
                try:
                    pymupdf = _get_pymupdf()
                    with pymupdf.open(stream=raw, filetype="svg") as doc:
                        if doc.page_count > 0:
                            pg = doc[0]
                            rect = pg.rect
                            scale = _compute_image_preview_scale(rect.width, rect.height)
                            pix = pg.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
                            img_url, _ = _pixmap_to_data_url(pix)
                            out = {
                                "kind": "image",
                                **meta,
                                "mimeType": "image/jpeg" if img_url.startswith("data:image/jpeg") else "image/png",
                                "imageDataUrl": img_url,
                                "width": pix.width,
                                "height": pix.height,
                                "renderedVia": "pymupdf",
                                "isSvg": False,
                            }
                            out.update(_partial_preview_meta(st_size, "image"))
                            return out
                except Exception:
                    pass
            text = raw[:MAX_SVG_SOURCE_CHARS].decode("utf-8", errors="replace")
            out = {
                "kind": "image",
                **meta,
                "mimeType": "image/svg+xml",
                "imageDataUrl": "",
                "svgSource": text,
                "svgTruncated": True,
                "isSvg": True,
            }
            out.update(_partial_preview_meta(st_size, "image"))
            return out
        b64 = base64.b64encode(raw).decode("ascii")
        text = raw.decode("utf-8", errors="replace")
        return {
            "kind": "image",
            **meta,
            "mimeType": "image/svg+xml",
            "imageDataUrl": f"data:image/svg+xml;base64,{b64}",
            "svgSource": text[:MAX_SVG_SOURCE_CHARS],
            "svgTruncated": len(text) > MAX_SVG_SOURCE_CHARS,
            "isSvg": True,
        }

    mime = IMAGE_MIME_MAP.get(low_ext, "image/png")
    b64 = base64.b64encode(raw).decode("ascii")
    return {
        "kind": "image",
        **meta,
        "mimeType": mime,
        "imageDataUrl": f"data:{mime};base64,{b64}",
        "isSvg": False,
    }


def _render_image(p: Path, lang: str = "en") -> dict[str, Any]:
    meta = _file_meta(p)
    st_size = int(meta.get("size") or 0)
    low_ext = p.suffix.lower()
    if low_ext == ".svg" and st_size > 30 * 1024 * 1024:
        with p.open("rb") as f:
            head_raw = f.read(MAX_SVG_SOURCE_CHARS)
        text = head_raw.decode("utf-8", errors="replace")
        out: dict[str, Any] = {
            "kind": "image",
            **meta,
            "mimeType": "image/svg+xml",
            "imageDataUrl": "",
            "svgSource": text,
            "svgTruncated": True,
            "isSvg": True,
        }
        out.update(_partial_preview_meta(st_size, "image"))
        return out
    if low_ext in {".tiff", ".tif"} or (low_ext != ".svg" and st_size > MAX_PREVIEW_IMAGE_BYTES):
        pymupdf = _get_pymupdf()
        with pymupdf.open(str(p)) as doc:
            if doc.page_count <= 0:
                raise ValueError(_tr(lang, "图片文件不包含可渲染页面。", "This image file contains no renderable pages."))
            pg = doc[0]
            rect = pg.rect
            scale = _compute_image_preview_scale(rect.width, rect.height)
            pix = pg.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            img_url, _ = _pixmap_to_data_url(pix)
            out = {
                "kind": "image",
                **meta,
                "mimeType": "image/jpeg" if img_url.startswith("data:image/jpeg") else "image/png",
                "imageDataUrl": img_url,
                "width": pix.width,
                "height": pix.height,
                "renderedVia": "pymupdf",
                "isSvg": False,
            }
            if st_size > LARGE_FILE_THRESHOLD_BYTES:
                out.update(_partial_preview_meta(st_size, "image"))
            return out
    return _render_image_bytes(p.read_bytes(), meta, low_ext, lang=lang)


def _ext_to_kind(ext: str) -> str:
    low = str(ext or "").lower()
    if low in IMAGE_EXTS:
        return "image"
    if low in {".xlsx", ".csv", ".tsv"}:
        return "spreadsheet"
    if low in MARKDOWN_EXTS:
        return "markdown"
    if low in HTML_EXTS:
        return "html"
    if low in MERMAID_EXTS:
        return "mermaid"
    if low == ".json":
        return "json"
    if low == ".jsonl":
        return "jsonl"
    if low in LATEX_EXTS:
        return "latex"
    if low in CONVERT_SHEET_EXTS:
        return "spreadsheet"
    if low in CONVERT_DOC_EXTS:
        return "pdf"
    return low.lstrip(".")


def _load_blob_payload(
    name: str,
    raw: bytes,
    local_path: Path | None = None,
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    prefer_mode: str = "",
    blob_key: str = "",
) -> dict[str, Any]:
    ext = Path(str(name or "")).suffix.lower()
    if ext not in SUPPORTED_EXTS:
        raise ValueError(_tr(
            lang,
            f"不支持的文件格式：{ext or '(无后缀)'}。目前支持 {', '.join(sorted(SUPPORTED_EXTS))}",
            f"Unsupported file format: {ext or '(none)'}. Supported: {', '.join(sorted(SUPPORTED_EXTS))}",
        ))
    meta = _bytes_meta(name, len(raw), local_path=local_path, lang=lang)
    if ext in IMAGE_EXTS:
        return _render_image_bytes(raw, meta, ext, lang=lang)
    if ext == ".pdf":
        return _render_pdf_bytes(
            raw,
            meta,
            page=page,
            zoom=zoom,
            include_toc=True,
            blob_key=blob_key,
            prefetch_extra=1,
            lang=lang,
        )
    if ext in OFFICE_LAYOUT_EXTS:
        return _render_office_layout_or_fast(
            local_path,
            raw,
            meta,
            ext,
            page=page,
            zoom=zoom,
            prefer_mode=prefer_mode,
            prefetch_extra=1,
            lang=lang,
        )
    if ext == ".xlsx":
        return _read_xlsx_bytes(
            raw,
            meta,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    if ext == ".csv":
        return _read_csv_bytes(
            raw,
            meta,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            delimiter=",",
            lang=lang,
        )
    if ext == ".tsv":
        return _read_delimited_bytes(
            raw,
            meta,
            delimiter="\t",
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    if ext in MARKDOWN_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="markdown", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext in HTML_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="html", max_chars=MAX_HTML_SOURCE_CHARS, lang=lang)
    if ext in MERMAID_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="mermaid", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext == ".json":
        return _render_json_bytes(raw, meta, lang=lang)
    if ext == ".jsonl":
        return _read_jsonl_bytes(raw, meta, row_offset=row_offset, query=query, lang=lang)
    if ext in LATEX_EXTS:
        return _render_latex_bytes(raw, meta, lang=lang)
    if ext in CONVERT_EXTS:
        return _render_converted_office(
            local_path,
            raw,
            meta,
            ext,
            page=page,
            zoom=zoom,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    raise ValueError(_tr(lang, f"暂不支持的格式：{ext}", f"Unsupported format: {ext}"))


MAX_DOC_CACHE_ITEMS = 8
MAX_DOC_CACHE_EST_BYTES = 24 * 1024 * 1024
_DOC_PAYLOAD_CACHE: OrderedDict[tuple[Any, ...], tuple[dict[str, Any], int]] = OrderedDict()
_DOC_CACHE_LOCK = threading.RLock()


def _estimate_payload_bytes(payload: dict[str, Any]) -> int:
    total = 0
    for k in ("imageDataUrl", "html", "source", "pretty", "svgSource", "plainText", "pageText"):
        v = payload.get(k)
        if isinstance(v, str):
            total += len(v)
    pf = payload.get("prefetchPages")
    if isinstance(pf, list):
        for item in pf:
            if isinstance(item, dict) and isinstance(item.get("imageDataUrl"), str):
                total += len(item["imageDataUrl"])
    return total


def _load_doc_payload_uncached(
    p: Path,
    ext: str,
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    prefer_mode: str = "",
) -> dict[str, Any]:
    if ext in IMAGE_EXTS:
        return _render_image(p, lang=lang)
    if ext == ".pdf":
        return _render_pdf_page(p, page=page, zoom=zoom, include_toc=True, prefetch_extra=1, lang=lang)
    if ext in OFFICE_LAYOUT_EXTS:
        return _render_office_layout_or_fast(
            p,
            None,
            _file_meta(p),
            ext,
            page=page,
            zoom=zoom,
            prefer_mode=prefer_mode,
            prefetch_extra=1,
            lang=lang,
        )
    if ext == ".xlsx":
        return _read_xlsx(
            p,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    if ext == ".csv":
        return _read_csv(
            p,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            delimiter=",",
            lang=lang,
        )
    if ext == ".tsv":
        return _read_delimited(
            p,
            delimiter="\t",
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    if ext in MARKDOWN_EXTS:
        return _render_text_markup_file(p, kind="markdown", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext in HTML_EXTS:
        return _render_text_markup_file(p, kind="html", max_chars=MAX_HTML_SOURCE_CHARS, lang=lang)
    if ext in MERMAID_EXTS:
        return _render_text_markup_file(p, kind="mermaid", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext == ".json":
        return _render_json_file(p, lang=lang)
    if ext == ".jsonl":
        return _read_jsonl(p, row_offset=row_offset, query=query, lang=lang)
    if ext in LATEX_EXTS:
        return _render_latex_file(p, lang=lang)
    if ext in CONVERT_EXTS:
        return _render_converted_office(
            p,
            None,
            _file_meta(p),
            ext,
            page=page,
            zoom=zoom,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
        )
    raise ValueError(_tr(lang, f"暂不支持的格式：{ext}", f"Unsupported format: {ext}"))


def _load_doc_payload(
    p: Path,
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
    prefer_mode: str = "",
) -> dict[str, Any]:
    try:
        st = p.stat()
        is_file = stat_mod.S_ISREG(st.st_mode)
    except OSError:
        st = None
        is_file = False
    if st is None or not is_file:
        raise FileNotFoundError(_tr(lang, f"文件不存在：{p}", f"File not found: {p}"))
    ext = p.suffix.lower()
    if ext not in SUPPORTED_EXTS:
        raise ValueError(_tr(
            lang,
            f"不支持的文件格式：{ext or '(无后缀)'}。目前支持 {', '.join(sorted(SUPPORTED_EXTS))}",
            f"Unsupported file format: {ext or '(none)'}. Supported: {', '.join(sorted(SUPPORTED_EXTS))}",
        ))
    cacheable = ext not in ({".xlsx", ".csv", ".tsv", ".jsonl"} | CONVERT_SHEET_EXTS)
    cache_key: tuple[Any, ...] | None = None
    if cacheable:
        cache_key = (
            str(p).lower(),
            st.st_mtime_ns,
            st.st_size,
            lang,
            int(page or 1),
            round(float(zoom or 1.5), 2),
            str(prefer_mode or "").strip().lower(),
        )
        with _DOC_CACHE_LOCK:
            hit = _DOC_PAYLOAD_CACHE.get(cache_key)
            if hit is not None:
                _DOC_PAYLOAD_CACHE.move_to_end(cache_key)
                return dict(hit[0])
    payload = _load_doc_payload_uncached(
        p,
        ext,
        page=page,
        zoom=zoom,
        sheet=sheet,
        row_offset=row_offset,
        query=query,
        column_filters=column_filters,
        lang=lang,
        prefer_mode=prefer_mode,
    )
    if (
        cache_key is not None
        and not payload.get("layoutPending")
        and payload.get("kind") != "office_fallback"
    ):
        est = _estimate_payload_bytes(payload)
        if est <= 10 * 1024 * 1024:
            with _DOC_CACHE_LOCK:
                _DOC_PAYLOAD_CACHE[cache_key] = (payload, est)
                _DOC_PAYLOAD_CACHE.move_to_end(cache_key)
                while len(_DOC_PAYLOAD_CACHE) > MAX_DOC_CACHE_ITEMS:
                    _DOC_PAYLOAD_CACHE.popitem(last=False)
                tot = sum(v[1] for v in _DOC_PAYLOAD_CACHE.values())
                while len(_DOC_PAYLOAD_CACHE) > 1 and tot > MAX_DOC_CACHE_EST_BYTES:
                    _, evicted = _DOC_PAYLOAD_CACHE.popitem(last=False)
                    tot -= evicted[1]
            return dict(payload)
    return payload


def _ok_result(text: str, structured: dict[str, Any]) -> Any:
    if _IS_WORKER_MODE:
        return _WorkerResult(structured, is_error=False)
    return types.CallToolResult(
        content=[types.TextContent(type="text", text=text)],
        structuredContent=structured,
    )


def _err_result(message: str) -> Any:
    if _IS_WORKER_MODE:
        return _WorkerResult({"ok": False, "error": message}, is_error=True)
    return types.CallToolResult(
        content=[types.TextContent(type="text", text=message)],
        structuredContent={"ok": False, "error": message},
        isError=True,
    )


@mcp.resource(
    APP_URI,
    name="Doc & Image Viewer",
    mime_type="text/html;profile=mcp-app",
    meta={"ui": {"prefersBorder": False}},
)
def app_html() -> str:
    try:
        mtime = APP_HTML_PATH.stat().st_mtime
        if _APP_HTML_CACHE["mtime"] == mtime and _APP_HTML_CACHE["text"]:
            return _APP_HTML_CACHE["text"]
        text = APP_HTML_PATH.read_text(encoding="utf-8")
        _APP_HTML_CACHE["mtime"] = mtime
        _APP_HTML_CACHE["text"] = text
        return text
    except Exception:
        return APP_HTML_PATH.read_text(encoding="utf-8")


@mcp.tool(
    name="open_document",
    title="Doc & Image Viewer",
    description="Open and preview local images (.svg, .png, .jpg, .webp, .gif, .bmp, .ico, .tiff), PDF (.pdf), Word (.docx), Excel (.xlsx/.csv/.tsv with search & column filtering), PPT (.pptx), Markdown (.md/.markdown with offline Mermaid), HTML (.html/.htm sandboxed), Mermaid (.mmd/.mermaid), JSON/JSONL (.json/.jsonl), LaTeX (.tex/.ltx), and WPS/ODF/Legacy Office (.doc/.xls/.ppt/.wps/.dps/.et/.odt/.ods via LibreOffice when installed) inline in Antigravity chat and sync the active viewer panel.",
    meta=INLINE_META,
)
def open_document(
    path: str = "",
    workspace: str = "",
    page: int = 1,
    conversation_id: str = "",
    scope: str = "",
    lang: str = "",
    query: str = "",
    column_filters: dict[str, str] | None = None,
) -> types.CallToolResult:
    state = _load_state()
    eff_lang = _resolve_lang(lang, state)
    lang_pref = _get_lang_pref(state)
    try:
        ws = _resolve_workspace(workspace)
        convs = _list_conversations(30)
        eff_scope, eff_cid = _resolve_scope_and_conv(scope, conversation_id, convs)
        if eff_scope == "conversation" and eff_cid:
            docs = _scan_conversation_docs(eff_cid, ws, lang=eff_lang)
        else:
            docs = _scan_docs(ws)
        target: Path | None = None
        selection_ts = 0.0
        effective_page = max(1, int(page or 1))
        if path:
            cand = _normalize_local_path(path, base_dir=ws)
            if cand and cand.is_file():
                target = cand
                if eff_cid:
                    selection_ts = _record_conv_selection(eff_cid, target, effective_page)
            else:
                return _err_result(_tr(eff_lang, f"找不到指定文件：{path}", f"File not found: {path}"))
        else:
            if eff_scope == "conversation":
                conv_sel = (
                    state.get("convSelections", {}).get(eff_cid)
                    if eff_cid and isinstance(state.get("convSelections"), dict)
                    else None
                )
                if isinstance(conv_sel, dict) and conv_sel.get("path"):
                    cand = _normalize_local_path(str(conv_sel["path"]))
                    if cand and cand.is_file() and cand.suffix.lower() in SUPPORTED_EXTS:
                        target = cand
                        selection_ts = float(conv_sel.get("ts") or 0.0)
                        if not page or int(page) <= 1:
                            effective_page = max(1, int(conv_sel.get("page") or 1))
                if target is None and docs:
                    cand = _normalize_local_path(docs[0]["path"])
                    if cand and cand.is_file():
                        target = cand
            else:
                for rf in state.get("recentFiles", []):
                    cand = _normalize_local_path(rf)
                    if cand and cand.is_file() and cand.suffix.lower() in SUPPORTED_EXTS:
                        target = cand
                        break
                if target is None and docs:
                    cand = _normalize_local_path(docs[0]["path"])
                    if cand and cand.is_file():
                        target = cand

        _record_recent(workspace=ws, file_path=target)

        doc_data: dict[str, Any] | None = None
        needs_full_load = False
        if target is not None:
            ext = target.suffix.lower()
            if ext in IMAGE_EXTS:
                if target.stat().st_size <= 220_000 and ext not in {".tiff", ".tif"}:
                    rendered = _render_image(target, lang=eff_lang)
                    img_len = len(rendered.get("imageDataUrl", ""))
                    src_len = len(rendered.get("svgSource", ""))
                    if img_len + src_len > MAX_OPEN_DOC_IMAGE_URL_LEN + 80_000:
                        meta = _file_meta(target)
                        doc_data = {"kind": "image", **meta, "isSvg": ext == ".svg", "deferred": True}
                        needs_full_load = True
                    else:
                        doc_data = rendered
                else:
                    meta = _file_meta(target)
                    doc_data = {"kind": "image", **meta, "isSvg": ext == ".svg", "deferred": True}
                    needs_full_load = True
            elif ext == ".pdf":
                rendered = _render_pdf_page(target, page=effective_page, zoom=1.0, include_toc=True, prefetch_extra=0, lang=eff_lang)
                img_url = rendered.get("imageDataUrl", "")
                if len(img_url) > MAX_OPEN_DOC_IMAGE_URL_LEN:
                    rendered.pop("imageDataUrl", None)
                    needs_full_load = True
                elif len(rendered.get("pageText", "")) > 20_000:
                    rendered["pageText"] = rendered["pageText"][:20_000]
                    needs_full_load = True
                doc_data = rendered
            elif ext in OFFICE_LAYOUT_EXTS:
                cached_pdf, cached_via = _lookup_cached_office_file(target, None, ext, "pdf")
                meta = _file_meta(target)
                if cached_pdf is not None:
                    rendered = _render_pdf_page(
                        cached_pdf,
                        page=effective_page,
                        zoom=1.25,
                        include_toc=True,
                        prefetch_extra=0,
                        lang=eff_lang,
                        source_size=meta["size"],
                    )
                    rendered.update({
                        "name": meta["name"],
                        "path": meta["path"],
                        "ext": meta["ext"],
                        "size": meta["size"],
                        "sizeText": meta["sizeText"],
                        "mtime": meta["mtime"],
                        "convertedFrom": ext.lstrip("."),
                        "convertedVia": cached_via or "ms_office",
                        "convertedPath": str(cached_pdf).replace("\\", "/"),
                        "supportsFastMode": True,
                    })
                    if ext == ".pptx":
                        notes = _extract_pptx_notes_fast(target, None)
                        if notes:
                            rendered["slideNotes"] = notes
                    if len(rendered.get("imageDataUrl", "")) > MAX_OPEN_DOC_IMAGE_URL_LEN:
                        rendered.pop("imageDataUrl", None)
                        needs_full_load = True
                    elif len(rendered.get("pageText", "")) > 20_000:
                        rendered["pageText"] = rendered["pageText"][:20_000]
                        needs_full_load = True
                    doc_data = rendered
                else:
                    # Start background 1:1 pre-conversion immediately while returning fast placeholder.
                    _trigger_office_bg_convert(target, None, ext, "pdf")
                    doc_data = {
                        "kind": _ext_to_kind(ext),
                        **meta,
                        "deferred": True,
                    }
                    needs_full_load = True
            elif ext in (MARKUP_EXTS | {".json"} | LATEX_EXTS) and target.stat().st_size <= 256 * 1024:
                doc_data = _load_doc_payload(target, lang=eff_lang)
                needs_full_load = False
            elif ext in {".xlsx", ".csv", ".tsv"} and (str(query or "").strip() or _normalize_column_filters(column_filters)):
                rendered = _load_doc_payload(
                    target,
                    page=effective_page,
                    sheet="",
                    row_offset=0,
                    query=query,
                    column_filters=column_filters,
                    lang=eff_lang,
                )
                doc_data = rendered
                needs_full_load = False
            else:
                meta = _file_meta(target)
                doc_data = {
                    "kind": _ext_to_kind(ext),
                    **meta,
                    "deferred": True,
                }
                needs_full_load = True

        scope_text = (
            _tr(eff_lang, f"对话 {eff_cid[:8]}", f"chat {eff_cid[:8]}")
            if eff_scope == "conversation" and eff_cid
            else _tr(eff_lang, f"工作区 {ws}", f"workspace {ws}")
        )
        summary = (
            _tr(
                eff_lang,
                f"已在文档预览器中打开：{target}（{scope_text}，共 {len(docs)} 项）",
                f"Opened in Doc & Image Viewer: {target} ({scope_text}, {len(docs)} item(s))",
            )
            if target
            else _tr(
                eff_lang,
                f"已打开文档预览器（{scope_text}，暂无可预览文件）",
                f"Opened Doc & Image Viewer ({scope_text}, no previewable files)",
            )
        )
        structured: dict[str, Any] = {
            "ok": True,
            "scope": eff_scope,
            "conversationId": eff_cid,
            "conversations": convs,
            "workspace": str(ws).replace("\\", "/"),
            "docs": docs,
            "recentFiles": [x.replace("\\", "/") for x in _load_state().get("recentFiles", [])[:10]],
            "document": doc_data,
            "requestedPage": effective_page,
            "selectionTs": selection_ts,
            "sidebarWidth": _get_sidebar_width(state),
            "language": lang_pref,
            "needsFullLoad": needs_full_load,
        }
        return _ok_result(summary, structured)
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"打开文档失败：{exc}", f"Failed to open document: {exc}"))


@mcp.tool(
    name="open_viewer",
    title="Doc & Image Viewer",
    description="Open the full-page Doc & Image Viewer from the left sidebar Plugins menu. Prefer open_document when previewing a specific file inside a conversation.",
    meta=GLOBAL_META,
)
def open_viewer(
    path: str = "",
    workspace: str = "",
    page: int = 1,
    conversation_id: str = "",
    scope: str = "",
    lang: str = "",
    query: str = "",
    column_filters: dict[str, str] | None = None,
) -> types.CallToolResult:
    return open_document(
        path=path,
        workspace=workspace,
        page=page,
        conversation_id=conversation_id,
        scope=scope,
        lang=lang,
        query=query,
        column_filters=column_filters,
    )


@mcp.tool(
    name="app_list_conversations",
    title="List recent conversations",
    description="List recent local Antigravity conversations for switching in the viewer.",
    meta=APP_ONLY_META,
)
def app_list_conversations(workspace: str = "") -> types.CallToolResult:
    try:
        convs = _list_conversations(30)
        return _ok_result(
            f"{len(convs)} conversations",
            {"ok": True, "conversations": convs},
        )
    except Exception as exc:
        eff_lang = _resolve_lang()
        return _err_result(_tr(eff_lang, f"读取对话列表失败：{exc}", f"Failed to list conversations: {exc}"))


@mcp.tool(
    name="app_list_docs",
    title="List conversation or workspace documents",
    description="List supported image, PDF, Office, WPS/ODF, Markdown, HTML, Mermaid, JSON/JSONL, and LaTeX files in a conversation or workspace directory.",
    meta=APP_ONLY_META,
)
def app_list_docs(workspace: str = "", conversation_id: str = "", scope: str = "", lang: str = "") -> types.CallToolResult:
    state = _load_state()
    eff_lang = _resolve_lang(lang, state)
    try:
        ws = _resolve_workspace(workspace)
        convs = _list_conversations(30)
        req_scope = str(scope or "").strip().lower()
        if req_scope == "conversation" or (req_scope != "workspace" and conversation_id):
            eff_scope, eff_cid = _resolve_scope_and_conv("conversation", conversation_id, convs)
        else:
            eff_scope, eff_cid = _resolve_scope_and_conv("workspace", conversation_id, convs)
        if eff_scope == "conversation" and eff_cid:
            docs = _scan_conversation_docs(eff_cid, ws, lang=eff_lang)
        else:
            docs = _scan_docs(ws)
        _record_recent(workspace=ws)
        latest_state = _load_state()
        return _ok_result(
            f"{len(docs)} docs ({eff_scope})",
            {
                "ok": True,
                "scope": eff_scope,
                "conversationId": eff_cid,
                "conversations": convs,
                "workspace": str(ws).replace("\\", "/"),
                "docs": docs,
                "sidebarWidth": _get_sidebar_width(latest_state),
                "language": _get_lang_pref(latest_state),
                "recentFiles": [x.replace("\\", "/") for x in latest_state.get("recentFiles", [])[:10]],
            },
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"扫描文件失败：{exc}", f"Failed to scan files: {exc}"))


@mcp.tool(
    name="app_load_doc",
    title="Load document content",
    description="Render and return a PDF page, Word document, spreadsheet slice (with optional search and column filters), image, PPT presentation, Markdown, HTML, or Mermaid file.",
    meta=APP_ONLY_META,
)
def app_load_doc(
    path: str,
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, str] | None = None,
    lang: str = "",
    prefer_mode: str = "",
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        ws = _resolve_workspace()
        p = _normalize_local_path(path, base_dir=ws)
        if p is None:
            return _err_result(_tr(eff_lang, "请提供有效的文件路径。", "Please provide a valid file path."))
        payload = _load_doc_payload(
            p,
            page=page,
            zoom=zoom,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=eff_lang,
            prefer_mode=prefer_mode,
        )
        _record_recent(file_path=p)
        return _ok_result(f"loaded {p.name}", {"ok": True, "document": payload})
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"读取文档失败：{exc}", f"Failed to load document: {exc}"))


@mcp.tool(
    name="view_file",
    title="Doc & Image Viewer",
    description="Default file viewer entrypoint for supported image, PDF, Office, WPS/ODF, Legacy Office, Markdown, HTML, and Mermaid formats.",
    meta=FILE_META,
)
def view_file(file: dict[str, Any] | None = None) -> types.CallToolResult:
    state = _load_state()
    eff_lang = _resolve_lang("", state)
    try:
        info = file if isinstance(file, dict) else {}
        ruri = str(info.get("resourceUri") or info.get("uri") or "").strip()
        fname = str(info.get("name") or "").strip()
        if not fname and ruri:
            fname = Path(unquote(urlparse(ruri).path or "")).name
        ws = _resolve_workspace()
        # Fast path: do NOT synchronously call LS ListConversations or scan transcripts/workspace.
        # The file viewer sidebar starts collapsed; frontend loads the file immediately via
        # resourceUri and resolves local path / sidebar lists lazily in the background.
        return _ok_result(
            _tr(eff_lang, f"正在打开：{fname or '文件'}", f"Opening: {fname or 'file'}"),
            {
                "ok": True,
                "isFileEntry": True,
                "fileEntry": {
                    "name": fname,
                    "resourceUri": ruri,
                    "fallbackPath": "",
                },
                "scope": "conversation",
                "conversationId": "",
                "conversations": [],
                "workspace": str(ws).replace("\\", "/"),
                "docs": [],
                "recentFiles": [x.replace("\\", "/") for x in state.get("recentFiles", [])[:10]],
                "sidebarWidth": _get_sidebar_width(state),
                "language": _get_lang_pref(state),
                "document": None,
                "needsFullLoad": False,
            },
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"初始化文件预览失败：{exc}", f"Failed to initialize file viewer: {exc}"))


@mcp.tool(
    name="app_put_blob_chunk",
    title="Upload file blob chunk",
    description="Upload chunks of an antigravity-file resource into the in-memory cache.",
    meta=APP_ONLY_META,
)
def app_put_blob_chunk(
    blob_key: str,
    name: str,
    chunk_b64: str,
    index: int = 0,
    total: int = 1,
) -> types.CallToolResult:
    eff_lang = _resolve_lang()
    try:
        key = str(blob_key or "").strip()
        if not key:
            return _err_result(_tr(eff_lang, "缺少 blob_key。", "Missing blob_key."))
        now = time.time()
        stale_keys = [
            k for k, v in _BLOB_STAGING.items() if now - float(v.get("ts", 0.0)) > 120.0
        ]
        for k in stale_keys:
            _BLOB_STAGING.pop(k, None)
        while len(_BLOB_STAGING) >= 8 and key not in _BLOB_STAGING:
            oldest = min(_BLOB_STAGING.keys(), key=lambda k: float(_BLOB_STAGING[k].get("ts", 0.0)))
            _BLOB_STAGING.pop(oldest, None)

        tot = max(1, int(total or 1))
        idx = int(index or 0)
        if idx < 0 or idx >= tot:
            return _err_result(_tr(eff_lang, f"分块索引越界：{idx}/{tot}", f"Chunk index out of range: {idx}/{tot}"))

        slot = _BLOB_STAGING.get(key)
        if slot is None or slot.get("total") != tot:
            slot = {"name": name, "total": tot, "chunks": {}, "ts": now}
            _BLOB_STAGING[key] = slot
        slot["ts"] = now
        slot["name"] = name or slot.get("name", "")
        slot["chunks"][idx] = str(chunk_b64 or "")

        received = len(slot["chunks"])
        if received < tot:
            return _ok_result(
                f"chunk {idx + 1}/{tot}",
                {"ok": True, "complete": False, "received": received, "total": tot},
            )

        joined = "".join(slot["chunks"][i] for i in range(tot))
        _BLOB_STAGING.pop(key, None)
        raw = base64.b64decode(joined)
        if len(raw) > MAX_SINGLE_BLOB_BYTES:
            return _err_result(_tr(
                eff_lang,
                f"文件大小超过内存预览上限（{_format_size(MAX_SINGLE_BLOB_BYTES)}）。",
                f"File exceeds in-memory preview limit ({_format_size(MAX_SINGLE_BLOB_BYTES)}).",
            ))
        _put_blob_cache(key, name, raw, local_path=None, matched_cid="")
        return _ok_result(
            f"uploaded {len(raw)} bytes",
            {
                "ok": True,
                "complete": True,
                "size": len(raw),
                "matchedPath": "",
                "matchedConversationId": "",
            },
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"上传文件分块失败：{exc}", f"Failed to upload file chunk: {exc}"))


@mcp.tool(
    name="app_load_blob",
    title="Load document from memory blob",
    description="Render a PDF, image, Office, Markdown, HTML, or Mermaid document from the in-memory cache or base64 data (with optional spreadsheet search and column filters).",
    meta=APP_ONLY_META,
)
def app_load_blob(
    blob_key: str,
    name: str = "",
    blob_b64: str = "",
    page: int = 1,
    zoom: float = 1.5,
    sheet: str = "",
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, str] | None = None,
    lang: str = "",
    prefer_mode: str = "",
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        key = str(blob_key or "").strip()
        if not key:
            return _err_result(_tr(eff_lang, "缺少 blob_key。", "Missing blob_key."))
        if blob_b64:
            raw = base64.b64decode(blob_b64)
            if len(raw) > MAX_SINGLE_BLOB_BYTES:
                return _err_result(_tr(
                    eff_lang,
                    f"文件大小超过内存预览上限（{_format_size(MAX_SINGLE_BLOB_BYTES)}）。",
                    f"File exceeds in-memory preview limit ({_format_size(MAX_SINGLE_BLOB_BYTES)}).",
                ))
            eff_name = name or _tr(eff_lang, "未命名文件", "Untitled")
            local_path = None
            matched_cid = ""
            _put_blob_cache(key, eff_name, raw, local_path=None, matched_cid="")
        else:
            entry = _get_blob_cache(key)
            if entry is None:
                return _ok_result(
                    "cache miss",
                    {"ok": False, "cacheMiss": True, "error": _tr(eff_lang, "内存缓存已过期", "In-memory cache expired")},
                )
            raw = entry["data"]
            eff_name = name or str(entry.get("name") or _tr(eff_lang, "未命名文件", "Untitled"))
            local_path = entry.get("localPath")
            matched_cid = str(entry.get("matchedCid") or "")

        payload = _load_blob_payload(
            eff_name,
            raw,
            local_path=local_path,
            page=page,
            zoom=zoom,
            sheet=sheet,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=eff_lang,
            prefer_mode=prefer_mode,
            blob_key=key,
        )
        payload["blobKey"] = key
        if local_path is not None:
            _record_recent(file_path=local_path)
        return _ok_result(
            f"loaded {eff_name}",
            {
                "ok": True,
                "document": payload,
                "matchedConversationId": matched_cid,
            },
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"读取内存文档失败：{exc}", f"Failed to load in-memory document: {exc}"))


_RESOLVE_MISS_CACHE: dict[tuple[str, int], float] = {}


@mcp.tool(
    name="app_resolve_local_file",
    title="Resolve local path for file viewer resource",
    description="Match a local file path by filename, byte size, and header bytes.",
    meta=APP_ONLY_META,
)
def app_resolve_local_file(
    name: str,
    size: int = -1,
    head_b64: str = "",
    workspace: str = "",
    resource_uri: str = "",
) -> types.CallToolResult:
    eff_lang = _resolve_lang()
    try:
        if resource_uri:
            uri_raw = str(resource_uri).strip()
            direct_cand: Path | None = None
            if uri_raw.lower().startswith("file://"):
                direct_cand = _normalize_local_path(uri_raw)
            else:
                parsed = urlparse(uri_raw)
                decoded = unquote(parsed.path or "")
                if len(decoded) >= 3 and decoded[0] == "/" and decoded[2] == ":":
                    decoded = decoded[1:]
                if decoded:
                    cand_p = _normalize_local_path(decoded)
                    if cand_p is not None and cand_p.is_file():
                        direct_cand = cand_p
            if direct_cand is not None and direct_cand.is_file():
                _record_recent(file_path=direct_cand)
                return _ok_result(
                    f"resolved {name}",
                    {
                        "ok": True,
                        "path": str(direct_cand).replace("\\", "/"),
                        "mtime": _file_meta(direct_cand)["mtime"],
                        "conversationId": "",
                        "docs": None,
                    },
                )
        clean_name = Path(str(name or "")).name.lower()
        miss_key = (clean_name, int(size if size is not None else -1))
        now = time.time()
        if clean_name and now - float(_RESOLVE_MISS_CACHE.get(miss_key, 0.0)) < 60.0:
            return _ok_result(
                f"cached miss {name}",
                {"ok": True, "path": "", "mtime": "", "conversationId": "", "docs": None},
            )
        head_bytes = base64.b64decode(head_b64) if head_b64 else None
        ws = _resolve_workspace(workspace)
        # Fast path: match recentFiles and workspace WITHOUT calling _list_conversations (saves ~1.15s!)
        local_path, matched_cid = _resolve_matching_local_file(
            name,
            size_hint=size,
            head_bytes=head_bytes,
            workspace=ws,
            convs=[],
        )
        # Slow fallback only if not found in recentFiles or workspace
        if local_path is None:
            convs = _list_conversations(5)
            local_path, matched_cid = _resolve_matching_local_file(
                name,
                size_hint=size,
                head_bytes=head_bytes,
                workspace=ws,
                convs=convs,
            )
        mtime = ""
        if local_path is not None:
            _RESOLVE_MISS_CACHE.pop(miss_key, None)
            _record_recent(file_path=local_path)
            mtime = _file_meta(local_path)["mtime"]
        else:
            if len(_RESOLVE_MISS_CACHE) > 200:
                _RESOLVE_MISS_CACHE.clear()
            _RESOLVE_MISS_CACHE[miss_key] = now
        return _ok_result(
            f"resolved {name}",
            {
                "ok": True,
                "path": str(local_path).replace("\\", "/") if local_path else "",
                "mtime": mtime,
                "conversationId": matched_cid,
                "docs": None,
            },
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"匹配本地文件失败：{exc}", f"Failed to resolve local file: {exc}"))


@mcp.tool(
    name="app_get_pdf_batch",
    title="Load PDF page batch",
    description="Render a batch of consecutive PDF pages for continuous scroll mode.",
    meta=APP_ONLY_META,
)
def app_get_pdf_batch(
    path: str = "",
    start_page: int = 1,
    count: int = 5,
    zoom: float = 1.5,
    blob_key: str = "",
    lang: str = "",
    max_pages: int = 0,
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        clamped_zoom = max(0.5, min(3.0, float(zoom or 1.5)))
        batch_count = max(1, min(6, int(count or 5)))
        pages: list[dict[str, Any]] = []

        src_path: Path | None = None
        raw_bytes: bytes | None = None
        eff_blob_key = ""
        display_path = ""
        if blob_key:
            entry = _get_blob_cache(blob_key)
            if entry is not None:
                raw_bytes = entry["data"]
                eff_blob_key = blob_key
                lp = entry.get("localPath")
                display_path = str(lp).replace("\\", "/") if lp else ""
            elif not path:
                return _ok_result(
                    "cache miss",
                    {"ok": False, "cacheMiss": True, "error": _tr(eff_lang, "内存缓存已过期", "In-memory cache expired")},
                )

        if raw_bytes is None:
            ws = _resolve_workspace()
            p = _normalize_local_path(path, base_dir=ws)
            if p is None or not p.is_file():
                return _err_result(_tr(eff_lang, f"找不到 PDF 文件：{path}", f"PDF file not found: {path}"))
            if p.suffix.lower() != ".pdf":
                return _err_result(_tr(eff_lang, "批量渲染仅适用于 PDF 文件。", "Batch rendering is only supported for PDF files."))
            src_path = p
            display_path = str(p).replace("\\", "/")

        pymupdf = _get_pymupdf()

        def _render_batch(doc: Any) -> int:
            total_pg = doc.page_count
            effective_total = total_pg
            if max_pages and int(max_pages) > 0:
                effective_total = min(effective_total, int(max_pages))
            try:
                src_size = len(raw_bytes) if raw_bytes is not None else (src_path.stat().st_size if src_path is not None else 0)
            except OSError:
                src_size = 0
            if src_size > LARGE_FILE_THRESHOLD_BYTES and total_pg > LARGE_PDF_PREVIEW_PAGES:
                effective_total = min(effective_total, LARGE_PDF_PREVIEW_PAGES)
            req_start = max(1, int(start_page or 1))
            if req_start > effective_total:
                return effective_total
            start_idx = max(0, req_start - 1)
            end_idx = min(effective_total, start_idx + batch_count)
            mat = pymupdf.Matrix(clamped_zoom, clamped_zoom)
            for idx in range(start_idx, end_idx):
                pg = doc[idx]
                pix = pg.get_pixmap(matrix=mat, alpha=False)
                img_url, _ = _pixmap_to_data_url(pix)
                pages.append(
                    {
                        "page": idx + 1,
                        "width": pix.width,
                        "height": pix.height,
                        "imageDataUrl": img_url,
                    }
                )
            return effective_total

        total = _with_pdf_doc(src_path, raw_bytes, eff_blob_key, _render_batch)
        return _ok_result(
            f"rendered {len(pages)} pages",
            {"ok": True, "path": display_path, "pageCount": total, "pages": pages},
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"批量渲染 PDF 失败：{exc}", f"Failed to batch-render PDF: {exc}"))


@mcp.tool(
    name="app_open_in_system",
    title="Open or reveal file in OS",
    description="Open a local file with the OS default application or reveal it in the system file manager.",
    meta=APP_ONLY_META,
)
def app_open_in_system(path: str, mode: str = "open", lang: str = "") -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        ws = _resolve_workspace()
        p = _normalize_local_path(path, base_dir=ws)
        if p is None or not p.exists():
            return _err_result(_tr(eff_lang, f"文件不存在：{path}", f"File not found: {path}"))
        if mode == "reveal":
            if sys.platform == "win32":
                subprocess.Popen(["explorer.exe", f"/select,{str(p)}"])
            elif sys.platform == "darwin":
                subprocess.Popen(["open", "-R", str(p)])
            else:
                subprocess.Popen(["xdg-open", str(p.parent)])
            return _ok_result(
                _tr(eff_lang, f"已在文件管理器中定位：{p}", f"Revealed in file manager: {p}"),
                {"ok": True, "action": "reveal", "path": str(p)},
            )
        if not p.is_file():
            return _err_result(_tr(eff_lang, f"目标不是文件：{p}", f"Target is not a file: {p}"))
        if sys.platform == "win32":
            os.startfile(str(p))  # type: ignore[attr-defined]
        elif sys.platform == "darwin":
            subprocess.Popen(["open", str(p)])
        else:
            subprocess.Popen(["xdg-open", str(p)])
        return _ok_result(
            _tr(eff_lang, f"已调用系统默认程序打开：{p}", f"Opened with system default app: {p}"),
            {"ok": True, "action": "open", "path": str(p)},
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"调用系统打开失败：{exc}", f"Failed to open in system: {exc}"))


@mcp.tool(
    name="app_save_prefs",
    title="Save viewer UI preferences",
    description="Persist viewer UI preferences such as sidebar width and interface language (auto, zh-CN, or en).",
    meta=APP_ONLY_META,
)
def app_save_prefs(sidebar_width: int = 0, language: str = "") -> types.CallToolResult:
    eff_lang = _resolve_lang(language)
    try:
        state = _load_state()
        if sidebar_width and int(sidebar_width) > 0:
            state["sidebarWidth"] = max(150, min(760, int(sidebar_width)))
        if language:
            norm_lang = _normalize_lang_pref(language)
            if norm_lang not in VALID_LANG_PREFS:
                return _err_result(_tr(
                    eff_lang,
                    f"不支持的语言选项：{language}",
                    f"Unsupported language option: {language}",
                ))
            state["language"] = norm_lang
        _save_state(state)
        saved_width = _get_sidebar_width(state)
        saved_lang = _get_lang_pref(state)
        return _ok_result(
            f"saved prefs (width={saved_width}, language={saved_lang})",
            {"ok": True, "sidebarWidth": saved_width, "language": saved_lang},
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"保存界面设置失败：{exc}", f"Failed to save preferences: {exc}"))


@mcp.tool(
    name="app_compile_latex",
    title="Compile LaTeX to cached PDF",
    description="Compile a local or cached LaTeX (.tex/.ltx) file to PDF inside plugin_data/doc-viewer/cache using -no-shell-escape and return the rendered first page.",
    meta=APP_ONLY_META,
)
def app_compile_latex(
    path: str = "",
    blob_key: str = "",
    compiler: str = "",
    page: int = 1,
    zoom: float = 1.5,
    lang: str = "",
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        src_path: Path | None = None
        raw_bytes: bytes | None = None
        meta: dict[str, Any] = {}
        if path:
            ws = _resolve_workspace()
            cand = _normalize_local_path(path, base_dir=ws)
            if cand is None or not cand.is_file():
                return _err_result(_tr(eff_lang, f"找不到 LaTeX 文件：{path}", f"LaTeX file not found: {path}"))
            if cand.suffix.lower() not in LATEX_EXTS:
                return _err_result(_tr(eff_lang, "仅支持编译 .tex / .ltx 文件。", "Only .tex / .ltx files can be compiled."))
            src_path = cand
            meta = _file_meta(cand)
        elif blob_key:
            entry = _get_blob_cache(blob_key)
            if entry is None:
                return _ok_result(
                    "cache miss",
                    {"ok": False, "cacheMiss": True, "error": _tr(eff_lang, "内存缓存已过期", "In-memory cache expired")},
                )
            raw_bytes = entry["data"]
            lp = entry.get("localPath")
            src_path = lp if lp is not None and lp.is_file() else None
            meta = _bytes_meta(str(entry.get("name") or "document.tex"), len(raw_bytes), local_path=src_path, lang=eff_lang)
        else:
            return _err_result(_tr(eff_lang, "请提供文件路径或 blob_key。", "Please provide a file path or blob_key."))

        pdf_path, comp_used, err_msg = _compile_latex_to_pdf(src_path, raw_bytes, compiler_name=compiler, lang=eff_lang)
        if pdf_path is None:
            return _err_result(_tr(
                eff_lang,
                f"LaTeX 编译失败（{comp_used or '无编译器'}）：{err_msg}",
                f"LaTeX compile failed ({comp_used or 'no compiler'}): {err_msg}",
            ))
        rendered = _render_pdf_page(pdf_path, page=page, zoom=zoom, include_toc=True, lang=eff_lang)
        rendered.update({
            "name": meta.get("name") or rendered.get("name"),
            "path": meta.get("path") or "",
            "ext": meta.get("ext") or "tex",
            "size": meta.get("size", rendered.get("size")),
            "sizeText": meta.get("sizeText", rendered.get("sizeText")),
            "mtime": meta.get("mtime", rendered.get("mtime")),
            "compiledFrom": "latex",
            "compiledVia": comp_used,
            "compiledPdfPath": str(pdf_path).replace("\\", "/"),
            "blobKey": blob_key or "",
        })
        return _ok_result(
            _tr(eff_lang, f"已通过 {comp_used} 编译预览 PDF", f"Compiled PDF preview with {comp_used}"),
            {"ok": True, "document": rendered, "compiler": comp_used},
        )
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"编译 LaTeX 失败：{exc}", f"Failed to compile LaTeX: {exc}"))


@mcp.tool(
    name="app_get_mermaid_js",
    title="Load offline Mermaid bundle on demand",
    description="Return the local vendor/mermaid.min.js bundle so app.html stays small and fast for non-Mermaid files.",
    meta=APP_ONLY_META,
)
def app_get_mermaid_js() -> types.CallToolResult:
    try:
        mpath = PLUGIN_ROOT / "vendor" / "mermaid.min.js"
        if not mpath.is_file():
            return _ok_result("missing", {"ok": False, "missing": True, "error": "mermaid.min.js not found"})
        mtime = mpath.stat().st_mtime
        if _MERMAID_JS_CACHE["mtime"] == mtime and _MERMAID_JS_CACHE["text"]:
            text = _MERMAID_JS_CACHE["text"]
        else:
            text = mpath.read_text(encoding="utf-8")
            _MERMAID_JS_CACHE["mtime"] = mtime
            _MERMAID_JS_CACHE["text"] = text
        return _ok_result("ok", {"ok": True, "js": text})
    except Exception as exc:
        return _err_result(f"Failed to load mermaid.min.js: {exc}")


@mcp.tool(
    name="app_search_pdf",
    title="Search text across PDF pages",
    description="Case-insensitive full-text search across a cached PDF (including 1:1 rendered PPT/Word/LaTeX PDFs).",
    meta=APP_ONLY_META,
)
def app_search_pdf(
    path: str = "",
    blob_key: str = "",
    query: str = "",
    max_hits: int = 120,
    lang: str = "",
    max_pages: int = 0,
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        src_path: Path | None = None
        raw_bytes: bytes | None = None
        eff_blob_key = ""
        if blob_key and not path:
            entry = _get_blob_cache(blob_key)
            if entry is None:
                return _ok_result(
                    "cache miss",
                    {"ok": False, "cacheMiss": True, "error": _tr(eff_lang, "内存缓存已过期", "In-memory cache expired")},
                )
            raw_bytes = entry["data"]
            eff_blob_key = blob_key
        else:
            ws = _resolve_workspace()
            p = _normalize_local_path(path, base_dir=ws)
            if p is None or not p.is_file():
                return _err_result(_tr(eff_lang, f"找不到 PDF 文件：{path}", f"PDF file not found: {path}"))
            if p.suffix.lower() != ".pdf":
                return _err_result(_tr(eff_lang, "全文搜索仅适用于 PDF 文件。", "Full-text search is only supported for PDF files."))
            src_path = p

        try:
            src_size = len(raw_bytes) if raw_bytes is not None else (src_path.stat().st_size if src_path is not None else 0)
        except OSError:
            src_size = 0

        def _search_capped(doc: Any) -> dict[str, Any]:
            eff_max = doc.page_count
            if max_pages and int(max_pages) > 0:
                eff_max = min(eff_max, int(max_pages))
            if src_size > LARGE_FILE_THRESHOLD_BYTES and doc.page_count > LARGE_PDF_PREVIEW_PAGES:
                eff_max = min(eff_max, LARGE_PDF_PREVIEW_PAGES)
            return _search_pdf_doc(doc, query, max_hits=max_hits, max_pages=eff_max)

        res = _with_pdf_doc(src_path, raw_bytes, eff_blob_key, _search_capped)
        return _ok_result(f"matched {res.get('matchedPages', 0)} pages", res)
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"搜索 PDF 失败：{exc}", f"Failed to search PDF: {exc}"))


@mcp.tool(
    name="app_check_sync",
    title="Check conversation sync state",
    description="Check conversation file list and current preview sync state.",
    meta=APP_ONLY_META,
)
def app_check_sync(conversation_id: str = "") -> types.CallToolResult:
    try:
        info = _get_conv_sync_info(conversation_id)
        return _ok_result("sync ok", info)
    except Exception as exc:
        eff_lang = _resolve_lang()
        return _err_result(_tr(eff_lang, f"检查同步状态失败：{exc}", f"Failed to check sync state: {exc}"))


def _run_worker() -> None:
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    handlers = {
        "open_document": open_document,
        "open_viewer": open_viewer,
        "view_file": view_file,
        "app_list_docs": app_list_docs,
        "app_list_conversations": app_list_conversations,
        "app_load_doc": app_load_doc,
        "app_put_blob_chunk": app_put_blob_chunk,
        "app_load_blob": app_load_blob,
        "app_resolve_local_file": app_resolve_local_file,
        "app_get_pdf_batch": app_get_pdf_batch,
        "app_open_in_system": app_open_in_system,
        "app_save_prefs": app_save_prefs,
        "app_get_mermaid_js": app_get_mermaid_js,
        "app_check_sync": app_check_sync,
        "app_compile_latex": app_compile_latex,
        "app_search_pdf": app_search_pdf,
    }

    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        req_id: Any = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            tool = str(req.get("tool") or "")
            args = req.get("args") or {}
            if not isinstance(args, dict):
                args = {}
            fn = handlers.get(tool)
            if fn is None:
                payload = {"ok": False, "error": f"Unsupported tool: {tool}"}
            else:
                res = fn(**args)
                sc = getattr(res, "structured_content", None)
                if sc is None:
                    sc = getattr(res, "structuredContent", None)
                is_err = bool(getattr(res, "is_error", getattr(res, "isError", False)))
                if isinstance(sc, dict):
                    payload = sc
                elif is_err:
                    payload = {"ok": False, "error": "Tool execution failed"}
                else:
                    payload = {"ok": True}
        except Exception as exc:
            payload = {"ok": False, "error": str(exc)}
        sys.stdout.write(json.dumps({"id": req_id, "result": payload}, ensure_ascii=False) + "\n")
        sys.stdout.flush()


def _start_background_prewarm() -> None:
    def _warm() -> None:
        time.sleep(0.15)
        for fn in (_get_pymupdf, _detect_win_com_apps, _find_latex_compilers):
            try:
                fn()
            except Exception:
                pass

    t = threading.Thread(target=_warm, name="dv-prewarm", daemon=True)
    t.start()


if __name__ == "__main__":
    _start_background_prewarm()
    if "--worker" in sys.argv[1:]:
        _run_worker()
    else:
        mcp.run(transport="stdio")
