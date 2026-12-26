<div align="center">
  <img src="assets/logo.svg" width="64" height="64" alt="Doc &amp; Image Viewer Logo" />
  <h1>Doc &amp; Image Viewer (<code>doc-viewer</code>)</h1>
  <p><strong>Antigravity 离线文档与图片统一预览插件</strong></p>
  <p>v1.5.0 | MIT License | Windows / macOS / Linux | Node.js &gt;= 20 | Python &gt;= 3.10</p>
  <p><strong>简体中文</strong> | <a href="README_EN.md">English</a></p>
</div>

---

在 Antigravity 中通过**单一统一入口**离线可视化预览本地图片、PDF 与 Office 文档。打开后默认仅显示当前对话关联文件，支持一键切换至整个工作区，并内置 **`🌐 自动 / 简体中文 / English`** 实时语言切换器。

## 核心特性

- **双语界面与自动识别**：右上角常驻语言选择器，支持 **`Auto`（跟随宿主/系统语言）**、**`简体中文`** 与 **`English`**，选择后立即切换并在多个面板间自动同步、持久化保存。
- **表格实时搜索与列筛选（v1.5.0 新增）**：Excel / CSV / TSV 支持跨列关键词搜索（防抖 + 回车立即搜 + 一键清空）、可折叠的多列 AND 筛选行（支持列索引、列字母或表头名匹配）、分页前全表流式过滤、命中计数（`匹配 X / Y 行`）、关键词高亮与当前页 TSV 复制。
- **离线 Markdown / HTML / Mermaid 预览（v1.5.0 新增）**：内置 MIT 协议纯本地 `marked.min.js` 与 `mermaid.min.js`，零外网请求；Markdown 支持 GFM 与内嵌 Mermaid 代码块（经严格 DOM 白名单清洗），HTML 运行在无 `allow-same-origin` 的严格 CSP 沙箱 `iframe` 中，`.mmd`/`.mermaid` 支持离线 SVG 缩放/底色切换并在语法异常或缺少库时自动回退源码视图。
- **跨平台自动环境引导**：通过 `launcher.mjs` 与 `python_runtime.mjs` 自动探测本机 Python 3.10+；若缺少依赖，会在 `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` 自动创建隔离虚拟环境并安装 `requirements.txt`（不污染全局 Python，不污染 MCP `stdout`）。
- **四重官方入口**：
  1. **默认文件查看器（`file` 入口）**：为保持与 Antigravity 自带 Markdown/HTML 源码编辑器兼容，`FILE_VIEWER_EXTS` 与 `SUPPORTED_EXTS` 解耦——默认接管原有的 16 种图片、PDF 与 Office 格式，不抢占 `.md`/`.html` 源码编辑体验（单文件 `antigravity-file://` 直读上限 10 MB，超限时自动匹配本地路径打开）。
  2. **左侧栏独立全屏视图（`global` 入口）**：在左侧栏 **`Plugins`** → **`Doc & Image Viewer`** 打开，可下拉切换任意对话或切换至 **Workspace（整个项目）**，浏览全部 22 种受支持格式。
  3. **对话右侧辅助面板（Sidecar `AUX_PANE`）**：在任意对话的 `Overview -> Plugins >` 或 Side Pane **`+`** 中打开 **`Doc & Image Viewer`**，右键标签页选择 **Pin Tab** 即可配合窗口右上角 **`◫`**（`Ctrl+Shift+B`）随时展开/收起。
  4. **对话内唤起与实时同步**：助手调用 `open_document` 可在对话内渲染预览卡片，并自动将文件与页码同步到已打开的面板。
- **可拖拽左右分栏**：拖动文件列表与预览画布之间的分隔线可自由调节宽度（`150px`–`760px`），**双击分隔线**恢复默认 `268px`，宽度自动持久化保存。
- **安全离线渲染**：`.svg` 通过 `<img src="data:image/svg+xml;base64,...">` 安全沙箱渲染（默认显示矢量图形而非底层 XML 源码，并提供可选源码视图与一键复制）；Word/Markdown 富文本经过严格 DOM 白名单清洗；无外网遥测请求。

## 支持格式（22 种）

| 类别 | 扩展名 | 渲染与交互能力 |
| --- | --- | --- |
| **图片** | `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif` | `.svg` 默认图形渲染 + 源码切换/复制；`.tiff`/超 6 MB 大图自动经 `PyMuPDF` 转高清 PNG；适应窗口 / `50%`–`300%` 缩放、棋盘/纯白/深色底切换、分辨率读取、上一张/下一张 |
| **PDF** | `.pdf` | 基于 `PyMuPDF`：`75%`–`200%` / 适应宽度、页码跳转、单页/连续多页浏览、目录跳转与纯文本提取 |
| **Word** | `.docx` | 基于 `mammoth` + `python-docx`：安全富文本排版、表格、内嵌图片与纯文本视图 |
| **表格** | `.xlsx`, `.csv`, `.tsv` | 基于 `openpyxl` + 标准 `csv`：多工作表切换、每页 200 行分页、**全表跨列搜索、多列 AND 筛选、高亮与本页 TSV 复制**（大表流式读取，上限 200,000 行） |
| **幻灯片** | `.pptx` | 基于 `python-pptx`：逐页/全部展开标题、正文、表格、演讲者备注与内嵌图片 |
| **Markdown** | `.md`, `.markdown` | 纯本地 `marked`（GFM）：标题、列表、任务列表、引用、代码块、表格、分割线、安全链接与离线 ```` ```mermaid ```` 图表块，带源码/复制切换；严格 DOM 白名单清洗并阻止外链图片请求 |
| **HTML** | `.html`, `.htm` | 沙箱 `<iframe sandbox="allow-scripts">`（无 `allow-same-origin`）+ 严格离线 CSP `srcdoc`，支持预览/源码/复制及浅色/深色背景切换 |
| **Mermaid** | `.mmd`, `.mermaid` | 纯本地 `mermaid` 渲染为 SVG（支持缩放与棋盘/纯白/深色底切换），带源码/复制切换；缺失库或语法报错时自动友好提示并回退源码 |

> 默认点击接管（`FILE_VIEWER_EXTS`）仅注册 16 种图片、PDF 与 Office 格式；`.md`/`.markdown`/`.html`/`.htm`/`.mmd`/`.mermaid` 可在预览器列表或通过 `open_document` 打开，避免抢占 Antigravity 自带编辑器。

## 内置离线前端依赖（`vendor/`）

- `vendor/marked.min.js`（`marked@12.0.2`，MIT License）：本地 GFM Markdown 解析。
- `vendor/mermaid.min.js`（`mermaid@11.4.1`，MIT License）：本地单文件 Mermaid 图表渲染。

## 环境要求

- **Antigravity Desktop**（支持 MCP Apps 与 Sidecar）
- **Node.js** `>= 20`（`node` 在 `PATH` 中；可选顶部标题栏快捷按钮需 `Node.js >= 22` 内置 `WebSocket`）
- **Python** `>= 3.10`（自动探测；可通过环境变量 `DOC_VIEWER_PYTHON` 指定自定义解释器）

依赖包（`requirements.txt`）：`mcp`、`pymupdf`、`mammoth`、`python-docx`、`openpyxl`、`python-pptx`。

## 安装

### 方式一：Git 克隆（推荐）

**Windows (PowerShell)**：

```powershell
git clone --progress https://github.com/LeoSU12138/agy-docview.git "$env:USERPROFILE\.gemini\config\plugins\doc-viewer"
```

**macOS / Linux**：

```bash
git clone --progress https://github.com/LeoSU12138/agy-docview.git ~/.gemini/config/plugins/doc-viewer
```

### 方式二：Release 压缩包

前往 [Releases](https://github.com/LeoSU12138/agy-docview/releases) 下载最新 `doc-viewer-v1.5.0.zip`，解压到 `~/.gemini/config/plugins/`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\`），确保最终路径为 `.../plugins/doc-viewer/plugin.json`。

### 首次启动与手动安装依赖（可选）

重启 Antigravity 或刷新插件列表即可发现本插件。首次启动时若系统 Python 尚未安装全部依赖，插件会自动在 `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` 创建独立环境并安装 `requirements.txt`。你也可以提前手动安装：

```bash
python -m pip install -r ~/.gemini/config/plugins/doc-viewer/requirements.txt
```

## 本地状态与隐私披露

- **本地数据目录**：仅在 `~/.gemini/antigravity/plugin_data/doc-viewer/` 保存 `state.json`（语言偏好、分栏宽度、最近工作区与各对话选中项）、`python_runtime.json`、`sidecar_alive.json` 与可选自动创建的 `.venv/`。
- **只读会话扫描**：为实现「本对话文件」筛选，插件仅只读解析 `~/.gemini/antigravity/brain/<conversationId>/` 及其 `transcript.jsonl` 中的工具调用与用户引用路径，跳过终端输出，不修改任何源文件。
- **网络访问**：插件本体零外网请求（仅在首次自动创建 `.venv` 且缺少依赖时由 `pip` 按需下载 `requirements.txt` 中的公开 PyPI 包）。
- **可选标题栏快捷按钮说明**：`sidecars/viewer/titlebar.mjs` 会在本机已开启 Antigravity `DevToolsActivePort` 时尝试挂载右上角快捷弹窗按钮；若本机未开启调试端口，该模块会静默跳过，不影响任何官方入口功能。

## 卸载

1. 在 Antigravity 插件管理页禁用或卸载 **`Doc & Image Viewer`**。
2. 如需彻底清理，删除以下两个目录：
   - `~/.gemini/config/plugins/doc-viewer`
   - `~/.gemini/antigravity/plugin_data/doc-viewer`

## 开源协议

[MIT License](LICENSE)
