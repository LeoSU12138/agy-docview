"""Local PDF & Office Document Viewer MCP App server for Antigravity."""

from __future__ import annotations

import base64
import csv
import ctypes
import io
import json
import locale
import os
import re
import subprocess
import sys
import time
import urllib.request
from collections import OrderedDict, deque
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

import mammoth
import mcp.types as types
import openpyxl
import pymupdf
from docx import Document as DocxDocument
from mcp.server import MCPServer
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

PLUGIN_ROOT = Path(__file__).resolve().parent
APP_HTML_PATH = PLUGIN_ROOT / "app.html"
STATE_DIR = Path.home() / ".gemini" / "antigravity" / "plugin_data" / "doc-viewer"
STATE_FILE = STATE_DIR / "state.json"
APP_DATA_DIR = Path(os.environ.get("ANTIGRAVITY_APP_DATA_DIR") or (Path.home() / ".gemini" / "antigravity"))
BRAIN_DIR = APP_DATA_DIR / "brain"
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
SUPPORTED_EXTS = OFFICE_DOC_EXTS | IMAGE_EXTS | MARKUP_EXTS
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
MAX_SPREADSHEET_SCAN_ROWS = 200_000
MAX_SHEET_COLS = 100
MAX_OPEN_DOC_IMAGE_URL_LEN = 320_000
MAX_DOCX_HTML_LEN = 6_000_000
MAX_SINGLE_IMAGE_BYTES = 1_500_000
MAX_PREVIEW_IMAGE_BYTES = 6 * 1024 * 1024
MAX_PREVIEW_SVG_BYTES = 5 * 1024 * 1024
MAX_SVG_SOURCE_CHARS = 200_000
MAX_MARKUP_SOURCE_CHARS = 400_000
MAX_HTML_SOURCE_CHARS = 1_500_000
MAX_TEXT_FILE_BYTES = 8 * 1024 * 1024
MAX_PPTX_TOTAL_IMAGE_BYTES = 6_000_000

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
# Keep default file-viewer entrypoint decoupled so built-in Markdown/HTML editors are not hijacked.
FILE_VIEWER_EXTS = sorted(OFFICE_DOC_EXTS | IMAGE_EXTS)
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
MAX_BLOB_CACHE_TOTAL_BYTES = 48 * 1024 * 1024
MAX_SINGLE_BLOB_BYTES = 12 * 1024 * 1024

_BLOB_CACHE: OrderedDict[str, dict[str, Any]] = OrderedDict()
_BLOB_STAGING: dict[str, dict[str, Any]] = {}

mcp = MCPServer("doc-viewer")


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


def _load_state() -> dict[str, Any]:
    try:
        if STATE_FILE.is_file():
            data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    return {"recentWorkspace": str(_default_workspace_path()), "recentFiles": [], "language": "auto"}


def _save_state(state: dict[str, Any]) -> None:
    try:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        tmp = STATE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(STATE_FILE)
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


def _scan_docs(workspace: Path, limit: int = MAX_LIST_FILES) -> list[dict[str, Any]]:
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
                    ext = Path(entry.name).suffix.lower()
                    if ext not in SUPPORTED_EXTS:
                        continue
                    st = entry.stat(follow_symlinks=False)
                    full = Path(entry.path)
                    try:
                        rel = str(full.relative_to(workspace)).replace("\\", "/")
                    except ValueError:
                        rel = str(full).replace("\\", "/")
                    found.append(
                        (
                            st.st_mtime,
                            {
                                "name": entry.name,
                                "path": str(full).replace("\\", "/"),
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

    _walk(workspace, 0)
    found.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in found[:limit]]


def _is_valid_conv_id(cid: str) -> bool:
    if not cid or not isinstance(cid, str) or not CONV_ID_RE.match(cid):
        return False
    try:
        brain_root = BRAIN_DIR.resolve()
        cand = (BRAIN_DIR / cid).resolve()
        return cand != brain_root and brain_root in cand.parents
    except Exception:
        return False


def _fetch_ls_conversations(limit: int = 40) -> dict[str, dict[str, Any]]:
    addr = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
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
        with opener.open(req, timeout=1.0) as resp:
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
        return out
    except Exception:
        return {}


def _clean_title(text: str, max_len: int = 42) -> str:
    collapsed = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(collapsed) > max_len:
        return collapsed[: max_len - 1].rstrip() + "…"
    return collapsed


def _extract_transcript_title(transcript_file: Path) -> tuple[str, bool]:
    """Return (title, has_user_request_tag)."""
    if not transcript_file.is_file():
        return "", False
    try:
        with transcript_file.open("rb") as f:
            raw = f.read(64 * 1024)
        text = raw.decode("utf-8", errors="replace")
    except OSError:
        return "", False

    fallback_summary_title = ""
    fallback_plain = ""
    has_user_tag = False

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
                return _clean_title(cleaned), True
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

    if fallback_summary_title:
        return fallback_summary_title, True
    if has_user_tag:
        return "", True
    return fallback_plain, False


def _list_conversations(limit: int = 30) -> list[dict[str, Any]]:
    ls_map = _fetch_ls_conversations(limit=40)
    if not BRAIN_DIR.is_dir():
        return []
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
    return merged[:limit]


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
    role_map = ROLE_LABELS[eff_lang]
    records: dict[str, dict[str, Any]] = {}

    def _is_internal_plugin_read(rp: Path, role_key: str) -> bool:
        if role_key != "read":
            return False
        ws_resolved: Path | None = None
        if workspace is not None:
            try:
                ws_resolved = workspace.resolve(strict=False)
            except Exception:
                ws_resolved = workspace
        if ws_resolved is not None and (rp == ws_resolved or ws_resolved in rp.parents):
            return False
        try:
            builtin_dir = (APP_DATA_DIR / "builtin").resolve(strict=False)
            mcp_dir = (APP_DATA_DIR / "mcp").resolve(strict=False)
            if builtin_dir in rp.parents or mcp_dir in rp.parents:
                return True
        except Exception:
            pass
        if rp.name.lower() in INTERNAL_PLUGIN_DOC_NAMES:
            try:
                plugins_root = (Path.home() / ".gemini" / "config" / "plugins").resolve(strict=False)
                if plugins_root in rp.parents:
                    return True
            except Exception:
                pass
        return False

    def _record_file(p: Path, priority: int, role_key: str, step: int) -> None:
        try:
            rp = p.resolve(strict=False)
        except Exception:
            rp = p
        if _path_is_internal_skip(rp):
            return
        if rp.suffix.lower() not in SUPPORTED_EXTS:
            return
        if _is_internal_plugin_read(rp, role_key):
            return
        try:
            if not rp.is_file():
                return
        except OSError:
            return
        key = str(rp).lower()
        existing = records.get(key)
        if existing is None:
            records[key] = {
                "path": rp,
                "rolePriority": priority,
                "roleKey": role_key,
                "step": step,
            }
        else:
            if priority > existing["rolePriority"]:
                existing["rolePriority"] = priority
                existing["roleKey"] = role_key
            if step > existing["step"]:
                existing["step"] = step

    def _record_compiled_sibling(src_path: Path, sib_path: Path, step: int) -> None:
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
        try:
            if not rp_sib.is_file():
                return
            if rp_src.is_file():
                if rp_sib.stat().st_mtime < rp_src.stat().st_mtime - 60:
                    return
        except OSError:
            return
        _record_file(rp_sib, 4, "output", step)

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
        p = _normalize_local_path(cleaned, base_dir=base_dir)
        if p is None:
            return
        _record_file(p, priority, role_key, step)
        allowed_sources = compiled_source_exts if compiled_source_exts is not None else COMPILED_SIBLING_SOURCES
        if check_compiled_siblings and p.suffix.lower() in allowed_sources:
            for tgt_ext in COMPILED_SIBLING_TARGETS:
                if tgt_ext not in SUPPORTED_EXTS:
                    continue
                sib = p.with_suffix(tgt_ext)
                _record_compiled_sibling(p, sib, step)
                if base_dir is not None and not Path(cleaned).is_absolute():
                    sib_ws = (base_dir / Path(cleaned)).with_suffix(tgt_ext)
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
        try:
            st = rp.stat()
        except OSError:
            continue
        rel = str(rp).replace("\\", "/")
        if workspace is not None:
            try:
                rel = str(rp.relative_to(workspace)).replace("\\", "/")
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
    return [x[1] for x in items]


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

    conv_list = convs if isinstance(convs, list) else []
    for c in conv_list[:8]:
        cid = str(c.get("id") or "") if isinstance(c, dict) else ""
        if not cid:
            continue
        for item in _scan_conversation_docs(cid, workspace):
            if str(item.get("name") or "").lower() == target_name:
                _add(_normalize_local_path(str(item.get("path") or "")), cid)

    state = _load_state()
    for rf in state.get("recentFiles", []) or []:
        if isinstance(rf, str):
            _add(_normalize_local_path(rf), "")

    if workspace is not None and workspace.is_dir():
        for item in _scan_docs(workspace):
            if str(item.get("name") or "").lower() == target_name:
                _add(_normalize_local_path(str(item.get("path") or "")), "")

    for cand, owning_cid in candidates:
        try:
            if not cand.is_file():
                continue
            st = cand.stat()
            if exp_size >= 0 and st.st_size != exp_size:
                continue
            if exp_head is not None:
                with cand.open("rb") as f:
                    actual = f.read(len(exp_head))
                if actual != exp_head:
                    continue
            return cand, owning_cid
        except OSError:
            continue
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


def _render_pdf_doc(
    doc: Any,
    meta: dict[str, Any],
    page: int = 1,
    zoom: float = 1.5,
    include_toc: bool = True,
    lang: str = "en",
) -> dict[str, Any]:
    clamped_zoom = max(0.5, min(3.0, float(zoom or 1.5)))
    page_count = doc.page_count
    if page_count <= 0:
        raise ValueError(_tr(lang, "PDF 文件不包含任何页面。", "This PDF file contains no pages."))
    idx = max(0, min(page_count - 1, int(page or 1) - 1))
    pg = doc[idx]
    pix = pg.get_pixmap(matrix=pymupdf.Matrix(clamped_zoom, clamped_zoom), alpha=False)
    png_bytes = pix.tobytes("png")
    b64 = base64.b64encode(png_bytes).decode("ascii")
    text = pg.get_text("text") or ""
    payload: dict[str, Any] = {
        "kind": "pdf",
        **meta,
        "page": idx + 1,
        "pageCount": page_count,
        "zoom": clamped_zoom,
        "width": pix.width,
        "height": pix.height,
        "imageDataUrl": f"data:image/png;base64,{b64}",
        "pageText": text,
    }
    if include_toc:
        raw_toc = doc.get_toc(simple=True) or []
        payload["toc"] = [
            {"level": int(item[0]), "title": str(item[1]), "page": int(item[2])}
            for item in raw_toc[:120]
            if len(item) >= 3
        ]
    return payload


def _render_pdf_page(p: Path, page: int = 1, zoom: float = 1.5, include_toc: bool = True, lang: str = "en") -> dict[str, Any]:
    with pymupdf.open(str(p)) as doc:
        return _render_pdf_doc(doc, _file_meta(p), page=page, zoom=zoom, include_toc=include_toc, lang=lang)


def _render_pdf_bytes(
    raw: bytes,
    meta: dict[str, Any],
    page: int = 1,
    zoom: float = 1.5,
    include_toc: bool = True,
    lang: str = "en",
) -> dict[str, Any]:
    with pymupdf.open(stream=raw, filetype="pdf") as doc:
        return _render_pdf_doc(doc, meta, page=page, zoom=zoom, include_toc=include_toc, lang=lang)


def _render_docx_bytes(raw: bytes, meta: dict[str, Any], lang: str = "en") -> dict[str, Any]:
    total_img_bytes = 0

    def _convert_image(image: Any) -> dict[str, str]:
        nonlocal total_img_bytes
        with image.open() as img_stream:
            img_raw = img_stream.read()
        ctype = getattr(image, "content_type", "") or "image/png"
        if not ctype.startswith("image/"):
            return {"alt": _tr(lang, "[不支持的内嵌对象]", "[Unsupported embedded object]")}
        if len(img_raw) > MAX_SINGLE_IMAGE_BYTES or total_img_bytes + len(img_raw) > MAX_DOCX_HTML_LEN // 2:
            return {"alt": _tr(lang, f"[图片过大已略过: {_format_size(len(img_raw))}]", f"[Large image omitted: {_format_size(len(img_raw))}]")}
        total_img_bytes += len(img_raw)
        encoded = base64.b64encode(img_raw).decode("ascii")
        return {"src": f"data:{ctype};base64,{encoded}"}

    result = mammoth.convert_to_html(io.BytesIO(raw), convert_image=mammoth.images.img_element(_convert_image))
    html = result.value or ""
    truncated = False
    if len(html) > MAX_DOCX_HTML_LEN:
        html = html[:MAX_DOCX_HTML_LEN]
        truncated = True

    para_count = 0
    table_count = 0
    plain_lines: list[str] = []
    try:
        d = DocxDocument(io.BytesIO(raw))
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
    except Exception:
        pass

    warnings = [str(m.message) for m in (result.messages or [])[:10]]
    return {
        "kind": "docx",
        **meta,
        "html": html,
        "truncated": truncated,
        "plainText": "\n".join(plain_lines)[:200_000],
        "paragraphCount": para_count,
        "tableCount": table_count,
        "warnings": warnings,
    }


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


def _stream_filter_rows(
    row_iter: Any,
    meta: dict[str, Any],
    sheets: list[str],
    active_sheet: str,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
) -> dict[str, Any]:
    clean_query = str(query or "").strip()
    q_low = clean_query.lower()
    clean_filters = _normalize_column_filters(column_filters)
    start = max(0, int(row_offset or 0))

    first_row: list[str] = []
    resolved_filters: list[tuple[int, str]] = []
    has_unmatched_col = False

    total_rows = 0
    filtered_rows = 0
    max_cols = 0
    scan_truncated = False

    page_rows: list[list[str]] = []
    page_row_nums: list[int] = []
    tail_buf: deque[tuple[int, list[str]]] = deque(maxlen=CSV_PAGE_ROWS)

    for idx, raw_row in enumerate(row_iter):
        if idx >= MAX_SPREADSHEET_SCAN_ROWS:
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
        if start <= match_pos < start + CSV_PAGE_ROWS:
            page_rows.append(vals)
            page_row_nums.append(idx + 1)
        tail_buf.append((idx + 1, vals))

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

    return {
        "kind": "spreadsheet",
        **meta,
        "sheets": sheets,
        "activeSheet": active_sheet,
        "rows": page_rows,
        "rowNumbers": page_row_nums,
        "headerRow": first_row,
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


def _detect_text_encoding(sample: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            sample.decode(enc)
            return enc
        except UnicodeDecodeError:
            continue
    return "latin-1"


def _decode_text_bytes(raw_bytes: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "gb18030", "latin-1"):
        try:
            return raw_bytes.decode(enc)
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


def _read_delimited(
    p: Path,
    delimiter: str,
    row_offset: int = 0,
    query: str = "",
    column_filters: dict[str, Any] | str | None = None,
    lang: str = "en",
) -> dict[str, Any]:
    with p.open("rb") as fb:
        sample = fb.read(65536)
    enc = _detect_text_encoding(sample)
    sheet_name = p.name or _tr(lang, "数据", "Data")
    try:
        with p.open("r", encoding=enc, errors="replace", newline="") as ft:
            reader = csv.reader(ft, delimiter=delimiter)
            return _stream_filter_rows(
                reader,
                meta=_file_meta(p),
                sheets=[sheet_name],
                active_sheet=sheet_name,
                row_offset=row_offset,
                query=query,
                column_filters=column_filters,
                lang=lang,
            )
    except UnicodeError:
        return _read_delimited_bytes(
            p.read_bytes(),
            _file_meta(p),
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
) -> dict[str, Any]:
    wb = openpyxl.load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError(_tr(lang, "Excel 工作簿不包含任何工作表。", "This Excel workbook contains no sheets."))
        active = sheet if sheet in sheets else sheets[0]
        ws = wb[active]
        return _stream_filter_rows(
            ws.iter_rows(values_only=True),
            meta=meta,
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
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
) -> dict[str, Any]:
    wb = openpyxl.load_workbook(str(p), read_only=True, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError(_tr(lang, "Excel 工作簿不包含任何工作表。", "This Excel workbook contains no sheets."))
        active = sheet if sheet in sheets else sheets[0]
        ws = wb[active]
        return _stream_filter_rows(
            ws.iter_rows(values_only=True),
            meta=_file_meta(p),
            sheets=sheets,
            active_sheet=active,
            row_offset=row_offset,
            query=query,
            column_filters=column_filters,
            lang=lang,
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
    if len(raw) > MAX_TEXT_FILE_BYTES:
        limit_mb = MAX_TEXT_FILE_BYTES // (1024 * 1024)
        raise ValueError(_tr(
            lang,
            f"文本文件超过 {limit_mb} MB 预览上限，请点击「系统打开」查看。",
            f"Text file exceeds {limit_mb} MB preview limit. Please use \"Open in OS\" to view it.",
        ))
    text = _decode_text_bytes(raw)
    return {
        "kind": kind,
        **meta,
        "source": text[:max_chars],
        "truncated": len(text) > max_chars,
        "lineCount": text.count("\n") + (1 if text else 0),
    }


def _render_text_markup_file(
    p: Path,
    kind: str,
    max_chars: int,
    lang: str = "en",
) -> dict[str, Any]:
    st_size = p.stat().st_size
    if st_size > MAX_TEXT_FILE_BYTES:
        limit_mb = MAX_TEXT_FILE_BYTES // (1024 * 1024)
        raise ValueError(_tr(
            lang,
            f"文本文件超过 {limit_mb} MB 预览上限，请点击「系统打开」查看。",
            f"Text file exceeds {limit_mb} MB preview limit. Please use \"Open in OS\" to view it.",
        ))
    return _render_text_markup_bytes(p.read_bytes(), _file_meta(p), kind=kind, max_chars=max_chars, lang=lang)


def _render_pptx_bytes(raw: bytes, meta: dict[str, Any]) -> dict[str, Any]:
    prs = Presentation(io.BytesIO(raw))
    slides_out: list[dict[str, Any]] = []
    total_img_bytes = 0
    for idx, slide in enumerate(prs.slides, start=1):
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
    return {
        "kind": "pptx",
        **meta,
        "slideCount": len(slides_out),
        "slides": slides_out,
    }


def _render_pptx(p: Path) -> dict[str, Any]:
    return _render_pptx_bytes(p.read_bytes(), _file_meta(p))


def _render_image_bytes(raw: bytes, meta: dict[str, Any], ext: str, lang: str = "en") -> dict[str, Any]:
    low_ext = str(ext or "").lower()
    st_size = len(raw)
    if low_ext in {".tiff", ".tif"} or (low_ext != ".svg" and st_size > MAX_PREVIEW_IMAGE_BYTES):
        with pymupdf.open(stream=raw, filetype=low_ext.lstrip(".") or "png") as doc:
            if doc.page_count <= 0:
                raise ValueError(_tr(lang, "图片文件不包含可渲染页面。", "This image file contains no renderable pages."))
            pg = doc[0]
            rect = pg.rect
            max_dim = max(rect.width, rect.height, 1.0)
            scale = min(1.0, 2600.0 / max_dim)
            pix = pg.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
            return {
                "kind": "image",
                **meta,
                "mimeType": "image/png",
                "imageDataUrl": f"data:image/png;base64,{b64}",
                "width": pix.width,
                "height": pix.height,
                "renderedVia": "pymupdf",
                "isSvg": False,
            }

    if low_ext == ".svg":
        if st_size > MAX_PREVIEW_SVG_BYTES:
            limit_mb = MAX_PREVIEW_SVG_BYTES // (1024 * 1024)
            raise ValueError(_tr(lang, f"SVG 文件超过 {limit_mb} MB 限制，请使用系统默认程序打开。", f"SVG file exceeds {limit_mb} MB limit. Please open it with the system default app."))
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
    return _render_image_bytes(p.read_bytes(), _file_meta(p), p.suffix.lower(), lang=lang)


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
        return _render_pdf_bytes(raw, meta, page=page, zoom=zoom, include_toc=True, lang=lang)
    if ext == ".docx":
        return _render_docx_bytes(raw, meta, lang=lang)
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
    if ext == ".pptx":
        return _render_pptx_bytes(raw, meta)
    if ext in MARKDOWN_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="markdown", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext in HTML_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="html", max_chars=MAX_HTML_SOURCE_CHARS, lang=lang)
    if ext in MERMAID_EXTS:
        return _render_text_markup_bytes(raw, meta, kind="mermaid", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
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
) -> dict[str, Any]:
    if not p.exists() or not p.is_file():
        raise FileNotFoundError(_tr(lang, f"文件不存在：{p}", f"File not found: {p}"))
    ext = p.suffix.lower()
    if ext not in SUPPORTED_EXTS:
        raise ValueError(_tr(
            lang,
            f"不支持的文件格式：{ext or '(无后缀)'}。目前支持 {', '.join(sorted(SUPPORTED_EXTS))}",
            f"Unsupported file format: {ext or '(none)'}. Supported: {', '.join(sorted(SUPPORTED_EXTS))}",
        ))
    if ext in IMAGE_EXTS:
        return _render_image(p, lang=lang)
    if ext == ".pdf":
        return _render_pdf_page(p, page=page, zoom=zoom, include_toc=True, lang=lang)
    if ext == ".docx":
        return _render_docx(p, lang=lang)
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
    if ext == ".pptx":
        return _render_pptx(p)
    if ext in MARKDOWN_EXTS:
        return _render_text_markup_file(p, kind="markdown", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    if ext in HTML_EXTS:
        return _render_text_markup_file(p, kind="html", max_chars=MAX_HTML_SOURCE_CHARS, lang=lang)
    if ext in MERMAID_EXTS:
        return _render_text_markup_file(p, kind="mermaid", max_chars=MAX_MARKUP_SOURCE_CHARS, lang=lang)
    raise ValueError(_tr(lang, f"暂不支持的格式：{ext}", f"Unsupported format: {ext}"))


def _ok_result(text: str, structured: dict[str, Any]) -> types.CallToolResult:
    return types.CallToolResult(
        content=[types.TextContent(type="text", text=text)],
        structuredContent=structured,
    )


def _err_result(message: str) -> types.CallToolResult:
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
    return APP_HTML_PATH.read_text(encoding="utf-8")


@mcp.tool(
    name="open_document",
    title="Doc & Image Viewer",
    description="Open and preview local images (.svg rendered as graphics by default, .png/.jpg/.webp/.gif/.bmp/.ico/.tiff), PDF (.pdf), Word (.docx), Excel (.xlsx/.csv/.tsv with search and column filtering), PPT (.pptx), Markdown (.md/.markdown with offline Mermaid), HTML (.html/.htm sandboxed), or Mermaid (.mmd/.mermaid) files inline in Antigravity chat and sync the active viewer panel. Defaults to files associated with the current conversation.",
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
                rendered = _render_pdf_page(target, page=effective_page, zoom=1.0, include_toc=True, lang=eff_lang)
                img_url = rendered.get("imageDataUrl", "")
                if len(img_url) > MAX_OPEN_DOC_IMAGE_URL_LEN:
                    rendered.pop("imageDataUrl", None)
                    needs_full_load = True
                elif len(rendered.get("pageText", "")) > 20_000:
                    rendered["pageText"] = rendered["pageText"][:20_000]
                    needs_full_load = True
                doc_data = rendered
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
    description="List supported image, PDF, Word, Excel, CSV, TSV, PPT, Markdown, HTML, and Mermaid files in a conversation or workspace directory.",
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
        )
        _record_recent(file_path=p)
        return _ok_result(f"loaded {p.name}", {"ok": True, "document": payload})
    except Exception as exc:
        return _err_result(_tr(eff_lang, f"读取文档失败：{exc}", f"Failed to load document: {exc}"))


@mcp.tool(
    name="view_file",
    title="Doc & Image Viewer",
    description="Default file viewer entrypoint for supported images, PDFs, and Office documents.",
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
        convs = _list_conversations(30)
        eff_scope, eff_cid = _resolve_scope_and_conv("conversation", "", convs)
        docs = _scan_conversation_docs(eff_cid, ws, lang=eff_lang) if eff_scope == "conversation" and eff_cid else _scan_docs(ws)
        fb_path, matched_cid = _resolve_matching_local_file(
            fname,
            size_hint=-1,
            workspace=ws,
            convs=convs,
        )
        return _ok_result(
            _tr(eff_lang, f"正在打开：{fname or '文件'}", f"Opening: {fname or 'file'}"),
            {
                "ok": True,
                "isFileEntry": True,
                "fileEntry": {
                    "name": fname,
                    "resourceUri": ruri,
                    "fallbackPath": str(fb_path).replace("\\", "/") if fb_path else "",
                },
                "scope": eff_scope,
                "conversationId": matched_cid or eff_cid,
                "conversations": convs,
                "workspace": str(ws).replace("\\", "/"),
                "docs": docs,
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
        ws = _resolve_workspace()
        convs = _list_conversations(20)
        local_path, matched_cid = _resolve_matching_local_file(
            name,
            raw_bytes=raw,
            workspace=ws,
            convs=convs,
        )
        _put_blob_cache(key, name, raw, local_path=local_path, matched_cid=matched_cid)
        return _ok_result(
            f"uploaded {len(raw)} bytes",
            {
                "ok": True,
                "complete": True,
                "size": len(raw),
                "matchedPath": str(local_path).replace("\\", "/") if local_path else "",
                "matchedConversationId": matched_cid,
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
            ws = _resolve_workspace()
            convs = _list_conversations(20)
            local_path, matched_cid = _resolve_matching_local_file(
                name,
                raw_bytes=raw,
                workspace=ws,
                convs=convs,
            )
            eff_name = name or (local_path.name if local_path else _tr(eff_lang, "未命名文件", "Untitled"))
            _put_blob_cache(key, eff_name, raw, local_path=local_path, matched_cid=matched_cid)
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
) -> types.CallToolResult:
    eff_lang = _resolve_lang()
    try:
        head_bytes = base64.b64decode(head_b64) if head_b64 else None
        ws = _resolve_workspace(workspace)
        convs = _list_conversations(20)
        local_path, matched_cid = _resolve_matching_local_file(
            name,
            size_hint=size,
            head_bytes=head_bytes,
            workspace=ws,
            convs=convs,
        )
        mtime = ""
        docs_out: list[dict[str, Any]] | None = None
        if local_path is not None:
            _record_recent(file_path=local_path)
            mtime = _file_meta(local_path)["mtime"]
            if matched_cid:
                docs_out = _scan_conversation_docs(matched_cid, ws, lang=eff_lang)
        return _ok_result(
            f"resolved {name}",
            {
                "ok": True,
                "path": str(local_path).replace("\\", "/") if local_path else "",
                "mtime": mtime,
                "conversationId": matched_cid,
                "docs": docs_out,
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
    count: int = 3,
    zoom: float = 1.25,
    blob_key: str = "",
    lang: str = "",
) -> types.CallToolResult:
    eff_lang = _resolve_lang(lang)
    try:
        clamped_zoom = max(0.5, min(2.5, float(zoom or 1.25)))
        batch_count = max(1, min(4, int(count or 3)))
        pages: list[dict[str, Any]] = []

        doc_ctx: Any = None
        display_path = ""
        if blob_key:
            entry = _get_blob_cache(blob_key)
            if entry is not None:
                doc_ctx = pymupdf.open(stream=entry["data"], filetype="pdf")
                lp = entry.get("localPath")
                display_path = str(lp).replace("\\", "/") if lp else ""
            elif not path:
                return _ok_result(
                    "cache miss",
                    {"ok": False, "cacheMiss": True, "error": _tr(eff_lang, "内存缓存已过期", "In-memory cache expired")},
                )

        if doc_ctx is None:
            ws = _resolve_workspace()
            p = _normalize_local_path(path, base_dir=ws)
            if p is None or not p.is_file():
                return _err_result(_tr(eff_lang, f"找不到 PDF 文件：{path}", f"PDF file not found: {path}"))
            if p.suffix.lower() != ".pdf":
                return _err_result(_tr(eff_lang, "批量渲染仅适用于 PDF 文件。", "Batch rendering is only supported for PDF files."))
            doc_ctx = pymupdf.open(str(p))
            display_path = str(p).replace("\\", "/")

        with doc_ctx as doc:
            total = doc.page_count
            start_idx = max(0, min(max(0, total - 1), int(start_page or 1) - 1))
            end_idx = min(total, start_idx + batch_count)
            for idx in range(start_idx, end_idx):
                pg = doc[idx]
                pix = pg.get_pixmap(matrix=pymupdf.Matrix(clamped_zoom, clamped_zoom), alpha=False)
                b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
                pages.append(
                    {
                        "page": idx + 1,
                        "width": pix.width,
                        "height": pix.height,
                        "imageDataUrl": f"data:image/png;base64,{b64}",
                    }
                )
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
        "app_check_sync": app_check_sync,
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


if __name__ == "__main__":
    if "--worker" in sys.argv[1:]:
        _run_worker()
    else:
        mcp.run(transport="stdio")
