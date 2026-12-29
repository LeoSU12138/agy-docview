<div align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="Doc &amp; Image Viewer Logo" />
  <h1>Doc &amp; Image Viewer</h1>
  <p><strong>在 Antigravity 内快速、本地、100% 离线预览图片、PDF、Office 及常见技术文档。</strong></p>

  <p>
    <a href="https://github.com/LeoSU12138/agy-docview/releases/latest"><img src="https://img.shields.io/badge/version-v1.6.3-2563eb?style=flat-square" alt="Version v1.6.3" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-475569?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-334155?style=flat-square" alt="Windows | macOS | Linux" />
    <img src="https://img.shields.io/badge/formats-34-0f766e?style=flat-square" alt="34 Formats" />
    <img src="https://img.shields.io/badge/offline-100%25-15803d?style=flat-square" alt="100% Offline" />
  </p>

  <p>
    <a href="README.md">English</a> | <strong>简体中文</strong>
  </p>

  <p>
    <a href="#核心亮点">核心亮点</a> ·
    <a href="#快速安装">快速安装</a> ·
    <a href="#使用方式">使用方式</a> ·
    <a href="#支持格式34-种">支持格式</a> ·
    <a href="#快捷键与交互">快捷键</a> ·
    <a href="#技术细节与披露">技术细节</a>
  </p>
</div>

<p align="center">
  <img src="assets/preview-pdf.png" alt="Doc &amp; Image Viewer — 全屏 PDF 预览" width="900" />
</p>
<p align="center">
  <sub><em>全屏视图：PDF 连续预览、左侧文件列表、缩放、滚动/单页/纯文本模式、目录跳转与搜索。</em></sub>
</p>

<p align="center">
  <img src="assets/preview-popover.png" alt="Doc &amp; Image Viewer — Antigravity 顶栏快捷弹窗预览" width="900" />
</p>
<p align="center">
  <sub><em>Antigravity 窗口内的右上角快捷弹窗与左侧栏独立入口。</em></sub>
</p>

> **截图说明：** 以上截图中的文档正文、本地文件路径及会话标题均为隐私保护而做了**人工打码处理**，并非插件实际渲染效果；实际使用时所有文字与排版均清晰锐利。

---

## 核心亮点

- **一站覆盖 34 种格式** — 无需离开 Antigravity 即可预览图片（`.svg` 默认图形渲染而非 XML 源码）、PDF、Word/Excel/PPT、WPS/ODF/旧版 Office、Markdown、HTML、Mermaid、JSON/JSONL 与 LaTeX。
- **Office 1:1 原版版式，无需干等** — `.docx` 与 `.pptx` 打开先秒开快速视图，随后经本地 LibreOffice / Microsoft Office / WPS Office 无闪烁升级为按内容缓存的 1:1 PDF 版式，并支持 PPT 演讲者备注与 Word 自动多级标题大纲。
- **面向阅读与数据核查设计** — PDF 与 1:1 Office 支持 **`Ctrl+F`** 跨页全文搜索与高亮摘录条；全格式支持鼠标位置锚定 **`Ctrl + 滚轮`** 自由缩放；Excel/CSV 支持跨列实时搜索与多列 AND 筛选。
- **对话感知与工作区切换** — 默认仅展示当前对话关联文件，支持一键切换浏览整个 Workspace。
- **100% 离线与隐私优先** — 内置 Markdown / Mermaid 离线渲染、严格沙箱 HTML `iframe`、只读扫描会话记录，且不在源文件目录产生 `~$` 锁文件。
- **双语界面与自动环境引导** — 支持 **`Auto / English / 简体中文`** 实时切换并跨面板同步，首次运行自动创建隔离 Python `.venv`。

## 快速安装

**环境要求：** `Antigravity Desktop` · `Node.js >= 20`（可选标题栏按钮需 `>= 22`） · `Python >= 3.10`（自动探测，可通过 `DOC_VIEWER_PYTHON` 指定）

### 方式一：Git 克隆（推荐）

**Windows (PowerShell)**

```powershell
git clone --progress https://github.com/LeoSU12138/agy-docview.git "$env:USERPROFILE\.gemini\config\plugins\doc-viewer"
```

**macOS / Linux**

```bash
git clone --progress https://github.com/LeoSU12138/agy-docview.git ~/.gemini/config/plugins/doc-viewer
```

### 方式二：Release 压缩包

前往 [Releases](https://github.com/LeoSU12138/agy-docview/releases/latest) 下载 `doc-viewer-v1.6.3.zip`，解压到 `~/.gemini/config/plugins/`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\`），确保最终存在 `.../plugins/doc-viewer/plugin.json`。

> 重启 Antigravity 或刷新插件列表即可加载 **Doc & Image Viewer**。首次启动若缺少 Python 依赖，插件会自动在 `~/.gemini/antigravity/plugin_data/doc-viewer/.venv` 创建独立环境并安装，不污染全局 Python。

## 使用方式

| 入口 | 打开位置 | 范围与行为 |
| --- | --- | --- |
| **默认文件查看器**（`file`） | 在对话或文件栏点击受支持文件 | 默认接管 **30** 种格式。超过 10 MB 的大文件不再被硬阻断，而是自动匹配本地路径并仅渲染前部内容（前 15 页/幻灯片、前 2,000 行/条或前部文本片段），并在末尾提示前往系统默认程序查看完整内容。 |
| **左侧栏全屏视图**（`global`） | **`Plugins`** → **`Doc & Image Viewer`** | 独立全屏浏览全部 **34** 种格式，可下拉切换对话或切换至 **Workspace**。 |
| **对话右侧辅助面板**（`AUX_PANE`） | `Overview` → `Plugins` → **`Doc & Image Viewer`**（或 Side Pane **`+`**） | 与对话并排显示；右键标签页 **Pin Tab** 后可用 **`◫`**（`Ctrl+Shift+B`）随时展开/收起。 |
| **对话内唤起与同步**（`open_document`） | 助手在对话中调用 `open_document` | 在对话内渲染预览卡片，并自动将选中文件与页码同步到已打开的面板。 |

## 支持格式（34 种）

| 类别 | 扩展名 | 核心能力 |
| --- | --- | --- |
| **图片** | `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.ico`, `.tiff`, `.tif` | `.svg` 默认图形渲染 + 源码切换/复制；`.tiff` 与超 6 MB 大图经 `PyMuPDF` 自动渲染；适应窗口、`15%–800%` 锚定缩放、90° 旋转（`R`）、拖拽平移、棋盘/纯白/深色底与分辨率显示 |
| **PDF** | `.pdf` | 保留真实页比例的连续滚动懒加载、**`Ctrl+F`** 全文搜索与摘录跳转、`25%–500%` 缩放、页码秒跳、目录跳转与纯文本提取（支持一键复制本页文本） |
| **Word** | `.docx` | 按内容缓存的 1:1 PDF 版式（全文搜索、连续滚动、自由缩放），支持一键切换 `mammoth` 重排视图（自动多级标题大纲）与纯文本视图 |
| **表格** | `.xlsx`, `.csv`, `.tsv` | C-`ElementTree` 快速 `.xlsx` 解析 + LRU 行缓存、多工作表、200 行分页（200,000 行扫描上限）、跨列实时搜索、多列 AND 筛选、命中高亮、冻结表头/行号、底部常驻横向滚动条、拖拽列宽/行高与 TSV 复制 |
| **幻灯片** | `.pptx` | 按内容缓存的 1:1 PDF 版式（保留比例、母版、图形与字体），支持演讲者备注切换、全文搜索与缩放，并可一键切回 `python-pptx` 图文与备注视图 |
| **WPS / ODF / 旧版 Office** | `.doc`, `.wps`, `.odt`, `.ppt`, `.dps`, `.xls`, `.et`, `.ods` | 按需隔离子进程转换（文档/演示转 PDF，表格转 XLSX 并继承搜索筛选）；未安装转换器或失败时优雅降级提示并提供 **系统打开** |
| **Markdown** | `.md`, `.markdown` | 纯本地 GFM 渲染（标题、列表、任务列表、引用、代码块、表格与 ```` ```mermaid ```` 图表块），支持自动标题大纲、页内 `#anchor` 跳转、代码块一键复制、源码/复制切换与严格白名单清洗 |
| **HTML** | `.html`, `.htm` | 沙箱预览（`<iframe sandbox="allow-scripts">`，无 `allow-same-origin`）+ 严格离线 CSP，支持 `25%–400%` 缩放、浅/深背景及源码/复制切换 |
| **Mermaid** | `.mmd`, `.mermaid` | 离线 SVG 渲染（`25%–500%` 缩放、棋盘/纯白/深色底）、源码/复制切换；语法异常或缺少库时自动回退源码视图 |
| **JSON / JSONL** | `.json`, `.jsonl` | `.json`：可折叠着色树形视图、搜索高亮、键路径复制、格式化/原始源码切换；`.jsonl`：流式分页、可展开卡片、跨行搜索、坏行标注与卡片/表格/源码视图 |
| **LaTeX** | `.tex`, `.ltx` | 章节大纲点击跳转、纯 DOM 安全语法高亮、行号与复制，以及可选本地 `-no-shell-escape` PDF 编译（`xelatex` / `pdflatex` / `lualatex` / `tectonic`） |

> **说明：** 30 种格式注册为默认文件查看入口（`FILE_VIEWER_EXTS`）。`.json`、`.jsonl`、`.tex`、`.ltx` 仅加入 `SUPPORTED_EXTS`，避免抢占常用的代码编辑器。

## 快捷键与交互

| 快捷键 / 操作 | 作用 |
| --- | --- |
| **`Ctrl+F`** | 聚焦当前搜索框（PDF / 1:1 Office / 表格 / JSON） |
| **`Esc`** | 清空当前搜索/筛选框（为空时失焦） |
| **`Enter` / `Shift+Enter`** | 跳转至下一条 / 上一条搜索命中 |
| **`Ctrl + 滚轮`** | 以鼠标指针为锚点缩放（工具栏 `−` / `+` / 下拉倍率以视口中心缩放） |
| **`Ctrl+0`** | 重置缩放比例 |
| **`R`** | 图片顺时针旋转 90°（放大后按住左键拖拽平移画布） |
| **`←` / `→`** | 翻页、切换幻灯片或图片（焦点不在输入框内时生效） |
| **`PageUp` / `PageDown` / `Home` / `End`** | 单页模式下翻页或跳至首/末页 |
| **拖动 / 双击分栏分隔线** | 调节文件列表宽度（`150px–760px`，自动保存）；双击恢复默认 `268px` |
| **顶部 `▴` / `▾` 小箭头** | 一键收起或展开顶部工具栏以释放窄面板阅读高度（按 `Ctrl+F` 自动展开） |

## 技术细节与披露

<details>
<summary><strong>性能与架构说明</strong></summary>

- **快速冷启动：** Sidecar `--worker` 跳过 `mcp` 导入；Language Server RPC 自动将 `localhost` 归一化为 `127.0.0.1`，规避 Windows IPv6 回退延迟。
- **持久化 Office 转换：** `.docx`/`.pptx` 与旧版格式按 `LibreOffice -> Microsoft Office COM (Windows) -> WPS Office COM (Windows)` 顺序经持久化隔离子进程池与后台 Singleflight 预转换，无窗口闪烁，按内容 SHA-256 + 大小缓存。
- **无文件锁 PDF 缓存与智能编码：** PDF 以内存字节流缓存（避免 Windows 锁死原文件），采用标准库快速 `zlib` PNG 编码器（超过 320 KB 且 JPEG 体积小于 55% 时自动切换 JPEG），首屏预送下一页并保留真实 `pageSizes` 占位比例以减少滚动跳动。超过 10 MB 的大文件自动启用部分预览（前 15 页/幻灯片、前 2,000 行/条或前部片段，大图直读磁盘缩放渲染），并同步限定全文搜索页数上限。
- **高速表格与多级 LRU 缓存：** `.xlsx` 优先走纯标准库 `zipfile` + C-`ElementTree` 快速解析器（异常自动回退 `openpyxl`）并配备 LRU 行缓存，使 Excel/CSV/TSV 翻页与检索大幅加速。已渲染静态/单页文档、会话列表、`state.json` 及扫描结果均采用按 `mtime_ns + size` 失效的有界缓存，并在启动时以非阻塞后台线程预热。
- **轻量离线资源：** `marked@12.0.2`（MIT）内联至 `app.html`；`mermaid@11.4.1`（MIT）改为按需懒加载至离线沙箱 `iframe`。对话与工作区扫描采用后缀预过滤及单次路径/stat 缓存，并配备 LRU 缓存。
- **跨平台 Python 引导：** `launcher.mjs` 与 `python_runtime.mjs` 自动探测 Python 3.10+，并将 `pip` 输出重定向到 `stderr`，保证 MCP `stdout` 协议通道纯净。

</details>

<details>
<summary><strong>安全、隐私与本地存储披露</strong></summary>

- **沙箱隔离与内容清洗：** HTML 预览运行在无 `allow-same-origin` 的 `<iframe sandbox="allow-scripts">` 与严格离线 CSP 下；Markdown / Word HTML 经过严格 DOM 白名单清洗并阻止外链图片请求；SVG 通过 `<img src="data:image/svg+xml;base64,...">` 安全渲染；可选 LaTeX 编译强制 `-no-shell-escape` 并仅输出到 `plugin_data/doc-viewer/cache/`。
- **本地数据目录：** 仅在 `~/.gemini/antigravity/plugin_data/doc-viewer/` 保存 `state.json`（语言、分栏宽度、最近工作区、各对话选中项）、`python_runtime.json`、`sidecar_alive.json`、转换/编译缓存与可选自动创建的 `.venv/`。
- **只读会话扫描：** 为生成「本对话文件」列表，服务端仅只读解析 `~/.gemini/antigravity/brain/<conversationId>/` 与 `transcript.jsonl` 中的工具调用及用户引用路径，跳过终端输出，不修改任何源文件。
- **网络访问：** 插件运行时零外网请求、零遥测；仅首次自动创建 `.venv` 且缺少依赖时由 `pip` 按需安装 `requirements.txt`（`mcp`、`pymupdf`、`mammoth`、`python-docx`、`openpyxl`、`python-pptx`）。
- **可选标题栏快捷按钮说明：** `sidecars/viewer/titlebar.mjs` 仅在本机已开启 Antigravity `DevToolsActivePort` 时尝试挂载右上角快捷按钮（并支持 `Ctrl+R` 刷新窗口后自动重新挂载）；未开启时静默跳过，不影响官方入口。
- **可选手动安装依赖：**
  ```bash
  python -m pip install -r ~/.gemini/config/plugins/doc-viewer/requirements.txt
  ```

</details>

<details>
<summary><strong>卸载</strong></summary>

1. 在 Antigravity 插件管理页禁用或卸载 **`Doc & Image Viewer`**。
2. 如需彻底清理，可删除以下两个目录：
   - `~/.gemini/config/plugins/doc-viewer`
   - `~/.gemini/antigravity/plugin_data/doc-viewer`

</details>

---

<p align="center">
  基于 <a href="LICENSE">MIT License</a> 开源。
</p>
