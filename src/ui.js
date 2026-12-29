/* Doc & Image Viewer UI (v1.6.3) — Bilingual (Auto / zh-CN / en) */
const IMAGE_EXTS = new Set(["svg", "png", "jpg", "jpeg", "webp", "gif", "bmp", "ico", "tiff", "tif"]);
const LEGACY_OFFICE_EXTS = new Set(["doc", "xls", "ppt", "wps", "dps", "et", "odt", "ods"]);
const OFFICE_EXTS = new Set(["docx", "xlsx", "csv", "tsv", "pptx", ...LEGACY_OFFICE_EXTS]);
const MARKDOWN_EXTS = new Set(["md", "markdown"]);
const HTML_EXTS = new Set(["html", "htm"]);
const MERMAID_EXTS = new Set(["mmd", "mermaid"]);
const MARKUP_EXTS = new Set(["md", "markdown", "html", "htm", "mmd", "mermaid"]);
const JSON_EXTS = new Set(["json", "jsonl"]);
const LATEX_EXTS = new Set(["tex", "ltx"]);
const DATA_EXTS = new Set([...JSON_EXTS, ...LATEX_EXTS]);
const SAFE_DATA_IMG_RE = /^data:image\/[a-zA-Z0-9.+-]+;base64,/;
const SAFE_ALIGN_RE = /^(left|center|right|justify)$/i;
const DOCX_ALLOWED_TAGS = new Set([
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr",
  "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "strong", "b", "em", "i", "u", "s", "del", "code", "pre", "blockquote",
  "sub", "sup", "span", "div", "img", "a", "figure", "figcaption",
]);
const MD_ALLOWED_TAGS = new Set([
  ...DOCX_ALLOWED_TAGS,
  "input",
]);
const SVG_FORBIDDEN_TAGS = new Set(["script", "iframe", "object", "embed", "form", "audio", "video"]);
const HTML_OFFLINE_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';";
const FAST_IMG_MIME = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  ico: "image/x-icon",
};
const VALID_LANG_PREFS = new Set(["auto", "zh-CN", "en"]);
const LANG_AWARE_TOOLS = new Set([
  "open_document",
  "open_viewer",
  "app_list_docs",
  "app_load_doc",
  "app_load_blob",
  "app_get_pdf_batch",
  "app_search_pdf",
  "app_open_in_system",
  "app_compile_latex",
]);

const I18N = {
  "zh-CN": {
    appTitle: "文档与图片预览",
    appSubtitle: "PDF / Office / 图片预览器",
    langAuto: "🌐 自动",
    langZh: "简体中文",
    langEn: "English",
    langTooltip: "界面语言",
    langSwitched: (label) => `已切换界面语言：${label}`,
    langSaveFailed: (msg) => `保存语言设置失败：${msg}`,
    sidebarChatTitle: "本对话文件",
    sidebarWorkspaceTitle: "项目文件",
    hideSidebar: "收起",
    showSidebar: "文件栏",
    collapseTopBar: "收起顶部工具栏",
    expandTopBar: "展开顶部工具栏",
    scopeChat: "💬 本对话",
    scopeWorkspace: "📁 整个项目",
    refreshTooltip: "刷新文件列表",
    currentTag: "[当前] ",
    currentChat: "当前对话",
    noConversations: "暂未发现对话记录",
    chatFileCount: (n) => `本对话共 ${n} 个可预览文件`,
    backToCurrent: "回到当前",
    workspacePlaceholder: "工作区目录路径…",
    loadBtn: "加载",
    filterPlaceholder: "筛选文件名…",
    catAll: "全部",
    catImage: "图片",
    catPdf: "PDF",
    catOffice: "Office",
    catMarkup: "MD/HTML",
    catData: "JSON/TeX",
    roleOutput: "产物",
    roleUpload: "上传",
    rolePreview: "预览",
    roleRead: "读取",
    roleMention: "提及",
    emptyListChat: "当前对话暂无匹配的文档或图片",
    emptyListWorkspace: "当前筛选下没有匹配的文件",
    loading: "加载中…",
    attachToChat: "📎 附加到对话",
    revealBtn: "📂 定位",
    openSystemBtn: "↗ 系统打开",
    svgRendered: "🖼 渲染图像",
    svgSource: "</> SVG 源码",
    copySource: "复制源码",
    copyPageTsv: "📋 复制本页",
    sheetColResizeHint: "拖动调整列宽，双击恢复默认",
    sheetRowResizeHint: "拖动调整行高，双击恢复默认",
    sheetResetLayout: "重置列宽/行高",
    tsvCopied: "已复制当前页表格（TSV）",
    sourceCopied: "已复制源码",
    svgCopied: "已复制 SVG 源码",
    svgCopyFailed: "剪贴板复制失败",
    svgTruncatedWarn: "SVG 源码较长，已截断前 200,000 字符展示。",
    svgEmpty: "(未读取到 SVG 源码)",
    textTruncatedWarn: "文本内容较长，已截断超出部分，可点击右上角「系统打开」查看完整内容。",
    lineCountTag: (n) => `${n} 行`,
    mdRich: "排版视图",
    mdSource: "</> 源码",
    mdEmpty: "(Markdown 内容为空)",
    mdExtImgBlocked: (alt) => `[已离线阻止外部图片${alt ? `: ${alt}` : ""}]`,
    htmlPreview: "预览",
    htmlSource: "</> 源码",
    htmlEmpty: "(HTML 内容为空)",
    mmdDiagram: "渲染图表",
    mmdSource: "</> 源码",
    mmdEmpty: "(Mermaid 内容为空)",
    mmdRendering: "正在离线渲染 Mermaid 图表…",
    mmdMissingLib: "未加载本地 mermaid.min.js 渲染库，已自动回退显示源码。",
    mmdSyntaxError: (msg) => `Mermaid 语法解析失败，已自动回退显示源码：${msg}`,
    sheetSearchPlaceholder: "搜索整个工作表…",
    sheetClearBtn: "清空",
    sheetColFilterToggle: (n) => (n > 0 ? `列筛选 (${n})` : "列筛选"),
    sheetColFilterPlaceholder: (col) => `筛选 ${col} 列…`,
    sheetClearAllFilters: "清空筛选",
    sheetMatched: (hit, total) => `匹配 ${hit} / ${total} 行`,
    sheetNoMatch: (total) => `未找到匹配行（共 ${total} 行）`,
    sheetScanTruncated: "提示：工作表超过 200,000 行上限，仅检索前 200,000 行。",
    sheetEmpty: "当前工作表没有数据",
    fitWindow: "适应窗口",
    zoomOutTitle: "缩小 (Ctrl+-)",
    zoomInTitle: "放大 (Ctrl++)",
    zoomHint: "支持 Ctrl+滚轮自由缩放，Ctrl+0 重置",
    bgChecker: "棋盘透明",
    bgLight: "纯白底",
    bgDark: "深色底",
    prevImg: "◀ 上一张",
    nextImg: "下一张 ▶",
    loadingImage: "正在加载图像…",
    prevPage: "上一页",
    nextPage: "下一页",
    pageJumpHint: "输入页码后按回车跳转",
    fitWidth: "适应宽度",
    pdfSingle: "单页",
    pdfBatch: "连续",
    pdfText: "文本",
    tocJump: "目录跳转…",
    pdfTextLabel: (p) => `第 ${p} 页纯文本提取`,
    pdfNoText: "(当前页无可选文本)",
    pdfPageOf: (p, total) => `第 ${p} / ${total} 页`,
    pdfLoadingMore: "正在加载后续页面…",
    pdfLoadMoreFrom: (n) => `加载后续页面（从第 ${n} 页起）`,
    pdfLoadingHiRes: "正在获取高清页面…",
    docxRich: "排版视图",
    docxText: "纯文本",
    docxMeta: (p, t) => `段落 ${p} · 表格 ${t}`,
    docxTruncatedWarn: "文档体积较大，已截断超出部分，可点击右上角「系统打开」查看完整内容。",
    docxEmpty: "(文档内容为空)",
    sheetRows: (start, end, total) => `第 ${start}-${end} / ${total} 行`,
    sheetZeroRows: "0 行",
    prevSlide: "上一张",
    nextSlide: "下一张",
    pptSingle: "逐页",
    pptAll: "全部展开",
    slideFallback: (n) => `幻灯片 ${n}`,
    slideNotesLabel: "备注：",
    pptEmpty: "此 PPT 文件不包含幻灯片",
    emptyTitleChat: "当前对话暂无图片、PDF 或 Office 文件",
    emptyTitleWorkspace: "请从左侧选择要预览的文件",
    emptyDescChat: "在对话中生成、上传或查看过的文件会自动出现在左侧列表中。",
    emptyDescWorkspace: "支持图片（.svg/.png/.jpg/.webp/.gif/.bmp/.ico/.tiff）、PDF、Word、Excel/CSV/TSV、PPT、Markdown（.md/.markdown）、HTML（.html/.htm）与 Mermaid（.mmd/.mermaid）",
    viewWorkspaceBtn: "查看整个项目文件",
    splitterTitle: "拖拽调节左右宽度（双击恢复默认宽度）",
    splitterReset: "已恢复默认侧栏宽度 (268px)",
    statusLoadingList: "正在加载文件列表…",
    statusLoadFailed: "加载失败",
    statusRefreshFailed: "刷新列表失败",
    statusRefreshed: (scope, n) => `已刷新：${scope === "conversation" ? "本对话" : "整个项目"}共 ${n} 个文件`,
    statusReadingDoc: "正在读取文件…",
    statusReadFailed: "读取文件失败",
    statusOpened: (name) => `已打开：${name}`,
    statusOpenedEmptyChat: "当前对话暂无关联图片、PDF 或 Office 文件",
    statusOpenedWorkspace: (n) => `已加载工作区 ${n} 个文件`,
    statusReadingChunk: (cur, tot) => `正在读取文件 (${cur}/${tot})…`,
    statusChunkFailed: "分块传输失败",
    statusOpeningFile: (name) => `正在打开 ${name}…`,
    statusFileReadFail10mb: (err) => `无法直接内联读取该文件且未自动匹配到本地路径，可点击左上角「文件栏」从本地列表打开：${err}`,
    partialPreviewTitle: "仅展示部分预览",
    partialPreviewPill: (shown, total) => total > 0 ? `仅预览前 ${shown} / ${total} 页` : "部分预览",
    partialPreviewDesc: (info) => {
      const sz = info?.fileSizeText || "";
      const shown = Number(info?.shownCount) || 0;
      const total = Number(info?.totalCount) || 0;
      const unit = String(info?.unit || "head");
      const head = sz ? `当前文件体积较大（${sz}），为避免占用过多内存与影响软件流畅度，` : "当前文件体积较大，为避免占用过多内存与影响软件流畅度，";
      if (unit === "pages") return `${head}${total > 0 ? `此处仅渲染前 ${shown} 页（共 ${total} 页）。` : "此处仅渲染前部页面。"}如需查阅完整内容，请在系统默认程序中打开。`;
      if (unit === "slides") return `${head}${total > 0 ? `此处仅渲染前 ${shown} 页幻灯片（共 ${total} 页）。` : "此处仅渲染前部幻灯片。"}如需查阅完整内容，请在系统默认程序中打开。`;
      if (unit === "rows") return `${head}${shown > 0 ? `此处仅加载前 ${shown} 行数据。` : "此处仅加载前部数据。"}如需检索或浏览完整表格，请在系统默认程序中打开。`;
      if (unit === "lines") return `${head}${shown > 0 ? `此处仅加载前 ${shown} 条记录。` : "此处仅加载前部记录。"}如需查阅完整文件，请在系统默认程序中打开。`;
      if (unit === "image") return `${head}此处仅展示压缩后的预览效果。如需查看原图细节，请在系统默认程序中打开。`;
      return `${head}此处仅展示前部内容片段。如需查阅完整内容，请在系统默认程序中打开。`;
    },
    partialOpenSystemBtn: "↗ 在系统默认程序中打开",
    partialRevealBtn: "📂 定位文件",
    partialNoPathHint: "可点击左上角「文件栏」定位本地原文件后在系统默认程序中打开。",
    statusNoResourceUri: "未收到文件资源地址",
    statusBatchRendering: (p) => `正在连续渲染第 ${p} 页起…`,
    statusBatchFailed: "批量渲染失败",
    statusBatchLoaded: (loaded, total) => `已加载连续页面（共 ${loaded} / ${total} 页）`,
    statusSysFailed: "系统操作失败",
    statusRevealed: "已在文件管理器中定位文件",
    statusOpenedInOs: "已调用系统默认程序打开",
    statusAttachOk: "已将当前预览上下文附加到下一条消息",
    statusAttachFail: (msg) => `附加上下文失败：${msg}`,
    statusNoValidResponse: "未收到有效响应",
    statusPreparing: "正在准备预览…",
    statusNoValidPreview: "未收到有效的预览数据",
    statusOpenFailed: "打开文件失败",
    statusCancelled: "已取消加载",
    statusHostConnectFailed: (msg) => `连接宿主失败：${msg}`,
    hostNoContent: "宿主未返回文件内容",
    hostUnsupportedFormat: "宿主返回了不支持的资源格式",
    ctxPreviewPrefix: (path) => `当前预览文件：${path}`,
    ctxPdfSuffix: (p, total) => `（第 ${p}/${total} 页）`,
    ctxSheetSuffix: (sheet) => `（工作表 ${sheet}）`,
    ctxSheetFilterSuffix: (q) => `（筛选: ${q}）`,
    ctxPptSuffix: (p, total) => `（第 ${p}/${total} 页）`,
    ctxLineSuffix: (n) => `（共 ${n} 行）`,
    jsonTree: "树形视图",
    jsonPretty: "格式化源码",
    jsonRaw: "原始源码",
    jsonExpandAll: "全部展开",
    jsonCollapseAll: "全部折叠",
    jsonSearchPlaceholder: "搜索键或值…",
    jsonCopyPath: "路径",
    jsonPathCopied: (p) => `已复制键路径：${p}`,
    jsonEmpty: "(JSON 内容为空)",
    jsonInvalidWarn: (err) => `JSON 解析失败，已回退显示原始源码：${err}`,
    jsonStats: (t, n, d) => `${t} · ${n} 节点 · 深度 ${d}`,
    jsonlCard: "卡片视图",
    jsonlTable: "表格视图",
    jsonlSource: "源码",
    jsonlSearchPlaceholder: "跨行搜索关键词…",
    jsonlMatched: (hit, total) => `匹配 ${hit} / ${total} 条`,
    jsonlBadCount: (n) => `坏行 ${n}`,
    jsonlValid: "有效",
    jsonlInvalid: "解析失败",
    jsonlEmpty: "JSONL 文件为空",
    jsonlNoMatch: (total) => `未找到匹配记录（共 ${total} 条非空行）`,
    jsonlScanTruncated: "提示：超过 200,000 行上限，仅检索前 200,000 行。",
    jsonlLineLabel: (n) => `第 ${n} 行`,
    jsonlCopyPage: "📋 复制本页",
    jsonlPageCopied: "已复制当前页 JSONL",
    texHighlight: "高亮源码",
    texRaw: "纯源码",
    texOutline: "大纲",
    texNoOutline: "(未提取到章节大纲)",
    texCompilePdf: "🔨 编译预览 PDF",
    texCompiling: "正在编译 LaTeX…",
    texCompileFailed: (msg) => `LaTeX 编译失败：${msg}`,
    texCompileOk: (c) => `已使用 ${c} 编译预览 PDF`,
    texBackToSource: "← 返回 TeX 源码",
    texNoCompilerHint: "未检测到本地 LaTeX 编译器（纯离线只读模式）",
    texMeta: (l, o, mc) => `${l} 行 · ${o} 章节 · ${mc} 公式`,
    texEmpty: "(LaTeX 内容为空)",
    texOpenCachedPdf: "📄 查看已编译 PDF",
    convertedViaLo: (ext) => `已由 LibreOffice 从 .${ext} 转换预览`,
    convertedViaMs: (ext) => `Microsoft Office 1:1 版式 (.${ext})`,
    convertedViaWps: (ext) => `WPS Office 1:1 版式 (.${ext})`,
    officeLayoutMode: "✨ 原版版式",
    officeLayoutRendering: "✨ 原版版式 (渲染中…)",
    pptxFastMode: "图文与备注",
    docxFastMode: "重排视图",
    statusRenderingOfficeLayout: "正在生成 1:1 原版版式预览（首次约需 1–3 秒，后续秒开）…",
    statusOfficeLayoutReady: (via) => `已切换至 1:1 原版版式（${via}）`,
    statusOfficeLayoutFallback: (err) => `无法生成 1:1 原版版式，已保持快速视图${err ? `：${err}` : ""}`,
    pdfSlideOf: (p, total) => `幻灯片 ${p} / ${total}`,
    compiledViaTex: (c) => `已通过 ${c} 离线编译预览`,
    fallbackTitleNoSoffice: (ext) => `暂无法直接预览 .${ext} 文件`,
    fallbackTitleFailed: (ext) => `.${ext} 转换预览失败`,
    fallbackMeta: (sz, mt) => `大小 ${sz}${mt ? ` · 修改时间 ${mt}` : ""}`,
    pdfSearchPlaceholder: "搜索 PDF 全文…",
    pdfSearchPrev: "上一处 (Shift+Enter)",
    pdfSearchNext: "下一处 (Enter)",
    pdfSearchHitCount: (idx, pages, total) => `${idx}/${pages} 页 · ${total} 处`,
    pdfSearchNoHit: "无匹配",
    pdfSearchHitLabel: (page, cnt) => `第 ${page} 页（${cnt} 处）`,
    pdfNotesToggle: "备注",
    docxOutlineToggle: "大纲",
    docxNoOutline: "(未提取到标题大纲)",
    mdOutlineToggle: "大纲",
    mdCopyCode: "复制",
    mdCodeCopied: "已复制代码块",
    imgRotateTitle: "顺时针旋转 90°（快捷键 R）",
    imgRotateLabel: (deg) => deg ? `↻ ${deg}°` : "↻ 旋转",
    pdfCopyPageText: "复制本页文本",
    pdfPageTextCopied: "已复制当前页文本",
  },
  en: {
    appTitle: "Doc & Image Viewer",
    appSubtitle: "PDF / Office / Image Viewer",
    langAuto: "🌐 Auto",
    langZh: "简体中文",
    langEn: "English",
    langTooltip: "Interface Language",
    langSwitched: (label) => `Language switched: ${label}`,
    langSaveFailed: (msg) => `Failed to save language preference: ${msg}`,
    sidebarChatTitle: "Chat Files",
    sidebarWorkspaceTitle: "Workspace Files",
    hideSidebar: "Hide",
    showSidebar: "Files",
    collapseTopBar: "Collapse top toolbar",
    expandTopBar: "Expand top toolbar",
    scopeChat: "💬 This Chat",
    scopeWorkspace: "📁 Workspace",
    refreshTooltip: "Refresh file list",
    currentTag: "[Current] ",
    currentChat: "Current Chat",
    noConversations: "No conversations found",
    chatFileCount: (n) => `${n} previewable file${n === 1 ? "" : "s"} in this chat`,
    backToCurrent: "Current",
    workspacePlaceholder: "Workspace directory path…",
    loadBtn: "Load",
    filterPlaceholder: "Filter files…",
    catAll: "All",
    catImage: "Images",
    catPdf: "PDF",
    catOffice: "Office",
    catMarkup: "MD/HTML",
    catData: "JSON/TeX",
    roleOutput: "Output",
    roleUpload: "Upload",
    rolePreview: "Preview",
    roleRead: "Read",
    roleMention: "Mention",
    emptyListChat: "No matching documents or images in this chat",
    emptyListWorkspace: "No matching files for current filter",
    loading: "Loading…",
    attachToChat: "📎 Attach to Chat",
    revealBtn: "📂 Reveal",
    openSystemBtn: "↗ Open in OS",
    svgRendered: "🖼 Rendered",
    svgSource: "</> SVG Source",
    copySource: "Copy Source",
    copyPageTsv: "📋 Copy Page",
    sheetColResizeHint: "Drag to resize column, double-click to reset",
    sheetRowResizeHint: "Drag to resize row, double-click to reset",
    sheetResetLayout: "Reset Sizes",
    tsvCopied: "Copied current page as TSV",
    sourceCopied: "Source copied",
    svgCopied: "SVG source copied",
    svgCopyFailed: "Failed to copy to clipboard",
    svgTruncatedWarn: "SVG source is large; showing first 200,000 characters.",
    svgEmpty: "(No SVG source available)",
    textTruncatedWarn: "File is large and has been truncated. Click \"Open in OS\" to view the full file.",
    lineCountTag: (n) => `${n} line${n === 1 ? "" : "s"}`,
    mdRich: "Rich View",
    mdSource: "</> Source",
    mdEmpty: "(Empty Markdown file)",
    mdExtImgBlocked: (alt) => `[External image blocked offline${alt ? `: ${alt}` : ""}]`,
    htmlPreview: "Preview",
    htmlSource: "</> Source",
    htmlEmpty: "(Empty HTML file)",
    mmdDiagram: "Diagram",
    mmdSource: "</> Source",
    mmdEmpty: "(Empty Mermaid file)",
    mmdRendering: "Rendering Mermaid diagram offline…",
    mmdMissingLib: "Local mermaid.min.js bundle is unavailable. Showing source fallback.",
    mmdSyntaxError: (msg) => `Mermaid syntax error. Showing source fallback: ${msg}`,
    sheetSearchPlaceholder: "Search entire sheet…",
    sheetClearBtn: "Clear",
    sheetColFilterToggle: (n) => (n > 0 ? `Col Filter (${n})` : "Col Filter"),
    sheetColFilterPlaceholder: (col) => `Filter ${col}…`,
    sheetClearAllFilters: "Clear Filters",
    sheetMatched: (hit, total) => `Matched ${hit} / ${total} rows`,
    sheetNoMatch: (total) => `No matching rows found (out of ${total} rows)`,
    sheetScanTruncated: "Note: sheet exceeds 200,000 rows; only the first 200,000 rows are scanned.",
    sheetEmpty: "This sheet is empty",
    fitWindow: "Fit Window",
    zoomOutTitle: "Zoom Out (Ctrl+-)",
    zoomInTitle: "Zoom In (Ctrl++)",
    zoomHint: "Ctrl+Scroll to zoom freely, Ctrl+0 to reset",
    bgChecker: "Checker",
    bgLight: "Light",
    bgDark: "Dark",
    prevImg: "◀ Prev",
    nextImg: "Next ▶",
    loadingImage: "Loading image…",
    prevPage: "Prev",
    nextPage: "Next",
    pageJumpHint: "Type page number and press Enter to jump",
    fitWidth: "Fit Width",
    pdfSingle: "Single",
    pdfBatch: "Scroll",
    pdfText: "Text",
    tocJump: "Jump to section…",
    pdfTextLabel: (p) => `Page ${p} Extracted Text`,
    pdfNoText: "(No selectable text on this page)",
    pdfPageOf: (p, total) => `Page ${p} of ${total}`,
    pdfLoadingMore: "Loading more pages…",
    pdfLoadMoreFrom: (n) => `Load more pages (from page ${n})`,
    pdfLoadingHiRes: "Rendering high-res page…",
    docxRich: "Rich View",
    docxText: "Plain Text",
    docxMeta: (p, t) => `${p} paras · ${t} tables`,
    docxTruncatedWarn: "Document is large and has been truncated. Click \"Open in OS\" to view the full file.",
    docxEmpty: "(Empty document)",
    sheetRows: (start, end, total) => `Rows ${start}–${end} of ${total}`,
    sheetZeroRows: "0 rows",
    prevSlide: "Prev",
    nextSlide: "Next",
    pptSingle: "Single",
    pptAll: "All Slides",
    slideFallback: (n) => `Slide ${n}`,
    slideNotesLabel: "Notes: ",
    pptEmpty: "This presentation has no slides",
    emptyTitleChat: "No image, PDF, or Office files in this chat",
    emptyTitleWorkspace: "Select a file from the left sidebar to preview",
    emptyDescChat: "Files generated, uploaded, or viewed in this conversation appear here automatically.",
    emptyDescWorkspace: "Supports images (.svg/.png/.jpg/.webp/.gif/.bmp/.ico/.tiff), PDF, Word, Excel/CSV/TSV, PPT, Markdown (.md/.markdown), HTML (.html/.htm), and Mermaid (.mmd/.mermaid)",
    viewWorkspaceBtn: "Browse Workspace Files",
    splitterTitle: "Drag to resize panels (double-click to reset)",
    splitterReset: "Sidebar width reset to default (268px)",
    statusLoadingList: "Loading file list…",
    statusLoadFailed: "Load failed",
    statusRefreshFailed: "Failed to refresh list",
    statusRefreshed: (scope, n) => `Refreshed: ${n} file${n === 1 ? "" : "s"} in ${scope === "conversation" ? "this chat" : "workspace"}`,
    statusReadingDoc: "Loading file…",
    statusReadFailed: "Failed to load file",
    statusOpened: (name) => `Opened: ${name}`,
    statusOpenedEmptyChat: "No associated image, PDF, or Office files in this chat",
    statusOpenedWorkspace: (n) => `Loaded ${n} workspace file${n === 1 ? "" : "s"}`,
    statusReadingChunk: (cur, tot) => `Loading file (${cur}/${tot})…`,
    statusChunkFailed: "Chunked upload failed",
    statusOpeningFile: (name) => `Opening ${name}…`,
    statusFileReadFail10mb: (err) => `Could not read this file inline or auto-match a local path; open "Files" to browse locally: ${err}`,
    partialPreviewTitle: "Partial Preview Only",
    partialPreviewPill: (shown, total) => total > 0 ? `Previewing ${shown} / ${total} pages` : "Partial Preview",
    partialPreviewDesc: (info) => {
      const sz = info?.fileSizeText || "";
      const shown = Number(info?.shownCount) || 0;
      const total = Number(info?.totalCount) || 0;
      const unit = String(info?.unit || "head");
      const head = sz ? `This file is large (${sz}). To keep the app responsive and avoid excessive memory usage, ` : "This file is large. To keep the app responsive and avoid excessive memory usage, ";
      if (unit === "pages") return `${head}${total > 0 ? `only the first ${shown} of ${total} pages are rendered here.` : "only the opening pages are rendered here."} Open the file in your system app to view it in full.`;
      if (unit === "slides") return `${head}${total > 0 ? `only the first ${shown} of ${total} slides are rendered here.` : "only the opening slides are rendered here."} Open the file in your system app to view it in full.`;
      if (unit === "rows") return `${head}${shown > 0 ? `only the first ${shown} rows are loaded here.` : "only the opening rows are loaded here."} Open the file in your system app to browse the complete table.`;
      if (unit === "lines") return `${head}${shown > 0 ? `only the first ${shown} records are loaded here.` : "only the opening records are loaded here."} Open the file in your system app to view the full file.`;
      if (unit === "image") return `${head}only a downscaled preview is shown here. Open the file in your system app to inspect full resolution details.`;
      return `${head}only the opening portion is shown here. Open the file in your system app to view the full content.`;
    },
    partialOpenSystemBtn: "↗ Open in System App",
    partialRevealBtn: "📂 Reveal in Folder",
    partialNoPathHint: "Open \"Files\" in the top-left corner to locate the local file and open it in your system app.",
    statusNoResourceUri: "No file resource URI received",
    statusBatchRendering: (p) => `Rendering pages starting at ${p}…`,
    statusBatchFailed: "Batch render failed",
    statusBatchLoaded: (loaded, total) => `Loaded ${loaded} / ${total} continuous pages`,
    statusSysFailed: "System action failed",
    statusRevealed: "Revealed file in file manager",
    statusOpenedInOs: "Opened with system default app",
    statusAttachOk: "Attached current preview context to next message",
    statusAttachFail: (msg) => `Failed to attach context: ${msg}`,
    statusNoValidResponse: "No valid response received",
    statusPreparing: "Preparing preview…",
    statusNoValidPreview: "No valid preview data received",
    statusOpenFailed: "Failed to open file",
    statusCancelled: "Loading cancelled",
    statusHostConnectFailed: (msg) => `Failed to connect to host: ${msg}`,
    hostNoContent: "Host returned no file content",
    hostUnsupportedFormat: "Host returned an unsupported resource format",
    ctxPreviewPrefix: (path) => `Currently previewing: ${path}`,
    ctxPdfSuffix: (p, total) => ` (page ${p}/${total})`,
    ctxSheetSuffix: (sheet) => ` (sheet ${sheet})`,
    ctxSheetFilterSuffix: (q) => ` (filter: ${q})`,
    ctxPptSuffix: (p, total) => ` (slide ${p}/${total})`,
    ctxLineSuffix: (n) => ` (${n} lines)`,
    jsonTree: "Tree View",
    jsonPretty: "Formatted",
    jsonRaw: "Raw Source",
    jsonExpandAll: "Expand All",
    jsonCollapseAll: "Collapse All",
    jsonSearchPlaceholder: "Search keys or values…",
    jsonCopyPath: "Path",
    jsonPathCopied: (p) => `Copied JSON path: ${p}`,
    jsonEmpty: "(Empty JSON file)",
    jsonInvalidWarn: (err) => `JSON parse failed; showing raw source: ${err}`,
    jsonStats: (t, n, d) => `${t} · ${n} nodes · depth ${d}`,
    jsonlCard: "Cards",
    jsonlTable: "Table",
    jsonlSource: "Source",
    jsonlSearchPlaceholder: "Search across lines…",
    jsonlMatched: (hit, total) => `Matched ${hit} / ${total}`,
    jsonlBadCount: (n) => `Errors ${n}`,
    jsonlValid: "Valid",
    jsonlInvalid: "Invalid",
    jsonlEmpty: "This JSONL file is empty",
    jsonlNoMatch: (total) => `No matching records (out of ${total} non-empty lines)`,
    jsonlScanTruncated: "Note: exceeds 200,000 lines; only the first 200,000 lines are scanned.",
    jsonlLineLabel: (n) => `Line ${n}`,
    jsonlCopyPage: "📋 Copy Page",
    jsonlPageCopied: "Copied current page JSONL",
    texHighlight: "Highlighted",
    texRaw: "Raw Source",
    texOutline: "Outline",
    texNoOutline: "(No section outline found)",
    texCompilePdf: "🔨 Compile PDF",
    texCompiling: "Compiling LaTeX…",
    texCompileFailed: (msg) => `LaTeX compile failed: ${msg}`,
    texCompileOk: (c) => `Compiled PDF preview with ${c}`,
    texBackToSource: "← Back to TeX Source",
    texNoCompilerHint: "No local LaTeX compiler detected (offline read-only mode)",
    texMeta: (l, o, mc) => `${l} lines · ${o} sections · ${mc} math`,
    texEmpty: "(Empty LaTeX file)",
    texOpenCachedPdf: "📄 View Compiled PDF",
    convertedViaLo: (ext) => `Converted from .${ext} via LibreOffice`,
    convertedViaMs: (ext) => `Microsoft Office 1:1 Layout (.${ext})`,
    convertedViaWps: (ext) => `WPS Office 1:1 Layout (.${ext})`,
    officeLayoutMode: "✨ Original Layout",
    officeLayoutRendering: "✨ Original Layout (Rendering…)",
    pptxFastMode: "Text & Notes",
    docxFastMode: "Reflow View",
    statusRenderingOfficeLayout: "Rendering 1:1 original layout (1–3s first time, instant afterwards)…",
    statusOfficeLayoutReady: (via) => `Switched to 1:1 original layout (${via})`,
    statusOfficeLayoutFallback: (err) => `1:1 layout unavailable; keeping fast view${err ? `: ${err}` : ""}`,
    pdfSlideOf: (p, total) => `Slide ${p} of ${total}`,
    compiledViaTex: (c) => `Compiled offline with ${c}`,
    fallbackTitleNoSoffice: (ext) => `Cannot preview .${ext} directly yet`,
    fallbackTitleFailed: (ext) => `Failed to convert .${ext}`,
    fallbackMeta: (sz, mt) => `Size ${sz}${mt ? ` · Modified ${mt}` : ""}`,
    pdfSearchPlaceholder: "Search PDF…",
    pdfSearchPrev: "Previous match (Shift+Enter)",
    pdfSearchNext: "Next match (Enter)",
    pdfSearchHitCount: (idx, pages, total) => `${idx}/${pages} pg · ${total} hits`,
    pdfSearchNoHit: "No hits",
    pdfSearchHitLabel: (page, cnt) => `Page ${page} (${cnt})`,
    pdfNotesToggle: "Notes",
    docxOutlineToggle: "Outline",
    docxNoOutline: "(No headings found)",
    mdOutlineToggle: "Outline",
    mdCopyCode: "Copy",
    mdCodeCopied: "Copied code block",
    imgRotateTitle: "Rotate 90° clockwise (shortcut R)",
    imgRotateLabel: (deg) => deg ? `↻ ${deg}°` : "↻ Rotate",
    pdfCopyPageText: "Copy Page Text",
    pdfPageTextCopied: "Copied current page text",
  },
};

const ue = typeof window < "u" && window.sidecar && typeof window.sidecar.fetch == "function" ? window.sidecar : null;
const Ke = ue ? null : new ec({ name: "doc-viewer", version: "1.6.3" }, {});

const m = {
  isSidecar: !!ue,
  isFileViewer: false,
  pendingFileEntry: null,
  blobMap: new Map(),
  lockedConvId: ue && typeof ue.conversationId == "string" ? ue.conversationId : "",
  scope: "conversation",
  conversationId: ue && typeof ue.conversationId == "string" ? ue.conversationId : "",
  conversations: [],
  workspace: "",
  docs: [],
  recentFiles: [],
  doc: null,
  cat: "all",
  search: "",
  sidebarOpen: true,
  chromeCollapsed: false,
  sidebarWidth: 268,
  langPref: "auto",
  hostLocale: "",
  loading: false,
  statusText: "",
  statusIsError: false,
  pdfZoom: "fit",
  pdfMode: "batch",
  pdfBatchPages: [],
  pdfBatchLoading: false,
  pdfPageMap: new Map(),
  pdfFetchBusy: false,
  pdfDocKey: "",
  pdfAspect: 0,
  officeLayoutSeq: 0,
  officeLayoutLoading: false,
  pdfSearchQuery: "",
  pdfSearchLastRunQuery: "",
  pdfSearchHits: [],
  pdfSearchIdx: -1,
  pdfSearchTotal: 0,
  pdfSearchMatchedPages: 0,
  pdfSearchBusy: false,
  pdfSearchSeq: 0,
  pdfShowNotes: true,
  docxMode: "rich",
  docxOutlineOpen: false,
  docxOutlineCount: 0,
  pptxMode: "all",
  pptxSlideIdx: 0,
  pptxZoom: 1,
  docZoom: 1,
  imgView: "preview",
  imgZoom: "fit",
  imgBg: "checker",
  imgRotate: 0,
  imgNaturalSize: { w: 0, h: 0 },
  sheetQuery: "",
  sheetColFilters: {},
  sheetFilterOpen: false,
  sheetReqSeq: 0,
  sheetZoom: 1,
  sheetColWidths: {},
  sheetRowHeights: {},
  mdMode: "rich",
  mdOutlineOpen: false,
  mdOutlineCount: 0,
  htmlMode: "preview",
  htmlBg: "light",
  htmlZoom: 1,
  mmdMode: "preview",
  mmdZoom: "fit",
  mmdBg: "light",
  mmdRenderSeq: 0,
  jsonMode: "tree",
  jsonSearch: "",
  jsonDefaultOpen: true,
  jsonTreeVer: 0,
  jsonCollapsed: new Set(),
  jsonParsedCache: { key: "", obj: null, valid: false },
  jsonlMode: "card",
  jsonlQuery: "",
  jsonlExpanded: new Set(),
  jsonlReqSeq: 0,
  texMode: "highlight",
  texOutlineOpen: true,
  texHighlightLine: 0,
  texCompiler: "",
  texCompiling: false,
  texReturnDoc: null,
  programmaticScrollUntil: 0,
  pendingPdfScrollPage: 0,
  canAttachContext: false,
  lastTranscriptMtime: 0,
  lastUploadMtime: 0,
  lastSelectionTs: 0,
  syncBusy: false,
};

let resolveConnectReady = null;
const connectReady = new Promise((res) => { resolveConnectReady = res; });
let sheetDebounceTimer = null;

function activeColFiltersObj() {
  const out = {};
  for (const [k, v] of Object.entries(m.sheetColFilters || {})) {
    const val = String(v || "").trim();
    if (val) out[String(k)] = val;
  }
  return out;
}

function hasAnySheetFilter() {
  return !!String(m.sheetQuery || "").trim() || Object.keys(activeColFiltersObj()).length > 0;
}

function resetSheetFilters() {
  if (sheetDebounceTimer) {
    clearTimeout(sheetDebounceTimer);
    sheetDebounceTimer = null;
  }
  m.sheetQuery = "";
  m.sheetColFilters = {};
  m.sheetFilterOpen = false;
  m.sheetColWidths = {};
  m.sheetRowHeights = {};
}

function resetDocViewModes() {
  m.pptxSlideIdx = 0;
  m.docZoom = 1;
  viewportEl.style.removeProperty("--dv-doc-zoom");
  m.pdfBatchPages = [];
  m.pdfPageMap = new Map();
  m.pdfFetchBusy = false;
  m.pdfDocKey = "";
  m.pdfAspect = 0;
  m.officeLayoutSeq += 1;
  m.officeLayoutLoading = false;
  if (typeof pdfSearchDebounceTimer < "u" && pdfSearchDebounceTimer) {
    clearTimeout(pdfSearchDebounceTimer);
    pdfSearchDebounceTimer = null;
  }
  m.pdfSearchQuery = "";
  m.pdfSearchLastRunQuery = "";
  m.pdfSearchHits = [];
  m.pdfSearchIdx = -1;
  m.pdfSearchTotal = 0;
  m.pdfSearchMatchedPages = 0;
  m.pdfSearchBusy = false;
  m.pdfSearchSeq += 1;
  m.pdfShowNotes = true;
  m.docxOutlineOpen = false;
  m.docxOutlineCount = 0;
  m.imgView = "preview";
  m.imgRotate = 0;
  m.mdMode = "rich";
  m.mdOutlineOpen = false;
  m.mdOutlineCount = 0;
  m.htmlMode = "preview";
  m.htmlZoom = 1;
  m.mmdMode = "preview";
  m.mmdZoom = "fit";
  m.mmdRenderSeq += 1;
  m.jsonMode = "tree";
  m.jsonSearch = "";
  if (typeof jsonSearchDebounceTimer < "u" && jsonSearchDebounceTimer) {
    clearTimeout(jsonSearchDebounceTimer);
    jsonSearchDebounceTimer = null;
  }
  m.jsonDefaultOpen = true;
  m.jsonCollapsed = new Set();
  m.jsonTreeVer += 1;
  m.jsonParsedCache = { key: "", obj: null, valid: false };
  m.jsonlMode = "card";
  m.jsonlExpanded = new Set();
  m.texMode = "highlight";
  m.texOutlineOpen = true;
  m.texHighlightLine = 0;
  m.texCompiling = false;
  m.texReturnDoc = null;
}

function currentPdfDocKey(doc) {
  if (!doc) return "";
  return String(doc.compiledPdfPath || doc.convertedPath || doc.blobKey || doc.path || doc.name || "");
}

function pdfViaLabel(via) {
  if (via === "ms_office") return "Microsoft Office";
  if (via === "wps") return "WPS Office";
  if (via === "libreoffice") return "LibreOffice";
  return via || "Office";
}

function getPdfBaseSize(doc) {
  const w = Number(doc?.width) || 0;
  const h = Number(doc?.height) || 0;
  if (w > 0 && h > 0) return { w, h };
  for (const info of m.pdfPageMap.values()) {
    if (info && Number(info.width) > 0 && Number(info.height) > 0) {
      return { w: Number(info.width), h: Number(info.height) };
    }
  }
  const isSlide = doc?.convertedFrom === "pptx" || doc?.convertedFrom === "ppt" || doc?.convertedFrom === "dps";
  return isSlide ? { w: 1280, h: 720 } : { w: 800, h: 1131 };
}

function getPdfBaseRefWidth(doc) {
  const isSlide = doc?.convertedFrom === "pptx" || doc?.convertedFrom === "ppt" || doc?.convertedFrom === "dps";
  if (isSlide) return 920;
  const base = getPdfBaseSize(doc);
  if (base.w > 0 && base.h > 0 && (base.w / base.h) > 1.15) return 920;
  return 800;
}

function getPdfSlotWidthPx() {
  const vpW = Math.max(320, (viewportEl.clientWidth || 900) - 40);
  if (m.pdfZoom === "fit") {
    return vpW;
  }
  const z = Math.max(0.25, Math.min(5, Number(m.pdfZoom) || 1));
  return Math.round(getPdfBaseRefWidth(m.doc) * z);
}

function syncPdfPageMapFromDoc(doc) {
  if (!doc || doc.kind !== "pdf") return;
  const key = currentPdfDocKey(doc);
  if (key !== m.pdfDocKey) {
    m.pdfDocKey = key;
    m.pdfPageMap = new Map();
    m.pdfFetchBusy = false;
    m.pdfAspect = 0;
  }
  const pg = Number(doc.page) || 1;
  if (Array.isArray(doc.prefetchPages)) {
    for (const pObj of doc.prefetchPages) {
      if (pObj && Number(pObj.page) >= 1 && pObj.imageDataUrl) {
        const pw = Number(pObj.width) || 0;
        const ph = Number(pObj.height) || 0;
        if (pw > 0 && ph > 0 && !m.pdfAspect) m.pdfAspect = pw / ph;
        m.pdfPageMap.set(Number(pObj.page), {
          page: Number(pObj.page),
          width: pw,
          height: ph,
          imageDataUrl: pObj.imageDataUrl,
          renderedZoom: Number(pObj.renderedZoom || doc.zoom) || 1.5,
        });
      }
    }
  }
  if (doc.imageDataUrl) {
    const initPg = Number(doc._initialPage ?? doc.page) || 1;
    if (doc._initialPage === undefined) doc._initialPage = initPg;
    const w = Number(doc.width) || 0;
    const h = Number(doc.height) || 0;
    if (w > 0 && h > 0 && !m.pdfAspect) m.pdfAspect = w / h;
    if (!m.pdfPageMap.has(initPg)) {
      m.pdfPageMap.set(initPg, {
        page: initPg,
        width: w,
        height: h,
        imageDataUrl: doc.imageDataUrl,
        renderedZoom: Number(doc.zoom) || 1.5,
      });
    }
  }
}

function pdfCardLabel(doc, pageNum) {
  const tr = T();
  const total = doc.pageCount || 1;
  const isSlide = doc.convertedFrom === "pptx" || doc.convertedFrom === "ppt" || doc.convertedFrom === "dps";
  return isSlide ? tr.pdfSlideOf(pageNum, total) : tr.pdfPageOf(pageNum, total);
}

function fillPdfSlotNode(slot, doc, pageNum, info) {
  const label = pdfCardLabel(doc, pageNum);
  const wPx = getPdfSlotWidthPx();
  const ps = Array.isArray(doc?.pageSizes) ? doc.pageSizes[pageNum - 1] : null;
  let aspect = m.pdfAspect || 0.707;
  if (Array.isArray(ps) && Number(ps[0]) > 0 && Number(ps[1]) > 0) {
    aspect = Number(ps[0]) / Number(ps[1]);
  } else {
    const base = getPdfBaseSize(info || doc);
    if (base.h > 0) aspect = base.w / base.h;
  }
  slot.style.width = `${wPx}px`;
  slot.style.aspectRatio = `${aspect.toFixed(4)}`;
  if (info && info.imageDataUrl) {
    slot.classList.add("loaded");
    const img = el("img", { className: "dv-pdf-img", src: info.imageDataUrl, alt: label });
    slot.replaceChildren(img);
  } else {
    slot.classList.remove("loaded");
    slot.replaceChildren(el("span", { className: "dv-pdf-placeholder", textContent: label }));
  }
}

function evictFarPdfPages(centerPage) {
  const MAX_CACHED = 72;
  if (m.pdfPageMap.size <= MAX_CACHED) return;
  const ranked = Array.from(m.pdfPageMap.keys()).sort((a, b) => Math.abs(b - centerPage) - Math.abs(a - centerPage));
  const doc = m.doc;
  while (m.pdfPageMap.size > MAX_CACHED && ranked.length) {
    const victim = ranked.shift();
    m.pdfPageMap.delete(victim);
    if (doc && doc.kind === "pdf") {
      const slot = viewportEl.querySelector(`[data-dv-pdf-page="${victim}"] .dv-pdf-page-slot`);
      if (slot) fillPdfSlotNode(slot, doc, victim, null);
    }
  }
}

let pdfScrollFetchTimer = null;
function scheduleVisiblePdfFetch(delayMs = 80) {
  if (pdfScrollFetchTimer) clearTimeout(pdfScrollFetchTimer);
  pdfScrollFetchTimer = setTimeout(() => {
    pdfScrollFetchTimer = null;
    fetchVisiblePdfPages();
  }, delayMs);
}

async function fetchVisiblePdfPages(explicitStartPage = 0) {
  const doc = m.doc;
  if (!doc || doc.kind !== "pdf" || m.pdfMode !== "batch" || m.pdfFetchBusy) return;
  const total = doc.pageCount || 1;
  const docKey = m.pdfDocKey;
  let targetStart = 0;

  if (explicitStartPage >= 1 && explicitStartPage <= total && !m.pdfPageMap.has(explicitStartPage)) {
    targetStart = explicitStartPage;
  } else {
    const cards = viewportEl.querySelectorAll("[data-dv-pdf-page]");
    const vpRect = viewportEl.getBoundingClientRect();
    const minTop = vpRect.top - 500;
    const maxBot = vpRect.bottom + 1400;
    for (const card of cards) {
      const r = card.getBoundingClientRect();
      if (r.bottom >= minTop && r.top <= maxBot) {
        const pg = Number(card.dataset.dvPdfPage);
        if (pg >= 1 && pg <= total && !m.pdfPageMap.has(pg)) {
          targetStart = pg;
          break;
        }
      }
    }
  }
  if (!targetStart) return;

  const realPdf = doc.compiledPdfPath || doc.convertedPath || "";
  const blobKey = realPdf ? "" : (doc.blobKey || "");
  const pathArg = realPdf || doc.path || "";
  if (!pathArg && !blobKey) return;

  m.pdfFetchBusy = true;
  const renderZoom = Math.min(1.8, Math.max(1.25, pdfZoomNum()));
  let res = await callTool("app_get_pdf_batch", {
    path: pathArg,
    blob_key: blobKey,
    start_page: targetStart,
    count: 5,
    zoom: renderZoom,
    max_pages: doc.partialPreview && doc.pageCount ? doc.pageCount : 0,
  }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  if (res?.cacheMiss && blobKey && m.blobMap.has(blobKey)) {
    const cached = m.blobMap.get(blobKey);
    const up = await uploadAndLoadBlob(blobKey, cached.name, cached.b64, { page: targetStart, zoom: renderZoom });
    if (up?.ok !== false) {
      res = await callTool("app_get_pdf_batch", {
        path: pathArg,
        blob_key: blobKey,
        start_page: targetStart,
        count: 5,
        zoom: renderZoom,
        max_pages: doc.partialPreview && doc.pageCount ? doc.pageCount : 0,
      }).catch(() => null);
    }
  }
  m.pdfFetchBusy = false;

  if (!m.doc || m.doc.kind !== "pdf" || m.pdfDocKey !== docKey || m.pdfMode !== "batch") return;
  if (!res || res.ok === false || !Array.isArray(res.pages) || !res.pages.length) return;

  for (const pgObj of res.pages) {
    m.pdfPageMap.set(pgObj.page, { ...pgObj, renderedZoom: renderZoom });
    if (pgObj.width > 0 && pgObj.height > 0 && !m.pdfAspect) m.pdfAspect = pgObj.width / pgObj.height;
    const slot = viewportEl.querySelector(`[data-dv-pdf-page="${pgObj.page}"] .dv-pdf-page-slot`);
    if (slot) fillPdfSlotNode(slot, m.doc, pgObj.page, pgObj);
  }
  evictFarPdfPages(m.doc.page || targetStart);
  scheduleVisiblePdfFetch(120);
}

let pdfHiResTimer = null;
let pdfHiResSeq = 0;
function schedulePdfHiResRefresh(delayMs = 320) {
  if (pdfHiResTimer) clearTimeout(pdfHiResTimer);
  pdfHiResTimer = setTimeout(() => {
    pdfHiResTimer = null;
    refreshVisiblePdfHiRes();
  }, delayMs);
}

async function refreshVisiblePdfHiRes() {
  const doc = m.doc;
  if (!doc || doc.kind !== "pdf" || m.pdfMode === "text") return;
  const needZoom = Math.min(3.0, Math.max(1.5, Number(
    m.pdfZoom === "fit" ? (getPdfSlotWidthPx() / 700) : ((Number(m.pdfZoom) || 1) * 1.4)
  )));
  const realPdf = doc.compiledPdfPath || doc.convertedPath || "";
  const blobKey = realPdf ? "" : (doc.blobKey || "");
  const pathArg = realPdf || doc.path || "";
  if (!pathArg && !blobKey) return;
  const docKey = m.pdfDocKey;
  const seq = ++pdfHiResSeq;

  if (m.pdfMode === "single") {
    const pg = Number(doc.page) || 1;
    const info = m.pdfPageMap.get(pg);
    const curZ = Number(info?.renderedZoom || doc.zoom) || 1.5;
    if (curZ + 0.35 >= needZoom) return;
    const res = await callTool("app_get_pdf_batch", {
      path: pathArg,
      blob_key: blobKey,
      start_page: pg,
      count: 1,
      zoom: needZoom,
      max_pages: doc.partialPreview && doc.pageCount ? doc.pageCount : 0,
    }).catch(() => null);
    if (seq !== pdfHiResSeq || !m.doc || m.doc.kind !== "pdf" || m.pdfDocKey !== docKey || m.pdfMode !== "single") return;
    const pgObj = res?.ok && Array.isArray(res.pages) ? res.pages[0] : null;
    if (!pgObj || !pgObj.imageDataUrl) return;
    m.pdfPageMap.set(pg, { ...pgObj, renderedZoom: needZoom });
    m.doc.imageDataUrl = pgObj.imageDataUrl;
    m.doc._initialPage = pg;
    m.doc.zoom = needZoom;
    m.doc.width = pgObj.width;
    m.doc.height = pgObj.height;
    const img = viewportEl.querySelector(".dv-pdf-single-img");
    if (img) img.src = pgObj.imageDataUrl;
    return;
  }

  const cards = viewportEl.querySelectorAll("[data-dv-pdf-page]");
  const vpRect = viewportEl.getBoundingClientRect();
  let startPg = 0;
  for (const card of cards) {
    const r = card.getBoundingClientRect();
    if (r.bottom < vpRect.top - 100 || r.top > vpRect.bottom + 200) continue;
    const pg = Number(card.dataset.dvPdfPage);
    const info = m.pdfPageMap.get(pg);
    if (!info || !info.imageDataUrl) continue;
    const curZ = Number(info.renderedZoom) || 1.5;
    if (curZ + 0.35 < needZoom) {
      startPg = pg;
      break;
    }
  }
  if (!startPg) return;
  const res = await callTool("app_get_pdf_batch", {
    path: pathArg,
    blob_key: blobKey,
    start_page: startPg,
    count: 3,
    zoom: needZoom,
    max_pages: doc.partialPreview && doc.pageCount ? doc.pageCount : 0,
  }).catch(() => null);
  if (seq !== pdfHiResSeq || !m.doc || m.doc.kind !== "pdf" || m.pdfDocKey !== docKey || m.pdfMode !== "batch") return;
  if (!res || !res.ok || !Array.isArray(res.pages)) return;
  for (const pgObj of res.pages) {
    m.pdfPageMap.set(pgObj.page, { ...pgObj, renderedZoom: needZoom });
    const img = viewportEl.querySelector(`[data-dv-pdf-page="${pgObj.page}"] .dv-pdf-page-slot img.dv-pdf-img`);
    if (img && pgObj.imageDataUrl) img.src = pgObj.imageDataUrl;
  }
}

function applyPdfZoomLive() {
  const tr = T();
  const doc = m.doc;
  const wPx = getPdfSlotWidthPx();
  const slots = viewportEl.querySelectorAll(".dv-pdf-page-slot");
  for (const slot of slots) {
    slot.style.width = `${wPx}px`;
  }
  const singleImg = viewportEl.querySelector(".dv-pdf-single-img");
  if (singleImg) {
    singleImg.classList.toggle("fit", m.pdfZoom === "fit");
    singleImg.style.width = `${wPx}px`;
  }
  const label = document.getElementById("dv-pdf-zoom-label");
  if (label) {
    label.textContent = m.pdfZoom === "fit" ? tr.fitWidth : `${Math.round((Number(m.pdfZoom) || 1) * 100)}%`;
  }
  const sel = document.getElementById("dv-pdf-zoom-sel");
  if (sel) {
    const match = Array.from(sel.options).find((o) => o.value === String(m.pdfZoom));
    if (match) sel.value = match.value;
  }
  if (doc && doc.kind === "pdf" && m.pdfMode === "batch") scheduleVisiblePdfFetch(120);
  if (doc && doc.kind === "pdf" && m.pdfMode !== "text") schedulePdfHiResRefresh(320);
}

async function requestOfficeLayoutUpgrade() {
  const doc = m.doc;
  if (!doc || !doc.layoutPending || (doc.kind !== "pptx" && doc.kind !== "docx")) return;
  const tr = T();
  const seq = ++m.officeLayoutSeq;
  const targetPage = doc.kind === "pptx" ? (m.pptxSlideIdx + 1) : 1;
  const docPath = doc.path || "";
  const blobKey = doc.blobKey || "";
  if (!docPath && !blobKey) return;

  m.officeLayoutLoading = true;
  setStatus(tr.statusRenderingOfficeLayout);
  renderSubbar();

  let res;
  if (blobKey) {
    res = await callTool("app_load_blob", {
      blob_key: blobKey,
      name: doc.name || "",
      page: targetPage,
      zoom: 1.5,
      prefer_mode: "layout",
    }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  } else {
    res = await callTool("app_load_doc", {
      path: docPath,
      page: targetPage,
      zoom: 1.5,
      prefer_mode: "layout",
    }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  }

  if (seq !== m.officeLayoutSeq) return;
  m.officeLayoutLoading = false;
  if (!m.doc || ((m.doc.path || "") !== docPath) || ((m.doc.blobKey || "") !== blobKey)) return;

  if (!res || res.ok === false || !res.document || res.document.kind !== "pdf") {
    m.doc.layoutPending = false;
    setStatus(tr.statusOfficeLayoutFallback(res?.error || ""), false);
    renderSubbar();
    return;
  }

  const wasPptx = m.doc.kind === "pptx";
  const wasDocx = m.doc.kind === "docx";
  const prevScrollRatio = viewportEl.scrollHeight > viewportEl.clientHeight
    ? (viewportEl.scrollTop / Math.max(1, viewportEl.scrollHeight - viewportEl.clientHeight))
    : 0;
  const jumpPage = wasPptx ? (m.pptxSlideIdx + 1) : targetPage;
  m.doc = res.document;
  m.doc.page = Math.max(1, Math.min(m.doc.pageCount || 1, jumpPage));
  m.pdfMode = "batch";
  m.pdfBatchPages = [];
  syncPdfPageMapFromDoc(m.doc);
  setStatus(tr.statusOfficeLayoutReady(pdfViaLabel(m.doc.convertedVia)));
  renderToolbar();
  renderSubbar();
  renderBanner();
  renderChromeToggle();
  renderPdfSearchHitBar();
  renderViewport();
  if (wasPptx && m.doc.page > 1) {
    const card = viewportEl.querySelector(`[data-dv-pdf-page="${m.doc.page}"]`);
    if (card) {
      m.programmaticScrollUntil = Date.now() + 600;
      card.scrollIntoView({ block: "start" });
    }
  } else if (wasDocx && prevScrollRatio > 0.01) {
    const targetTop = Math.round(prevScrollRatio * Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight));
    m.programmaticScrollUntil = Date.now() + 400;
    viewportEl.scrollTop = targetTop;
  }
  scheduleVisiblePdfFetch(40);
}

let pdfSearchDebounceTimer = null;
function schedulePdfSearch() {
  if (pdfSearchDebounceTimer) clearTimeout(pdfSearchDebounceTimer);
  pdfSearchDebounceTimer = setTimeout(() => {
    pdfSearchDebounceTimer = null;
    runPdfSearch(m.pdfSearchQuery);
  }, 260);
}

async function runPdfSearch(rawQuery) {
  const doc = m.doc;
  if (!doc || doc.kind !== "pdf") return;
  const q = String(rawQuery || "").trim();
  const seq = ++m.pdfSearchSeq;
  if (!q) {
    m.pdfSearchLastRunQuery = "";
    m.pdfSearchHits = [];
    m.pdfSearchIdx = -1;
    m.pdfSearchTotal = 0;
    m.pdfSearchMatchedPages = 0;
    m.pdfSearchBusy = false;
    const focusInfo = captureFocusState();
    renderSubbar();
    renderPdfSearchHitBar();
    restoreFocusState(focusInfo);
    return;
  }
  const realPdf = doc.compiledPdfPath || doc.convertedPath || "";
  const blobKey = realPdf ? "" : (doc.blobKey || "");
  const pathArg = realPdf || doc.path || "";
  if (!pathArg && !blobKey) return;
  m.pdfSearchBusy = true;
  m.pdfSearchLastRunQuery = q.toLowerCase();
  const res = await callTool("app_search_pdf", {
    path: pathArg,
    blob_key: blobKey,
    query: q,
    max_hits: 120,
    max_pages: doc.partialPreview ? (Number(doc.pageCount) || 0) : 0,
  }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  if (seq !== m.pdfSearchSeq) return;
  m.pdfSearchBusy = false;
  if (!res || res.ok === false) {
    m.pdfSearchHits = [];
    m.pdfSearchIdx = -1;
    m.pdfSearchTotal = 0;
    m.pdfSearchMatchedPages = 0;
  } else {
    m.pdfSearchHits = Array.isArray(res.hits) ? res.hits : [];
    m.pdfSearchTotal = Number(res.totalMatches) || 0;
    m.pdfSearchMatchedPages = Number(res.matchedPages) || m.pdfSearchHits.length;
    m.pdfSearchIdx = m.pdfSearchHits.length ? 0 : -1;
  }
  const focusInfo = captureFocusState();
  renderSubbar();
  renderPdfSearchHitBar();
  restoreFocusState(focusInfo);
  if (m.pdfSearchHits.length > 0) {
    goToPdfPage(m.pdfSearchHits[0].page);
  }
}

function stepPdfSearch(dir) {
  if (!m.pdfSearchHits.length) return;
  const len = m.pdfSearchHits.length;
  m.pdfSearchIdx = (m.pdfSearchIdx + dir + len) % len;
  const hit = m.pdfSearchHits[m.pdfSearchIdx];
  const focusInfo = captureFocusState();
  renderSubbar();
  renderPdfSearchHitBar();
  restoreFocusState(focusInfo);
  if (hit?.page) goToPdfPage(hit.page);
}

function renderPdfSearchHitBar() {
  if (typeof pdfSearchHitBarEl > "u" || !pdfSearchHitBarEl) return;
  const doc = m.doc;
  if (!doc || doc.kind !== "pdf" || !m.pdfSearchHits.length || m.pdfSearchIdx < 0) {
    pdfSearchHitBarEl.className = "dv-pdf-search-hit-bar hidden";
    pdfSearchHitBarEl.replaceChildren();
    return;
  }
  const hit = m.pdfSearchHits[m.pdfSearchIdx];
  const tr = T();
  const snip = el("span", { className: "dv-pdf-search-snippet" });
  appendHighlightedText(snip, hit.snippet || "", [m.pdfSearchQuery]);
  pdfSearchHitBarEl.className = "dv-pdf-search-hit-bar";
  pdfSearchHitBarEl.replaceChildren(
    el("span", { className: "dv-sheet-match-pill", textContent: tr.pdfSearchHitLabel(hit.page, hit.count || 1) }),
    snip,
  );
}

let jsonSearchDebounceTimer = null;
function scheduleJsonSearchRender() {
  if (jsonSearchDebounceTimer) clearTimeout(jsonSearchDebounceTimer);
  jsonSearchDebounceTimer = setTimeout(() => {
    jsonSearchDebounceTimer = null;
    const focusInfo = captureFocusState();
    renderViewport();
    restoreFocusState(focusInfo);
  }, 160);
}
function flushJsonSearchRender() {
  if (jsonSearchDebounceTimer) {
    clearTimeout(jsonSearchDebounceTimer);
    jsonSearchDebounceTimer = null;
  }
  const focusInfo = captureFocusState();
  renderViewport();
  restoreFocusState(focusInfo);
}

let jsonlDebounceTimer = null;
function scheduleJsonlReload() {
  if (jsonlDebounceTimer) clearTimeout(jsonlDebounceTimer);
  jsonlDebounceTimer = setTimeout(() => {
    jsonlDebounceTimer = null;
    reloadCurrentDoc({ row_offset: 0, query: m.jsonlQuery, preserveFilters: true });
  }, 260);
}
function flushJsonlReload() {
  if (jsonlDebounceTimer) {
    clearTimeout(jsonlDebounceTimer);
    jsonlDebounceTimer = null;
  }
  reloadCurrentDoc({ row_offset: 0, query: m.jsonlQuery, preserveFilters: true });
}

async function compileCurrentLatex() {
  const doc = m.doc;
  if (!doc || doc.kind !== "latex" || m.texCompiling) return;
  const tr = T();
  m.texCompiling = true;
  setStatus(tr.texCompiling);
  renderSubbar();
  const compiler = m.texCompiler || doc.latexCompiler?.preferred || "";
  const res = await callTool("app_compile_latex", {
    path: doc.path || "",
    blob_key: doc.blobKey || "",
    compiler,
    page: 1,
    zoom: pdfZoomNum(),
  }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  m.texCompiling = false;
  if (!res || res.ok === false || !res.document) {
    setStatus(tr.texCompileFailed(res?.error || ""), true);
    renderSubbar();
    return;
  }
  m.texReturnDoc = doc;
  m.doc = res.document;
  m.pdfMode = "batch";
  m.pdfBatchPages = [];
  syncPdfPageMapFromDoc(m.doc);
  setStatus(tr.texCompileOk(res.compiler || compiler));
  renderAll();
  scheduleVisiblePdfFetch(40);
}

function getParsedJsonDoc(doc) {
  const key = `${doc?.path || doc?.blobKey || doc?.name || ""}:${doc?.size || 0}:${(doc?.source || "").length}`;
  if (m.jsonParsedCache.key === key) return m.jsonParsedCache;
  if (!doc?.valid) {
    m.jsonParsedCache = { key, obj: null, valid: false };
    return m.jsonParsedCache;
  }
  try {
    const obj = JSON.parse(doc.pretty || doc.source || "");
    m.jsonParsedCache = { key, obj, valid: true };
  } catch {
    m.jsonParsedCache = { key, obj: null, valid: false };
  }
  return m.jsonParsedCache;
}

function jsonPathSegment(base, key, isArr) {
  if (isArr) return `${base}[${key}]`;
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(String(key))) return `${base}.${key}`;
  return `${base}[${JSON.stringify(String(key))}]`;
}

function formatJsonInlineSummary(val) {
  if (val === null) return "null";
  if (typeof val === "string") return val.length > 60 ? `${val.slice(0, 60)}…` : val;
  if (Array.isArray(val)) return `Array(${val.length})`;
  if (typeof val === "object") {
    const keys = Object.keys(val);
    return `{${keys.slice(0, 3).join(", ")}${keys.length > 3 ? ", …" : ""}} (${keys.length})`;
  }
  return String(val);
}

function buildJsonTreeEl(val, opts = {}) {
  const { search = "", collapsedSet = new Set(), onToggle = () => {}, maxNodes = 3000, rootPath = "$", defaultOpen = true } = opts;
  const qLow = String(search || "").trim().toLowerCase();
  const root = el("div", { className: "dv-json-tree" });
  let count = 0;
  let capped = false;
  const tr = T();

  function renderPrimitive(v, target) {
    if (v === null) {
      target.append(el("span", { className: "dv-json-null", textContent: "null" }));
    } else if (typeof v === "boolean") {
      target.append(el("span", { className: "dv-json-bool", textContent: String(v) }));
    } else if (typeof v === "number") {
      target.append(el("span", { className: "dv-json-num", textContent: String(v) }));
    } else if (typeof v === "string") {
      const s = `"${v}"`;
      const sp = el("span", { className: "dv-json-str" });
      if (qLow) appendHighlightedText(sp, s, [search]);
      else sp.textContent = s;
      target.append(sp);
    } else {
      target.append(document.createTextNode(String(v)));
    }
  }

  function renderNode(value, key, isArrItem, path, depth) {
    if (count >= maxNodes) {
      capped = true;
      return;
    }
    count += 1;
    const isContainer = value !== null && typeof value === "object";
    const isArr = Array.isArray(value);
    const hasKey = key !== null && key !== undefined;
    const indentPx = depth * 16;

    const row = el("div", { className: "dv-json-row" });
    if (indentPx > 0) row.append(el("span", { className: "dv-json-indent", style: `width:${indentPx}px` }));

    if (isContainer) {
      const entries = isArr ? value.map((v, i) => [i, v]) : Object.entries(value);
      const isCollapsed = entries.length > 0 && collapsedSet.has(path);
      const toggleBtn = el("button", {
        className: "dv-json-toggle",
        textContent: entries.length === 0 ? "·" : (isCollapsed ? "▸" : "▾"),
        disabled: entries.length === 0,
        onClick: (ev) => {
          ev.stopPropagation();
          onToggle(path);
        },
      });
      row.append(toggleBtn);
      if (hasKey) {
        const kSpan = el("span", { className: "dv-json-key" });
        const kText = isArrItem ? `[${key}]` : JSON.stringify(String(key));
        if (qLow) appendHighlightedText(kSpan, kText, [search]);
        else kSpan.textContent = kText;
        row.append(kSpan, el("span", { className: "dv-json-punct", textContent: ": " }));
      }
      if (entries.length === 0) {
        row.append(el("span", { className: "dv-json-punct", textContent: isArr ? "[]" : "{}" }));
      } else if (isCollapsed) {
        row.append(
          el("span", { className: "dv-json-punct", textContent: isArr ? "[" : "{" }),
          el("span", { className: "dv-json-summary", textContent: ` ${isArr ? `${entries.length} items` : `${entries.length} keys`} ` }),
          el("span", { className: "dv-json-punct", textContent: isArr ? "]" : "}" }),
        );
      } else {
        row.append(el("span", { className: "dv-json-punct", textContent: isArr ? "[" : "{" }));
      }
      row.append(el("button", {
        className: "dv-json-copy-path",
        textContent: tr.jsonCopyPath,
        title: path,
        onClick: (ev) => {
          ev.stopPropagation();
          copyTextWithStatus(path, tr.jsonPathCopied(path));
        },
      }));
      root.append(row);

      if (!isCollapsed && entries.length > 0) {
        for (const [ck, cv] of entries) {
          if (count >= maxNodes) {
            capped = true;
            break;
          }
          renderNode(cv, ck, isArr, jsonPathSegment(path, ck, isArr), depth + 1);
        }
        if (count < maxNodes) {
          const closeRow = el("div", { className: "dv-json-row" });
          if (indentPx > 0) closeRow.append(el("span", { className: "dv-json-indent", style: `width:${indentPx}px` }));
          closeRow.append(
            el("span", { className: "dv-json-toggle", textContent: "" }),
            el("span", { className: "dv-json-punct", textContent: isArr ? "]" : "}" }),
          );
          root.append(closeRow);
        }
      }
    } else {
      row.append(el("span", { className: "dv-json-toggle", textContent: "" }));
      if (hasKey) {
        const kSpan = el("span", { className: "dv-json-key" });
        const kText = isArrItem ? `[${key}]` : JSON.stringify(String(key));
        if (qLow) appendHighlightedText(kSpan, kText, [search]);
        else kSpan.textContent = kText;
        row.append(kSpan, el("span", { className: "dv-json-punct", textContent: ": " }));
      }
      renderPrimitive(value, row);
      row.append(el("button", {
        className: "dv-json-copy-path",
        textContent: tr.jsonCopyPath,
        title: path,
        onClick: (ev) => {
          ev.stopPropagation();
          copyTextWithStatus(path, tr.jsonPathCopied(path));
        },
      }));
      root.append(row);
    }
  }

  renderNode(val, null, false, rootPath, 0);
  if (capped) {
    root.append(el("div", {
      className: "dv-note-warn",
      textContent: activeLang() === "zh-CN"
        ? `节点数超过 ${maxNodes}，仅渲染前 ${maxNodes} 个节点，可切换「格式化源码」查看完整内容。`
        : `More than ${maxNodes} nodes; showing first ${maxNodes}. Switch to Formatted view for full output.`,
    }));
  }
  return root;
}

function collectAllJsonPaths(val, maxNodes = 3000) {
  const paths = [];
  const stack = [[val, "$"]];
  while (stack.length && paths.length < maxNodes) {
    const [cur, p] = stack.pop();
    if (cur === null || typeof cur !== "object") continue;
    const isArr = Array.isArray(cur);
    const entries = isArr ? cur.map((v, i) => [i, v]) : Object.entries(cur);
    if (entries.length > 0) paths.push(p);
    for (let i = entries.length - 1; i >= 0; i--) {
      const [k, v] = entries[i];
      if (v !== null && typeof v === "object") {
        stack.push([v, jsonPathSegment(p, k, isArr)]);
      }
    }
  }
  return paths;
}

function appendLatexHighlightedLine(parent, line) {
  // Pure DOM tokenization (no innerHTML). Handles comments, math, \begin/\end, commands, braces.
  const s = String(line || "");
  if (!s) {
    parent.append(document.createTextNode(" "));
    return;
  }
  const re = /(?<!\\)%.*|\\(?:begin|end)\{[^}]*\}|\$\$?[^$]*\$\$?|\\[a-zA-Z@]+\*?|[{}\[\]]/g;
  let last = 0;
  let match;
  while ((match = re.exec(s)) !== null) {
    if (match.index > last) parent.append(document.createTextNode(s.slice(last, match.index)));
    const tok = match[0];
    let cls = "";
    if (tok.startsWith("%")) cls = "dv-tex-comment";
    else if (tok.startsWith("\\begin{") || tok.startsWith("\\end{")) cls = "dv-tex-env";
    else if (tok.startsWith("$")) cls = "dv-tex-math";
    else if (tok.startsWith("\\")) cls = "dv-tex-cmd";
    else cls = "dv-tex-brace";
    parent.append(el("span", { className: cls, textContent: tok }));
    last = match.index + tok.length;
  }
  if (last < s.length) parent.append(document.createTextNode(s.slice(last)));
}

function scheduleSheetReload() {
  if (sheetDebounceTimer) clearTimeout(sheetDebounceTimer);
  sheetDebounceTimer = setTimeout(() => {
    sheetDebounceTimer = null;
    reloadCurrentDoc({
      sheet: m.doc?.activeSheet || "",
      row_offset: 0,
      query: m.sheetQuery,
      column_filters: activeColFiltersObj(),
      preserveFilters: true,
    });
  }, 260);
}

function flushSheetReload() {
  if (sheetDebounceTimer) {
    clearTimeout(sheetDebounceTimer);
    sheetDebounceTimer = null;
  }
  reloadCurrentDoc({
    sheet: m.doc?.activeSheet || "",
    row_offset: 0,
    query: m.sheetQuery,
    column_filters: activeColFiltersObj(),
    preserveFilters: true,
  });
}

function clearAllSheetFiltersAndReload() {
  if (sheetDebounceTimer) {
    clearTimeout(sheetDebounceTimer);
    sheetDebounceTimer = null;
  }
  m.sheetQuery = "";
  m.sheetColFilters = {};
  reloadCurrentDoc({
    sheet: m.doc?.activeSheet || "",
    row_offset: 0,
    query: "",
    column_filters: {},
    preserveFilters: true,
  });
}

function captureFocusState() {
  const act = document.activeElement;
  if (!act || !act.dataset || !act.dataset.dvFocusKey) return null;
  return {
    key: act.dataset.dvFocusKey,
    start: typeof act.selectionStart == "number" ? act.selectionStart : null,
    end: typeof act.selectionEnd == "number" ? act.selectionEnd : null,
  };
}

function restoreFocusState(info) {
  if (!info || !info.key) return;
  const nodes = document.querySelectorAll("[data-dv-focus-key]");
  for (const node of nodes) {
    if (node.dataset.dvFocusKey === info.key) {
      node.focus();
      if (info.start !== null && typeof node.setSelectionRange == "function") {
        try { node.setSelectionRange(info.start, info.end ?? info.start); } catch {}
      }
      break;
    }
  }
}

function sheetColLetter(idx) {
  let n = idx + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function appendHighlightedText(parent, text, needles) {
  const str = String(text ?? "");
  const cleanNeedles = (needles || []).map((x) => String(x || "").trim()).filter(Boolean);
  if (!str || !cleanNeedles.length) {
    parent.append(document.createTextNode(str));
    return;
  }
  const low = str.toLowerCase();
  const ranges = [];
  for (const nd of cleanNeedles) {
    const nLow = nd.toLowerCase();
    let pos = 0;
    while (pos < low.length) {
      const hit = low.indexOf(nLow, pos);
      if (hit < 0) break;
      ranges.push([hit, hit + nLow.length]);
      pos = hit + Math.max(1, nLow.length);
    }
  }
  if (!ranges.length) {
    parent.append(document.createTextNode(str));
    return;
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const [s, e] of ranges) {
    if (!merged.length || s > merged[merged.length - 1][1]) merged.push([s, e]);
    else if (e > merged[merged.length - 1][1]) merged[merged.length - 1][1] = e;
  }
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor) parent.append(document.createTextNode(str.slice(cursor, s)));
    parent.append(el("mark", { className: "dv-hl", textContent: str.slice(s, e) }));
    cursor = e;
  }
  if (cursor < str.length) parent.append(document.createTextNode(str.slice(cursor)));
}

function renderSheetMatchCount(doc) {
  const tr = T();
  const total = Number(doc.totalRows) || 0;
  const filtered = typeof doc.filteredRows == "number" ? doc.filteredRows : total;
  const isFiltered = !!(String(doc.activeQuery || "").trim() || Object.keys(doc.activeColumnFilters || {}).length > 0 || hasAnySheetFilter());
  if (!isFiltered) return null;
  return el("span", {
    className: `dv-sheet-match-pill${filtered === 0 ? " zero" : ""}`,
    textContent: tr.sheetMatched(filtered, total),
  });
}

function copyTextWithStatus(text, okMsg) {
  if (!text && text !== "") return;
  navigator.clipboard.writeText(text)
    .then(() => setStatus(okMsg))
    .catch(() => setStatus(T().svgCopyFailed, true));
}

function normalizeLangPref(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "auto") return "auto";
  if (s === "zh" || s === "zh-cn" || s === "zh-hans" || s === "zh-sg" || s.startsWith("zh")) return "zh-CN";
  if (s === "en" || s.startsWith("en-")) return "en";
  return "";
}

function activeLang() {
  if (m.langPref === "zh-CN" || m.langPref === "en") return m.langPref;
  const candidate = String(m.hostLocale || navigator.language || "").trim().toLowerCase();
  return candidate.startsWith("zh") ? "zh-CN" : "en";
}

function T() {
  return I18N[activeLang()] || I18N.en;
}

function applyDocLocale() {
  const lang = activeLang();
  document.documentElement.lang = lang;
  document.title = T().appTitle;
  dvResizer.title = T().splitterTitle;
}

function syncLangPref(val) {
  const norm = normalizeLangPref(val);
  if (!norm || !VALID_LANG_PREFS.has(norm) || norm === m.langPref) return false;
  m.langPref = norm;
  applyDocLocale();
  return true;
}

function roleKeyFromItem(item) {
  if (item?.roleKey) return String(item.roleKey);
  const r = String(item?.role || "");
  if (r === "产物" || r === "Output") return "output";
  if (r === "上传" || r === "Upload") return "upload";
  if (r === "预览" || r === "Preview") return "preview";
  if (r === "提及" || r === "Mention") return "mention";
  if (r === "读取" || r === "Read") return "read";
  return "";
}

function roleLabel(item) {
  const t = T();
  switch (roleKeyFromItem(item)) {
    case "output": return t.roleOutput;
    case "upload": return t.roleUpload;
    case "preview": return t.rolePreview;
    case "mention": return t.roleMention;
    case "read": return t.roleRead;
    default: return String(item?.role || "");
  }
}

function roleBadgeClass(item) {
  const k = roleKeyFromItem(item);
  if (k === "output") return "dv-role-badge dv-role-out";
  if (k === "upload") return "dv-role-badge dv-role-up";
  return "dv-role-badge dv-role-read";
}

function fmtBytes(e) {
  let t = Math.max(0, Number(e) || 0);
  const n = ["B", "KB", "MB", "GB"];
  for (let o = 0; o < n.length; o++) {
    if (t < 1024 || o === n.length - 1) return o === 0 ? `${Math.floor(t)} B` : `${t.toFixed(1)} ${n[o]}`;
    t /= 1024;
  }
  return `${e} B`;
}

function b64ToBytes(e) {
  const t = atob(String(e || ""));
  const n = new Uint8Array(t.length);
  for (let o = 0; o < t.length; o++) n[o] = t.charCodeAt(o);
  return n;
}

function bytesToB64(e) {
  let t = "";
  const n = 32768;
  for (let o = 0; o < e.length; o += n) t += String.fromCharCode.apply(null, e.subarray(o, o + n));
  return btoa(t);
}

function rememberBlob(e, t) {
  if (!e) return;
  if (m.blobMap.has(e)) m.blobMap.delete(e);
  m.blobMap.set(e, t);
  while (m.blobMap.size > 3) {
    const n = m.blobMap.keys().next().value;
    m.blobMap.delete(n);
  }
}

function b64ByteLen(b64) {
  const s = String(b64 || "");
  if (!s) return 0;
  let pad = 0;
  if (s.endsWith("==")) pad = 2;
  else if (s.endsWith("=")) pad = 1;
  return Math.max(0, Math.floor((s.length * 3) / 4) - pad);
}

function b64Head(b64, maxBytes = 4096) {
  const needChars = Math.ceil(maxBytes / 3) * 4;
  const slice = String(b64 || "").slice(0, needChars);
  try {
    const raw = b64ToBytes(slice);
    return bytesToB64(raw.subarray(0, maxBytes));
  } catch {
    return "";
  }
}

async function readHostFileResource(e, opts = {}) {
  const needBytes = opts.needBytes !== false;
  const t = await Ke.readServerResource({ uri: e });
  const n = Array.isArray(t?.contents) ? t.contents[0] : null;
  if (!n) throw new Error(T().hostNoContent);
  if (typeof n.blob == "string") {
    return {
      b64: n.blob,
      u8: needBytes ? b64ToBytes(n.blob) : null,
      byteLength: b64ByteLen(n.blob),
    };
  }
  if (typeof n.text == "string") {
    const o = new TextEncoder().encode(n.text);
    return { b64: bytesToB64(o), u8: o, byteLength: o.byteLength };
  }
  throw new Error(T().hostUnsupportedFormat);
}

async function uploadAndLoadBlob(e, t, n, o = {}) {
  const r = 7e5;
  const s = {
    page: o.page || 1,
    zoom: o.zoom || pdfZoomNum(),
    sheet: o.sheet || "",
    row_offset: o.row_offset || 0,
    query: o.query !== void 0 ? o.query : "",
    column_filters: o.column_filters || null,
    prefer_mode: o.prefer_mode || "",
  };
  if (n.length <= r) {
    return await callTool("app_load_blob", { blob_key: e, name: t, blob_b64: n, ...s });
  }
  const i = Math.ceil(n.length / r);
  for (let c = 0; c < i; c++) {
    setStatus(T().statusReadingChunk(c + 1, i));
    renderBanner();
    const u = n.slice(c * r, (c + 1) * r);
    const p = await callTool("app_put_blob_chunk", {
      blob_key: e,
      name: t,
      chunk_b64: u,
      index: c,
      total: i,
    });
    if (!p || p.ok === false) return p || { ok: false, error: T().statusChunkFailed };
  }
  return await callTool("app_load_blob", { blob_key: e, name: t, ...s });
}

async function loadBlobOpts(e, t = {}) {
  if (!e) return;
  const sameBlob = m.doc?.blobKey === e;
  if (!sameBlob || (!t.preserveFilters && t.sheet !== void 0 && t.sheet !== m.doc?.activeSheet)) {
    resetSheetFilters();
  }
  const reqSeq = ++m.sheetReqSeq;
  const q = t.query !== void 0 ? t.query : (sameBlob ? m.sheetQuery : "");
  const cf = t.column_filters !== void 0 ? t.column_filters : (sameBlob ? activeColFiltersObj() : {});
  const prefMode = t.prefer_mode !== void 0 ? t.prefer_mode : (sameBlob && m.doc?.kind === "pdf" && m.doc?.supportsFastMode ? "layout" : "");
  if (prefMode === "fast") {
    m.officeLayoutSeq += 1;
    m.officeLayoutLoading = false;
  }
  m.loading = true;
  setStatus(T().statusReadingDoc);
  renderToolbar();
  const focusInfo = captureFocusState();
  let n = await callTool("app_load_blob", {
    blob_key: e,
    name: m.doc?.name || "",
    page: t.page || 1,
    zoom: t.zoom || pdfZoomNum(),
    sheet: t.sheet || "",
    row_offset: t.row_offset || 0,
    query: q,
    column_filters: cf,
    prefer_mode: prefMode,
  });
  if (reqSeq !== m.sheetReqSeq) return;
  if (n?.cacheMiss && m.blobMap.has(e)) {
    const o = m.blobMap.get(e);
    n = await uploadAndLoadBlob(e, o.name, o.b64, { ...t, query: q, column_filters: cf, prefer_mode: prefMode });
    if (reqSeq !== m.sheetReqSeq) return;
  }
  m.loading = false;
  if (!n || n.ok === false || !n.document) {
    setStatus(n?.error || T().statusReadFailed, true);
    renderAll();
    restoreFocusState(focusInfo);
    return;
  }
  const prevPptIdx = t.restorePptIdx;
  m.doc = n.document;
  if (!sameBlob) resetDocViewModes();
  else {
    m.pdfBatchPages = [];
    m.mmdRenderSeq += 1;
  }
  if (typeof prevPptIdx == "number" && m.doc.kind === "pptx") {
    m.pptxSlideIdx = Math.max(0, Math.min((m.doc.slideCount || 1) - 1, prevPptIdx));
  }
  m.imgNaturalSize = { w: Number(m.doc.width) || 0, h: Number(m.doc.height) || 0 };
  if (m.doc.kind === "pdf") {
    if (!sameBlob) m.pdfMode = "batch";
    syncPdfPageMapFromDoc(m.doc);
  }
  setStatus(T().statusOpened(m.doc.name));
  syncTabTitle();
  renderAll();
  restoreFocusState(focusInfo);
  if (m.doc.kind === "pdf" && m.pdfMode === "batch") scheduleVisiblePdfFetch(40);
  if (m.doc.layoutPending) requestOfficeLayoutUpgrade();
}

function reloadCurrentDoc(e = {}) {
  if (m.doc?.compiledPdfPath && m.doc?.kind === "pdf" && m.doc?.compiledFrom === "latex") {
    return loadDocPath(m.doc.compiledPdfPath, { ...e, keepTexReturn: true });
  }
  return m.doc?.blobKey ? loadBlobOpts(m.doc.blobKey, e) : m.doc?.path ? loadDocPath(m.doc.path, e) : void 0;
}

async function openFileEntry(e) {
  const t = String(e?.resourceUri || e?.uri || "").trim();
  let n = String(e?.name || "").trim();
  if (!n && t) {
    try { n = decodeURIComponent(t.split("/").pop() || "file"); }
    catch { n = t.split("/").pop() || "file"; }
  }
  if (!n) n = "file";
  const o = n.includes(".") ? n.split(".").pop().toLowerCase() : "";
  m.isFileViewer = true;
  m.sidebarOpen = false;
  m.loading = true;
  resetSheetFilters();
  resetDocViewModes();
  setStatus(T().statusOpeningFile(n));
  renderAll();
  await connectReady;
  if (t) {
    try {
      const isFastImg = !!FAST_IMG_MIME[o];
      const { b64: r, u8: s, byteLength } = await readHostFileResource(t, { needBytes: !isFastImg || o === "svg" });
      if (isFastImg) {
        const effSize = s ? s.byteLength : byteLength;
        const u = o === "svg" && s ? new TextDecoder("utf-8").decode(s) : "";
        const p = u.length > 2e5;
        m.doc = {
          kind: "image",
          name: n,
          path: "",
          ext: o,
          size: effSize,
          sizeText: fmtBytes(effSize),
          mtime: "",
          mimeType: FAST_IMG_MIME[o],
          imageDataUrl: `data:${FAST_IMG_MIME[o]};base64,${r}`,
          isSvg: o === "svg",
          ...(o === "svg" ? { svgSource: u.slice(0, 2e5), svgTruncated: p } : {}),
          ...(effSize > 10 * 1024 * 1024 ? {
            partialPreview: true,
            partialPreviewInfo: {
              fileSize: effSize,
              fileSizeText: fmtBytes(effSize),
              unit: "image",
              shownCount: 0,
              totalCount: 0,
            },
          } : {}),
        };
        m.loading = false;
        m.imgView = "preview";
        m.imgNaturalSize = { w: 0, h: 0 };
        setStatus(T().statusOpened(n));
        syncTabTitle();
        renderAll();
        callTool("app_resolve_local_file", {
          name: n,
          size: effSize,
          head_b64: s ? bytesToB64(s.subarray(0, 4096)) : b64Head(r, 4096),
          workspace: m.workspace || "",
          resource_uri: t,
        }).then((h) => {
          if (h?.ok && h.path && m.doc && !m.doc.path && m.doc.name === n) {
            m.doc.path = h.path;
            m.doc.mtime = h.mtime || "";
            if (h.conversationId) m.conversationId = h.conversationId;
            if (Array.isArray(h.docs)) m.docs = h.docs;
            renderToolbar();
            renderSubbar();
            refreshPartialFooterInPlace();
            if (m.sidebarOpen) renderFileList();
          }
        }).catch(() => {});
        return;
      }
      rememberBlob(t, { name: n, b64: r, byteSize: s.byteLength });
      const i = await uploadAndLoadBlob(t, n, r, { page: 1, zoom: pdfZoomNum() });
      m.loading = false;
      if (!i || i.ok === false || !i.document) {
        setStatus(i?.error || T().statusReadFailed, true);
        renderAll();
        return;
      }
      m.doc = i.document;
      resetDocViewModes();
      m.imgNaturalSize = { w: Number(m.doc.width) || 0, h: Number(m.doc.height) || 0 };
      if (m.doc.kind === "pdf") {
        m.pdfMode = "batch";
        syncPdfPageMapFromDoc(m.doc);
      }
      setStatus(T().statusOpened(m.doc.name));
      syncTabTitle();
      renderAll();
      if (m.doc.kind === "pdf" && m.pdfMode === "batch") scheduleVisiblePdfFetch(40);
      if (m.doc.layoutPending) requestOfficeLayoutUpgrade();
      // Resolve local path asynchronously after first paint so open/reveal stays available without blocking preview.
      if (!m.doc.path) {
        callTool("app_resolve_local_file", {
          name: n,
          size: s.byteLength,
          head_b64: bytesToB64(s.subarray(0, 4096)),
          workspace: m.workspace || "",
          resource_uri: t,
        }).then((h) => {
          if (h?.ok && h.path && m.doc && !m.doc.path && m.doc.name === n) {
            m.doc.path = h.path;
            m.doc.mtime = h.mtime || "";
            if (h.conversationId) m.conversationId = h.conversationId;
            if (Array.isArray(h.docs)) m.docs = h.docs;
            renderToolbar();
            renderSubbar();
            refreshPartialFooterInPlace();
            if (m.sidebarOpen) renderFileList();
          }
        }).catch(() => {});
      } else if (i.matchedConversationId && i.matchedConversationId !== m.conversationId) {
        m.conversationId = i.matchedConversationId;
        if (m.sidebarOpen) refreshList().catch(() => {});
      }
      return;
    } catch (r) {
      let s = String(e?.fallbackPath || "");
      try {
        const i = await callTool("app_resolve_local_file", {
          name: n,
          size: -1,
          workspace: m.workspace || "",
          resource_uri: t,
        });
        if (i?.ok && i.path) s = i.path;
      } catch {}
      if (s) {
        await loadDocPath(s, { page: 1, zoom: pdfZoomNum() });
        return;
      }
      m.loading = false;
      setStatus(T().statusFileReadFail10mb(r?.message || r), true);
      renderAll();
      return;
    }
  }
  m.loading = false;
  setStatus(T().statusNoResourceUri, true);
  renderAll();
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k === "value") node.value = String(v);
    else if (k === "title") node.title = String(v);
    else if (k === "alt") node.alt = String(v);
    else if (k === "src") node.src = String(v);
    else if (k === "placeholder") node.placeholder = String(v);
    else if (k === "disabled") node.disabled = !!v;
    else if (k === "type") node.type = String(v);
    else if (k === "min" || k === "max" || k === "step") node.setAttribute(k, String(v));
    else if (k.startsWith("on") && typeof v == "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child == null || child === false) continue;
    node.append(typeof child == "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function fileUriToPath(e) {
  const t = String(e || "").trim();
  if (!t) return "";
  if (!t.toLowerCase().startsWith("file://")) return t;
  try {
    const n = new URL(t);
    let o = decodeURIComponent(n.pathname || "");
    if (/^\/[A-Za-z]:/.test(o)) o = o.slice(1);
    return o;
  } catch {
    return t.replace(/^file:\/\/\/?/i, "");
  }
}

function extBadgeClass(e) {
  const t = String(e || "").toLowerCase();
  if (t === "pdf") return "dv-badge dv-badge-pdf";
  if (t === "docx") return "dv-badge dv-badge-docx";
  if (t === "xlsx" || t === "csv" || t === "tsv") return "dv-badge dv-badge-xlsx";
  if (t === "pptx") return "dv-badge dv-badge-pptx";
  if (t === "svg") return "dv-badge dv-badge-svg";
  if (MARKDOWN_EXTS.has(t)) return "dv-badge dv-badge-md";
  if (HTML_EXTS.has(t)) return "dv-badge dv-badge-html";
  if (MERMAID_EXTS.has(t)) return "dv-badge dv-badge-mmd";
  if (JSON_EXTS.has(t)) return "dv-badge dv-badge-json";
  if (LATEX_EXTS.has(t)) return "dv-badge dv-badge-tex";
  if (LEGACY_OFFICE_EXTS.has(t)) return "dv-badge dv-badge-legacy";
  return "dv-badge dv-badge-img";
}

function setStatus(e, t = false) {
  m.statusText = e || "";
  m.statusIsError = !!t;
  renderBanner();
}

function sanitizeDocxHtml(e) {
  const t = document.createDocumentFragment();
  if (!e) return t;
  const o = new DOMParser().parseFromString(e, "text/html");
  function walk(s) {
    if (s.nodeType === Node.TEXT_NODE) return document.createTextNode(s.textContent || "");
    if (s.nodeType !== Node.ELEMENT_NODE) return null;
    const i = s.tagName.toLowerCase();
    if (["script", "style", "iframe", "object", "embed", "form"].includes(i)) return null;
    if (!DOCX_ALLOWED_TAGS.has(i)) {
      const u = document.createDocumentFragment();
      for (const p of s.childNodes) {
        const h = walk(p);
        if (h) u.append(h);
      }
      return u;
    }
    const c = document.createElement(i);
    if (i === "img") {
      const u = s.getAttribute("src") || "";
      if (SAFE_DATA_IMG_RE.test(u)) c.setAttribute("src", u);
      const p = s.getAttribute("alt") || "";
      if (p) c.setAttribute("alt", p);
      return c;
    }
    if (i === "td" || i === "th") {
      const u = s.getAttribute("colspan");
      const p = s.getAttribute("rowspan");
      if (u && /^\d+$/.test(u)) c.setAttribute("colspan", u);
      if (p && /^\d+$/.test(p)) c.setAttribute("rowspan", p);
    }
    if (i === "a") {
      const u = s.getAttribute("href") || "";
      if (/^https?:\/\//i.test(u)) {
        c.setAttribute("href", u);
        c.setAttribute("target", "_blank");
        c.setAttribute("rel", "noopener noreferrer");
      }
    }
    for (const u of s.childNodes) {
      const p = walk(u);
      if (p) c.append(p);
    }
    return c;
  }
  for (const s of o.body.childNodes) {
    const i = walk(s);
    if (i) t.append(i);
  }
  return t;
}

function slugifyMdHeading(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "section";
}

function sanitizeMarkdownHtml(rawHtml) {
  const frag = document.createDocumentFragment();
  const mermaidBlocks = [];
  const headings = [];
  const slugCounts = new Map();
  if (!rawHtml) return { fragment: frag, mermaidBlocks, headings };
  const parsed = new DOMParser().parseFromString(rawHtml, "text/html");
  const tr = T();

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || "");
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.tagName.toLowerCase();
    if (["script", "style", "iframe", "object", "embed", "form", "svg", "math", "link", "meta"].includes(tag)) {
      return null;
    }
    if (tag === "pre") {
      const codeEl = node.querySelector(":scope > code");
      const cls = String(codeEl?.getAttribute("class") || "");
      if (codeEl && /\blanguage-mermaid\b/i.test(cls)) {
        const idx = mermaidBlocks.length;
        const code = codeEl.textContent || "";
        mermaidBlocks.push({ idx, code });
        return el("div", {
          className: "dv-md-mermaid-card",
          "data-dv-mmd-idx": String(idx),
        }, [
          el("div", { className: "dv-empty-small", textContent: tr.mmdRendering }),
        ]);
      }
      if (codeEl) {
        const preEl = document.createElement("pre");
        for (const ch of node.childNodes) {
          const mapped = walk(ch);
          if (mapped) preEl.append(mapped);
        }
        const codeText = codeEl.textContent || "";
        const copyBtn = el("button", {
          type: "button",
          className: "dv-btn dv-btn-sm dv-md-code-copy",
          textContent: tr.mdCopyCode,
          onClick: (ev) => {
            ev.stopPropagation();
            copyTextWithStatus(codeText, tr.mdCodeCopied);
          },
        });
        return el("div", { className: "dv-md-code-wrap" }, [copyBtn, preEl]);
      }
    }
    if (!MD_ALLOWED_TAGS.has(tag)) {
      const out = document.createDocumentFragment();
      for (const ch of node.childNodes) {
        const mapped = walk(ch);
        if (mapped) out.append(mapped);
      }
      return out;
    }
    if (tag === "input") {
      const type = String(node.getAttribute("type") || "").toLowerCase();
      if (type !== "checkbox") return null;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.disabled = true;
      if (node.hasAttribute("checked")) cb.checked = true;
      return cb;
    }
    const out = document.createElement(tag);
    if (tag === "code") {
      const cls = String(node.getAttribute("class") || "");
      const mLang = cls.match(/\blanguage-([A-Za-z0-9_+-]+)\b/);
      if (mLang) out.className = `language-${mLang[1]}`;
    }
    if (tag === "li") {
      const firstEl = node.firstElementChild;
      if (firstEl && firstEl.tagName.toLowerCase() === "input" && String(firstEl.getAttribute("type") || "").toLowerCase() === "checkbox") {
        out.className = "dv-task-item";
      }
    }
    if (tag === "img") {
      const src = String(node.getAttribute("src") || "").trim();
      const alt = String(node.getAttribute("alt") || "").trim();
      if (SAFE_DATA_IMG_RE.test(src)) {
        out.setAttribute("src", src);
        if (alt) out.setAttribute("alt", alt);
        return out;
      }
      return el("span", { className: "dv-md-ext-img", textContent: tr.mdExtImgBlocked(alt) });
    }
    if (tag === "td" || tag === "th") {
      const cs = node.getAttribute("colspan");
      const rs = node.getAttribute("rowspan");
      if (cs && /^\d+$/.test(cs)) out.setAttribute("colspan", cs);
      if (rs && /^\d+$/.test(rs)) out.setAttribute("rowspan", rs);
      const align = String(node.getAttribute("align") || "").trim();
      if (SAFE_ALIGN_RE.test(align)) out.style.textAlign = align.toLowerCase();
      else {
        const stAlign = String(node.style?.textAlign || "").trim();
        if (SAFE_ALIGN_RE.test(stAlign)) out.style.textAlign = stAlign.toLowerCase();
      }
    }
    if (tag === "a") {
      const href = String(node.getAttribute("href") || "").trim();
      if (/^(https?:\/\/|mailto:)/i.test(href)) {
        out.setAttribute("href", href);
        out.setAttribute("target", "_blank");
        out.setAttribute("rel", "noopener noreferrer");
      } else if (href.startsWith("#")) {
        out.setAttribute("data-dv-md-anchor", href.slice(1));
        out.setAttribute("href", "#");
      }
    }
    for (const ch of node.childNodes) {
      const mapped = walk(ch);
      if (mapped) out.append(mapped);
    }
    if (/^h[1-6]$/.test(tag)) {
      const title = (out.textContent || "").trim();
      const baseSlug = slugifyMdHeading(title);
      const seen = slugCounts.get(baseSlug) || 0;
      slugCounts.set(baseSlug, seen + 1);
      const uniqueSlug = seen === 0 ? baseSlug : `${baseSlug}-${seen}`;
      out.id = `dv-md-h-${uniqueSlug}`;
      out.setAttribute("data-dv-md-slug", uniqueSlug);
      const level = Number(tag.slice(1)) || 1;
      if (level >= 1 && level <= 4 && title) {
        headings.push({ id: out.id, slug: uniqueSlug, level, title });
      }
    }
    return out;
  }

  for (const ch of parsed.body.childNodes) {
    const mapped = walk(ch);
    if (mapped) frag.append(mapped);
  }
  return { fragment: frag, mermaidBlocks, headings };
}

function escapeHtmlLite(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseMarkdownOffline(src) {
  const input = String(src || "");
  if (typeof window < "u" && window.marked && typeof window.marked.parse == "function") {
    return window.marked.parse(input, { gfm: true, breaks: false });
  }
  // Minimal pure-JS fallback when marked.min.js is absent.
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inCode = false;
  let codeLang = "";
  let codeBuf = [];
  for (const line of lines) {
    const fence = line.match(/^```([A-Za-z0-9_+-]*)/);
    if (fence) {
      if (!inCode) {
        inCode = true;
        codeLang = fence[1] || "";
        codeBuf = [];
      } else {
        const cls = codeLang ? ` class="language-${escapeHtmlLite(codeLang)}"` : "";
        out.push(`<pre><code${cls}>${escapeHtmlLite(codeBuf.join("\n"))}</code></pre>`);
        inCode = false;
        codeLang = "";
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) out.push(`<h${h[1].length}>${escapeHtmlLite(h[2])}</h${h[1].length}>`);
    else if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) out.push("<hr>");
    else if (line.trim()) out.push(`<p>${escapeHtmlLite(line)}</p>`);
  }
  if (inCode) {
    const cls = codeLang ? ` class="language-${escapeHtmlLite(codeLang)}"` : "";
    out.push(`<pre><code${cls}>${escapeHtmlLite(codeBuf.join("\n"))}</code></pre>`);
  }
  return out.join("\n");
}

function sanitizeSvgElement(rawSvgText) {
  const parsed = new DOMParser().parseFromString(String(rawSvgText || ""), "image/svg+xml");
  const svgEl = parsed.querySelector("svg");
  if (!svgEl || parsed.querySelector("parsererror")) return null;
  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || "");
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const local = String(node.localName || node.tagName || "").toLowerCase();
    if (SVG_FORBIDDEN_TAGS.has(local)) return null;
    let clone;
    if (local === "svg" || node.namespaceURI === "http://www.w3.org/2000/svg") {
      clone = document.createElementNS("http://www.w3.org/2000/svg", node.localName || node.tagName);
    } else if (node.namespaceURI === "http://www.w3.org/1999/xhtml") {
      clone = document.createElement(node.localName || node.tagName);
    } else {
      clone = document.createElementNS("http://www.w3.org/2000/svg", node.localName || node.tagName);
    }
    for (const attr of Array.from(node.attributes || [])) {
      const name = String(attr.name || "");
      const lowName = name.toLowerCase();
      const val = String(attr.value || "");
      if (lowName.startsWith("on")) continue;
      if ((lowName === "href" || lowName === "xlink:href") && /^(javascript:|https?:|\/\/)/i.test(val.trim())) {
        continue;
      }
      if (lowName === "style" && /url\s*\(\s*['"]?\s*(?:https?:|\/\/)/i.test(val)) {
        continue;
      }
      try {
        if (name.startsWith("xlink:")) clone.setAttributeNS("http://www.w3.org/1999/xlink", name, val);
        else clone.setAttribute(name, val);
      } catch {}
    }
    for (const ch of node.childNodes) {
      const cleaned = cleanNode(ch);
      if (cleaned) clone.append(cleaned);
    }
    return clone;
  }
  return cleanNode(svgEl);
}

let mermaidInitTheme = "";
let mermaidSandboxPromise = null;
let mermaidSandboxFrame = null;
let mermaidSandboxTheme = "";
const mermaidPending = new Map();
let mermaidMsgListenerReady = false;

function ensureMermaidMsgListener() {
  if (mermaidMsgListenerReady) return;
  mermaidMsgListenerReady = true;
  window.addEventListener("message", (ev) => {
    if (!mermaidSandboxFrame || ev.source !== mermaidSandboxFrame.contentWindow) return;
    const data = ev.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "dv-mmd-result" && data.id) {
      const cb = mermaidPending.get(data.id);
      if (cb) {
        mermaidPending.delete(data.id);
        cb(data);
      }
    }
  });
}

function getMermaidSandbox() {
  if (mermaidSandboxPromise) return mermaidSandboxPromise;
  ensureMermaidMsgListener();
  mermaidSandboxPromise = (async () => {
    const res = await callTool("app_get_mermaid_js", {}).catch(() => null);
    if (!res || res.ok === false || !res.js) {
      mermaidSandboxPromise = null;
      return { ok: false, missingLib: true };
    }
    const safeJs = String(res.js).replace(/<\/script/gi, "<\\/script");
    const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none';";
    const bridge = `
(function(){
  var curTheme = "";
  function post(msg){ try { parent.postMessage(msg, "*"); } catch(e){} }
  window.addEventListener("message", function(ev){
    var d = ev.data;
    if (!d || d.type !== "dv-mmd-render") return;
    try {
      if (!window.mermaid || typeof window.mermaid.render !== "function") {
        post({ type: "dv-mmd-result", id: d.id, ok: false, missingLib: true });
        return;
      }
      var th = d.theme === "dark" ? "dark" : "default";
      if (curTheme !== th && typeof window.mermaid.initialize === "function") {
        window.mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: th, flowchart: { htmlLabels: true } });
        curTheme = th;
      }
      var uid = "dv_sb_" + d.id;
      Promise.resolve(window.mermaid.render(uid, d.code)).then(function(out){
        post({ type: "dv-mmd-result", id: d.id, ok: true, svg: out && out.svg ? out.svg : "" });
      }).catch(function(err){
        post({ type: "dv-mmd-result", id: d.id, ok: false, error: String(err && err.message || err || "Syntax error") });
      }).finally(function(){
        try { var a = document.getElementById(uid); if (a) a.remove(); } catch(e){}
        try { var b = document.getElementById("d" + uid); if (b) b.remove(); } catch(e){}
      });
    } catch (err) {
      post({ type: "dv-mmd-result", id: d.id, ok: false, error: String(err && err.message || err || "Error") });
    }
  });
  post({ type: "dv-mmd-ready" });
})();
`;
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;top:-9999px;";
    const readyPromise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        window.removeEventListener("message", onReady);
        resolve({ ok: true, frame });
      }, 4000);
      function onReady(ev) {
        if (ev.source === frame.contentWindow && ev.data?.type === "dv-mmd-ready") {
          clearTimeout(timer);
          window.removeEventListener("message", onReady);
          resolve({ ok: true, frame });
        }
      }
      window.addEventListener("message", onReady);
    });
    frame.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"></head><body><script>${safeJs}<\/script><script>${bridge}<\/script></body></html>`;
    mermaidSandboxFrame = frame;
    document.body.appendChild(frame);
    return await readyPromise;
  })();
  return mermaidSandboxPromise;
}

async function renderMermaidSvg(code, themeMode = "light") {
  const src = String(code || "").trim();
  if (!src) return { ok: false, error: T().mmdEmpty };
  // Fast inline path if mermaid is already loaded globally
  if (typeof window < "u" && window.mermaid && typeof window.mermaid.render == "function") {
    const targetTheme = themeMode === "dark" ? "dark" : "default";
    if (mermaidInitTheme !== targetTheme && typeof window.mermaid.initialize == "function") {
      window.mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: targetTheme,
        flowchart: { htmlLabels: true },
      });
      mermaidInitTheme = targetTheme;
    }
    const uid = `dv_mmd_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    try {
      const out = await window.mermaid.render(uid, src);
      const svgNode = sanitizeSvgElement(out?.svg || "");
      if (!svgNode) return { ok: false, error: "Invalid SVG output" };
      return { ok: true, svgNode };
    } catch (err) {
      return { ok: false, error: String(err?.message || err || "Syntax error") };
    } finally {
      try { document.getElementById(uid)?.remove(); } catch {}
      try { document.getElementById(`d${uid}`)?.remove(); } catch {}
    }
  }
  // Lazy offline sandboxed iframe path (keeps app.html ~86% smaller for instant startup)
  const sb = await getMermaidSandbox();
  if (!sb || !sb.ok || !sb.frame?.contentWindow) {
    return { ok: false, missingLib: true };
  }
  const id = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const res = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      mermaidPending.delete(id);
      resolve({ ok: false, error: "Mermaid render timed out" });
    }, 15000);
    mermaidPending.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    sb.frame.contentWindow.postMessage({ type: "dv-mmd-render", id, code: src, theme: themeMode }, "*");
  });
  if (!res || !res.ok) {
    return { ok: false, missingLib: !!res?.missingLib, error: res?.error || "Syntax error" };
  }
  const svgNode = sanitizeSvgElement(res.svg || "");
  if (!svgNode) return { ok: false, error: "Invalid SVG output" };
  return { ok: true, svgNode };
}

function buildSandboxedHtmlSrcdoc(rawHtml, bgMode) {
  const src = String(rawHtml || "");
  const isDark = bgMode === "dark";
  const baseStyle = `<style>:where(:root){color-scheme:${isDark ? "dark" : "light"};background:${isDark ? "#0f172a" : "#ffffff"};color:${isDark ? "#e2e8f0" : "#1f2328"};}</style>`;
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${HTML_OFFLINE_CSP}">`;
  const zoomBridge = `<script>(function(){var lastAnchor=null;function send(m){try{parent.postMessage(m,"*");}catch(e){}}window.addEventListener("wheel",function(ev){if(ev.ctrlKey||ev.metaKey){ev.preventDefault();var w=window.innerWidth||1,h=window.innerHeight||1;var fx=Math.max(0,Math.min(1,ev.clientX/w));var fy=Math.max(0,Math.min(1,ev.clientY/h));lastAnchor={ts:Date.now(),fx:fx,fy:fy,docX:window.scrollX+ev.clientX,docY:window.scrollY+ev.clientY};send({type:"dv-html-zoom",action:"step",dir:ev.deltaY<0?1:-1,fx:fx,fy:fy});}},{passive:false});window.addEventListener("keydown",function(ev){if(!(ev.ctrlKey||ev.metaKey))return;if(ev.key==="="||ev.key==="+"){ev.preventDefault();send({type:"dv-html-zoom",action:"step",dir:1});}else if(ev.key==="-"||ev.key==="_"){ev.preventDefault();send({type:"dv-html-zoom",action:"step",dir:-1});}else if(ev.key==="0"){ev.preventDefault();send({type:"dv-html-zoom",action:"reset",dir:0});}});window.addEventListener("message",function(ev){var d=ev.data;if(!d||d.type!=="dv-html-did-zoom")return;var w=window.innerWidth||1,h=window.innerHeight||1;if(d.isCursor&&lastAnchor&&(Date.now()-lastAnchor.ts<400)){window.scrollTo(Math.max(0,lastAnchor.docX-lastAnchor.fx*w),Math.max(0,lastAnchor.docY-lastAnchor.fy*h));lastAnchor.ts=Date.now();return;}var efX=typeof d.fx==="number"?d.fx:0.5;var efY=typeof d.fy==="number"?d.fy:0.5;var ratio=(d.z1&&d.z2)?(d.z2/d.z1):1;var docX=window.scrollX+(w*ratio)*efX;var docY=window.scrollY+(h*ratio)*efY;window.scrollTo(Math.max(0,docX-w*efX),Math.max(0,docY-h*efY));});})();<\/script>`;
  const cleaned = src.replace(/<base\b[^>]*>/gi, "");
  if (/<head\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head\b([^>]*)>/i, `<head$1>${metaTag}${baseStyle}${zoomBridge}`);
  }
  if (/<html\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<html\b([^>]*)>/i, `<html$1><head>${metaTag}${baseStyle}${zoomBridge}</head>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${metaTag}${baseStyle}${zoomBridge}</head><body>${cleaned}</body></html>`;
}

function pdfZoomNum() {
  if (m.pdfZoom === "fit") return 1.35;
  const e = Number(m.pdfZoom);
  return Number.isFinite(e) && e > 0 ? e : 1.35;
}

function unwrapResult(e) {
  if (!e || typeof e != "object") return null;
  if (e.structuredContent && typeof e.structuredContent == "object") return e.structuredContent;
  if (typeof e.ok == "boolean") return e;
  return null;
}

async function callTool(name, args = {}) {
  const payload = LANG_AWARE_TOOLS.has(name) && !args.lang
    ? { ...args, lang: activeLang() }
    : args;
  if (ue) {
    const o = await ue.fetch("/api/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool: name, args: payload }),
    });
    return o.ok ? await o.json() : { ok: false, error: `HTTP ${o.status}` };
  }
  const n = await Ke.callServerTool({ name, arguments: payload });
  return unwrapResult(n) || { ok: false, error: T().statusNoValidResponse };
}

function syncTabTitle() {
  if (!ue || !ue.ui || typeof ue.ui.setTabTitle != "function") return;
  try { ue.ui.setTabTitle(m.doc ? m.doc.name : T().appTitle); } catch {}
}

function filteredDocs() {
  const e = m.search.trim().toLowerCase();
  return m.docs.filter((t) => {
    const n = String(t.ext || "").toLowerCase();
    if (m.cat === "image" && !IMAGE_EXTS.has(n)) return false;
    if (m.cat === "pdf" && n !== "pdf") return false;
    if (m.cat === "office" && !OFFICE_EXTS.has(n)) return false;
    if (m.cat === "markup" && !MARKUP_EXTS.has(n)) return false;
    if (m.cat === "data" && !DATA_EXTS.has(n)) return false;
    if (e && !`${t.name || ""} ${t.relPath || ""} ${t.role || ""} ${roleLabel(t)}`.toLowerCase().includes(e)) {
      return false;
    }
    return true;
  });
}

function filteredImages() {
  return filteredDocs().filter((e) => IMAGE_EXTS.has(String(e.ext || "").toLowerCase()));
}

function conversationOptions() {
  const e = Array.isArray(m.conversations) ? [...m.conversations] : [];
  if (m.lockedConvId && !e.some((t) => t.id === m.lockedConvId)) {
    e.unshift({ id: m.lockedConvId, title: T().currentChat, mtime: "" });
  }
  if (m.conversationId && !e.some((t) => t.id === m.conversationId)) {
    e.unshift({ id: m.conversationId, title: m.conversationId.slice(0, 8), mtime: "" });
  }
  return e;
}

async function setLanguagePref(nextVal) {
  const norm = normalizeLangPref(nextVal);
  if (!norm || !VALID_LANG_PREFS.has(norm)) return;
  m.langPref = norm;
  applyDocLocale();
  const label = norm === "auto" ? T().langAuto : norm === "zh-CN" ? T().langZh : T().langEn;
  setStatus(T().langSwitched(label));
  syncTabTitle();
  renderAll();
  const res = await callTool("app_save_prefs", { language: norm }).catch((err) => ({ ok: false, error: err?.message || String(err) }));
  if (!res || res.ok === false) {
    setStatus(T().langSaveFailed(res?.error || ""), true);
    renderBanner();
  }
}

async function loadScope(e, t = "") {
  m.loading = true;
  setStatus(T().statusLoadingList);
  renderAll();
  const n = t || m.conversationId || m.lockedConvId || "";
  const o = await callTool("open_document", { workspace: m.workspace || "", conversation_id: n, scope: e });
  m.loading = false;
  if (!o || o.ok === false) {
    setStatus(o?.error || T().statusLoadFailed, true);
    renderAll();
    return;
  }
  applyOpenResult(o);
  if (o.needsFullLoad && o.document?.path) {
    await loadDocPath(o.document.path, { page: o.requestedPage || o.document.page || 1, zoom: pdfZoomNum() });
  }
}

async function refreshList(opts = {}) {
  const e = await callTool("app_list_docs", {
    workspace: m.workspace || "",
    conversation_id: m.conversationId || m.lockedConvId || "",
    scope: m.scope,
  });
  if (!e || e.ok === false) {
    if (!opts.silent) setStatus(e?.error || T().statusRefreshFailed, true);
    return;
  }
  const langChanged = !!(e.language && syncLangPref(e.language));
  if (e.scope) m.scope = e.scope;
  if (e.conversationId) m.conversationId = e.conversationId;
  if (Array.isArray(e.conversations)) m.conversations = e.conversations;
  if (e.workspace) m.workspace = e.workspace;
  if (Array.isArray(e.docs)) m.docs = e.docs;
  if (Array.isArray(e.recentFiles)) m.recentFiles = e.recentFiles;
  if (typeof e.sidebarWidth == "number" && e.sidebarWidth >= 150) m.sidebarWidth = e.sidebarWidth;
  if (!opts.silent) setStatus(T().statusRefreshed(m.scope, m.docs.length));
  if (langChanged) {
    syncTabTitle();
    renderAll();
  } else if (opts.silent) {
    renderSidebar();
  } else {
    renderSidebar();
    renderToolbar();
    renderBanner();
  }
}

async function loadDocPath(e, t = {}) {
  if (!e) return;
  const isSameTexPdf = !!(t.keepTexReturn && m.doc?.compiledPdfPath && String(e).toLowerCase() === String(m.doc.compiledPdfPath).toLowerCase());
  const prevTexReturn = isSameTexPdf ? m.texReturnDoc : null;
  const prevTexMeta = isSameTexPdf ? {
    name: m.doc.name,
    path: m.doc.path,
    ext: m.doc.ext,
    compiledFrom: m.doc.compiledFrom,
    compiledVia: m.doc.compiledVia,
    compiledPdfPath: m.doc.compiledPdfPath,
  } : null;
  const sameFile = (m.doc?.path || "").toLowerCase() === String(e).toLowerCase();
  const sheetChanged = t.sheet !== void 0 && m.doc?.kind === "spreadsheet" && t.sheet !== m.doc.activeSheet;
  if (!sameFile || (sheetChanged && !t.preserveFilters)) {
    resetSheetFilters();
  }
  const reqSeq = ++m.sheetReqSeq;
  const q = t.query !== void 0 ? t.query : (sameFile && !sheetChanged ? m.sheetQuery : (m.doc?.kind === "jsonl" && sameFile ? m.jsonlQuery : ""));
  const cf = t.column_filters !== void 0 ? t.column_filters : (sameFile && !sheetChanged ? activeColFiltersObj() : {});
  const prefMode = t.prefer_mode !== void 0 ? t.prefer_mode : (sameFile && m.doc?.kind === "pdf" && m.doc?.supportsFastMode ? "layout" : "");
  if (prefMode === "fast") {
    m.officeLayoutSeq += 1;
    m.officeLayoutLoading = false;
  }
  m.loading = true;
  setStatus(T().statusReadingDoc);
  renderToolbar();
  const focusInfo = captureFocusState();
  const n = await callTool("app_load_doc", {
    path: e,
    page: t.page || 1,
    zoom: t.zoom || pdfZoomNum(),
    sheet: t.sheet || "",
    row_offset: t.row_offset || 0,
    query: q,
    column_filters: cf,
    prefer_mode: prefMode,
  });
  if (reqSeq !== m.sheetReqSeq) return;
  m.loading = false;
  if (!n || n.ok === false || !n.document) {
    setStatus(n?.error || T().statusReadFailed, true);
    renderAll();
    restoreFocusState(focusInfo);
    return;
  }
  const prevPptIdx = t.restorePptIdx;
  m.doc = n.document;
  if (isSameTexPdf && prevTexMeta) {
    Object.assign(m.doc, prevTexMeta);
    m.texReturnDoc = prevTexReturn;
  } else if (!sameFile) {
    resetDocViewModes();
  } else {
    m.pdfBatchPages = [];
    m.mmdRenderSeq += 1;
  }
  if (typeof prevPptIdx == "number" && m.doc.kind === "pptx") {
    m.pptxSlideIdx = Math.max(0, Math.min((m.doc.slideCount || 1) - 1, prevPptIdx));
  }
  m.imgNaturalSize = { w: Number(m.doc.width) || 0, h: Number(m.doc.height) || 0 };
  if (m.doc.kind === "pdf") {
    if (!sameFile) m.pdfMode = "batch";
    syncPdfPageMapFromDoc(m.doc);
  }
  setStatus(T().statusOpened(m.doc.name));
  syncTabTitle();
  renderAll();
  restoreFocusState(focusInfo);
  if (m.doc.kind === "pdf" && m.pdfMode === "batch") scheduleVisiblePdfFetch(40);
  if (m.doc.layoutPending) requestOfficeLayoutUpgrade();
}

async function loadPdfBatch(e, t) {
  const realPdf = m.doc?.compiledPdfPath || m.doc?.convertedPath || "";
  const o = realPdf ? "" : (m.doc?.blobKey || "");
  const r = realPdf || e || m.doc?.path || "";
  if ((!r && !o) || m.pdfBatchLoading) return;
  m.pdfBatchLoading = true;
  setStatus(T().statusBatchRendering(t));
  renderSubbar();
  const s = Math.min(1.8, Math.max(1.25, pdfZoomNum()));
  let n = await callTool("app_get_pdf_batch", { path: r, blob_key: o, start_page: t, count: 5, zoom: s, max_pages: m.doc?.partialPreview && m.doc?.pageCount ? m.doc.pageCount : 0 });
  if (n?.cacheMiss && o && m.blobMap.has(o)) {
    const c = m.blobMap.get(o);
    const u = await uploadAndLoadBlob(o, c.name, c.b64, { page: t, zoom: s });
    if (u?.ok !== false) {
      n = await callTool("app_get_pdf_batch", { path: r, blob_key: o, start_page: t, count: 5, zoom: s, max_pages: m.doc?.partialPreview && m.doc?.pageCount ? m.doc.pageCount : 0 });
    }
  }
  m.pdfBatchLoading = false;
  if (!n || n.ok === false || !Array.isArray(n.pages)) {
    setStatus(n?.error || T().statusBatchFailed, true);
    renderSubbar();
    return;
  }
  syncPdfPageMapFromDoc(m.doc);
  for (const c of n.pages) {
    m.pdfPageMap.set(c.page, { ...c, renderedZoom: s });
    if (c.width > 0 && c.height > 0 && !m.pdfAspect) m.pdfAspect = c.width / c.height;
    const slot = viewportEl.querySelector(`[data-dv-pdf-page="${c.page}"] .dv-pdf-page-slot`);
    if (slot) fillPdfSlotNode(slot, m.doc, c.page, c);
  }
  setStatus(T().statusBatchLoaded(m.pdfPageMap.size, n.pageCount));
  renderSubbar();
  if (m.pendingPdfScrollPage > 0) {
    const target = m.pendingPdfScrollPage;
    m.pendingPdfScrollPage = 0;
    const card = viewportEl.querySelector(`[data-dv-pdf-page="${target}"]`);
    if (card) {
      m.programmaticScrollUntil = Date.now() + 600;
      card.scrollIntoView({ block: "start" });
    }
  }
}

async function openInSystem(mode) {
  if (!m.doc?.path) return;
  const t = await callTool("app_open_in_system", { path: m.doc.path, mode });
  if (!t || t.ok === false) {
    setStatus(t?.error || T().statusSysFailed, true);
    return;
  }
  setStatus(mode === "reveal" ? T().statusRevealed : T().statusOpenedInOs);
}

async function attachContext() {
  if (!Ke || !m.canAttachContext || !m.doc) return;
  const e = m.doc;
  const tr = T();
  let t = tr.ctxPreviewPrefix(e.path);
  if (e.kind === "pdf") t += tr.ctxPdfSuffix(e.page, e.pageCount);
  else if (e.kind === "spreadsheet") {
    t += tr.ctxSheetSuffix(e.activeSheet);
    if (e.activeQuery) t += tr.ctxSheetFilterSuffix(e.activeQuery);
  } else if (e.kind === "pptx") t += tr.ctxPptSuffix(m.pptxSlideIdx + 1, e.slideCount);
  else if ((e.kind === "markdown" || e.kind === "html" || e.kind === "mermaid") && e.lineCount) {
    t += tr.ctxLineSuffix(e.lineCount);
  }
  try {
    await Ke.updateModelContext({
      content: [{ type: "text", text: t, _meta: { "com.google.antigravity/ui": { label: e.name } } }],
    });
    setStatus(tr.statusAttachOk);
  } catch (n) {
    setStatus(tr.statusAttachFail(n.message), true);
  }
}

function applyOpenResult(e) {
  if (e.language) syncLangPref(e.language);
  if (typeof e.selectionTs == "number" && e.selectionTs > m.lastSelectionTs) m.lastSelectionTs = e.selectionTs;
  if (typeof e.sidebarWidth == "number" && e.sidebarWidth >= 150) m.sidebarWidth = e.sidebarWidth;
  if (e.scope) m.scope = e.scope;
  if (e.conversationId !== void 0) m.conversationId = e.conversationId || m.lockedConvId || "";
  if (Array.isArray(e.conversations)) m.conversations = e.conversations;
  if (e.workspace) m.workspace = e.workspace;
  if (Array.isArray(e.docs)) m.docs = e.docs;
  if (Array.isArray(e.recentFiles)) m.recentFiles = e.recentFiles;
  m.doc = e.document || null;
  if (m.doc?.kind === "spreadsheet") {
    m.sheetQuery = String(m.doc.activeQuery || "");
    m.sheetColFilters = m.doc.activeColumnFilters && typeof m.doc.activeColumnFilters == "object"
      ? { ...m.doc.activeColumnFilters }
      : {};
    m.sheetFilterOpen = Object.keys(m.sheetColFilters).length > 0;
  } else {
    resetSheetFilters();
  }
  m.jsonlQuery = m.doc?.kind === "jsonl" ? String(m.doc.activeQuery || "") : "";
  resetDocViewModes();
  if (m.doc?.kind === "pdf") {
    m.pdfMode = "batch";
    syncPdfPageMapFromDoc(m.doc);
  }
  m.imgNaturalSize = { w: Number(m.doc?.width) || 0, h: Number(m.doc?.height) || 0 };
  if (m.doc) setStatus(T().statusOpened(m.doc.name));
  else setStatus(m.scope === "conversation" ? T().statusOpenedEmptyChat : T().statusOpenedWorkspace(m.docs.length));
  syncTabTitle();
  renderAll();
  if (m.doc?.kind === "pdf" && m.pdfMode === "batch") scheduleVisiblePdfFetch(40);
  if (m.doc?.layoutPending) requestOfficeLayoutUpgrade();
}

const appRoot = document.getElementById("app");
const sidebarEl = el("aside", { className: "dv-sidebar" });
const dvResizer = el("div", { className: "dv-resizer", title: T().splitterTitle });
const mainEl = el("main", { className: "dv-main" });
const toolbarEl = el("header", { className: "dv-toolbar" });
const progressBarEl = el("div", { className: "dv-progress-bar" });
const subbarEl = el("div", { className: "dv-subbar hidden" });
const bannerEl = el("div", { className: "dv-banner dv-banner-info" });
const chromeToggleBtnEl = el("button", {
  type: "button",
  className: "dv-chrome-toggle",
  textContent: "▴",
  onClick: () => {
    m.chromeCollapsed = !m.chromeCollapsed;
    renderChromeToggle();
  },
});
const chromeToggleAnchorEl = el("div", { className: "dv-chrome-toggle-anchor" }, [chromeToggleBtnEl]);
const pdfSearchHitBarEl = el("div", { className: "dv-pdf-search-hit-bar hidden" });
const viewportEl = el("div", { className: "dv-viewport" });

function clampSw(e) {
  const t = appRoot.getBoundingClientRect().width || window.innerWidth || 900;
  const n = Math.max(180, Math.min(760, Math.floor(t - 180)));
  return Math.max(150, Math.min(n, Math.round(Number(e) || 268)));
}

function applySw() {
  const e = clampSw(m.sidebarWidth);
  sidebarEl.style.width = m.sidebarOpen ? `${e}px` : "";
  dvResizer.className = `dv-resizer${m.sidebarOpen ? "" : " collapsed"}`;
}

(function initResizer() {
  let dragging = false;
  let startX = 0;
  let startW = 268;
  const onMove = (r) => {
    if (!dragging) return;
    const s = clampSw(startW + (r.clientX - startX));
    m.sidebarWidth = s;
    sidebarEl.style.width = `${s}px`;
  };
  const onUp = (s) => {
    if (!dragging) return;
    dragging = false;
    dvResizer.classList.remove("dragging");
    document.body.classList.remove("dv-resizing");
    try { dvResizer.releasePointerCapture(s.pointerId); } catch {}
    callTool("app_save_prefs", { sidebar_width: m.sidebarWidth }).catch(() => {});
  };
  dvResizer.addEventListener("pointerdown", (s) => {
    if (s.button !== 0 || !m.sidebarOpen) return;
    dragging = true;
    startX = s.clientX;
    startW = clampSw(sidebarEl.getBoundingClientRect().width || m.sidebarWidth);
    dvResizer.classList.add("dragging");
    document.body.classList.add("dv-resizing");
    dvResizer.setPointerCapture(s.pointerId);
    s.preventDefault();
  });
  dvResizer.addEventListener("pointermove", onMove);
  dvResizer.addEventListener("pointerup", onUp);
  dvResizer.addEventListener("pointercancel", onUp);
  dvResizer.addEventListener("dblclick", () => {
    m.sidebarWidth = 268;
    applySw();
    setStatus(T().splitterReset);
    callTool("app_save_prefs", { sidebar_width: 268 }).catch(() => {});
  });
  window.addEventListener("resize", () => {
    applySw();
    if (m.doc?.kind === "pdf" && m.pdfZoom === "fit" && m.pdfMode !== "text") {
      applyPdfZoomLive();
    }
  });
})();

mainEl.append(toolbarEl, progressBarEl, subbarEl, bannerEl, chromeToggleAnchorEl, pdfSearchHitBarEl, viewportEl);
appRoot.append(sidebarEl, dvResizer, mainEl);

function renderChromeToggle() {
  const tr = T();
  const collapsed = !!m.chromeCollapsed;
  mainEl.classList.toggle("dv-chrome-collapsed", collapsed);
  chromeToggleBtnEl.textContent = collapsed ? "▾" : "▴";
  const label = collapsed ? tr.expandTopBar : tr.collapseTopBar;
  chromeToggleBtnEl.title = label;
  chromeToggleBtnEl.setAttribute("aria-label", label);
  chromeToggleBtnEl.setAttribute("aria-expanded", String(!collapsed));
}

function renderProgressBar() {
  const active = !!(m.loading || m.officeLayoutLoading || m.texCompiling);
  progressBarEl.className = `dv-progress-bar${active ? " active" : ""}`;
}

function renderBanner() {
  renderProgressBar();
  if (!m.statusText) {
    bannerEl.className = "dv-banner";
    bannerEl.textContent = "";
    return;
  }
  bannerEl.className = `dv-banner show ${m.statusIsError ? "dv-banner-error" : "dv-banner-info"}`;
  bannerEl.textContent = m.statusText;
}

function renderSidebar() {
  const tr = T();
  sidebarEl.className = `dv-sidebar${m.sidebarOpen ? "" : " collapsed"}`;
  applySw();
  const head = el("div", { className: "dv-sidebar-head" }, [
    el("span", { textContent: m.scope === "conversation" ? tr.sidebarChatTitle : tr.sidebarWorkspaceTitle }),
    el("button", {
      className: "dv-btn dv-btn-sm",
      textContent: tr.hideSidebar,
      onClick: () => { m.sidebarOpen = false; renderSidebar(); renderToolbar(); },
    }),
  ]);
  const blockItems = [
    el("div", { className: "dv-scope-bar" }, [
      el("div", { className: "dv-scope-seg" }, [
        el("button", {
          className: `dv-scope-btn${m.scope === "conversation" ? " active" : ""}`,
          textContent: tr.scopeChat,
          onClick: () => { if (m.scope !== "conversation") loadScope("conversation", m.conversationId || m.lockedConvId); },
        }),
        el("button", {
          className: `dv-scope-btn${m.scope === "workspace" ? " active" : ""}`,
          textContent: tr.scopeWorkspace,
          onClick: () => { if (m.scope !== "workspace") loadScope("workspace", m.conversationId || m.lockedConvId); },
        }),
      ]),
      el("button", {
        className: "dv-btn dv-btn-sm",
        title: tr.refreshTooltip,
        textContent: "🔄",
        onClick: () => refreshList(),
      }),
    ]),
  ];

  if (m.scope === "conversation") {
    const convs = conversationOptions();
    const sel = el("select", {
      className: "dv-select dv-conv-select",
      value: m.conversationId,
      onChange: (ev) => loadScope("conversation", ev.target.value),
    }, convs.length ? convs.map((p) => {
      const label = `${m.lockedConvId && p.id === m.lockedConvId ? tr.currentTag : ""}${p.title || p.id.slice(0, 8)}${p.mtime ? ` (${p.mtime.slice(5)})` : ""}`;
      return el("option", { value: p.id, textContent: label });
    }) : [el("option", { value: "", textContent: tr.noConversations })]);
    sel.value = m.conversationId || convs[0]?.id || "";
    blockItems.push(sel);
    blockItems.push(el("div", { className: "dv-hint-line" }, [
      el("span", { textContent: tr.chatFileCount(m.docs.length) }),
      m.lockedConvId && m.conversationId && m.conversationId !== m.lockedConvId
        ? el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: tr.backToCurrent,
          onClick: () => loadScope("conversation", m.lockedConvId),
        })
        : null,
    ]));
  } else {
    const wsInput = el("input", {
      className: "dv-input",
      type: "text",
      value: m.workspace,
      placeholder: tr.workspacePlaceholder,
      onKeydown: (ev) => { if (ev.key === "Enter") { m.workspace = wsInput.value.trim(); refreshList(); } },
    });
    const loadBtn = el("button", {
      className: "dv-btn dv-btn-sm",
      textContent: tr.loadBtn,
      onClick: () => { m.workspace = wsInput.value.trim(); refreshList(); },
    });
    blockItems.push(el("div", { className: "dv-row" }, [wsInput, loadBtn]));
  }

  const searchInput = el("input", {
    className: "dv-input",
    type: "text",
    value: m.search,
    placeholder: tr.filterPlaceholder,
    onInput: (ev) => { m.search = ev.target.value; renderFileList(); },
  });
  const catPills = el("div", { className: "dv-cat-pills" }, [
    ["all", tr.catAll],
    ["image", tr.catImage],
    ["pdf", tr.catPdf],
    ["office", tr.catOffice],
    ["markup", tr.catMarkup],
    ["data", tr.catData],
  ].map(([k, lbl]) => el("button", {
    className: `dv-cat-pill${m.cat === k ? " active" : ""}`,
    textContent: lbl,
    onClick: () => { m.cat = k; renderSidebar(); },
  })));
  const block = el("div", { className: "dv-sidebar-block" }, [...blockItems, searchInput, catPills]);
  const list = el("div", { className: "dv-file-list", id: "dv-file-list" });
  sidebarEl.replaceChildren(head, block, list);
  renderFileList();
}

function renderFileList() {
  const tr = T();
  const container = document.getElementById("dv-file-list");
  if (!container) return;
  const items = filteredDocs();
  if (!items.length) {
    container.replaceChildren(el("div", {
      className: "dv-empty-small",
      textContent: m.scope === "conversation" ? tr.emptyListChat : tr.emptyListWorkspace,
    }));
    return;
  }
  const activePath = (m.doc?.path || "").toLowerCase();
  container.replaceChildren(...items.map((o) => {
    const isAct = (o.path || "").toLowerCase() === activePath;
    const topNodes = [el("span", { className: extBadgeClass(o.ext), textContent: (o.ext || "").toUpperCase() })];
    const rLabel = roleLabel(o);
    if (m.scope === "conversation" && rLabel) {
      topNodes.push(el("span", { className: roleBadgeClass(o), textContent: rLabel }));
    }
    topNodes.push(el("span", { className: "dv-file-name", textContent: o.name, title: o.path }));
    return el("button", {
      className: `dv-file-item${isAct ? " active" : ""}`,
      onClick: () => loadDocPath(o.path, { page: 1, zoom: pdfZoomNum() }),
    }, [
      el("div", { className: "dv-file-top" }, topNodes),
      el("div", { className: "dv-file-meta", textContent: `${o.sizeText} · ${o.relPath}`, title: o.path }),
    ]);
  }));
}

function renderToolbar() {
  const tr = T();
  const left = el("div", { className: "dv-toolbar-left" });
  if (!m.sidebarOpen) {
    left.append(el("button", {
      className: "dv-btn dv-btn-sm",
      textContent: tr.showSidebar,
      onClick: () => {
        m.sidebarOpen = true;
        renderSidebar();
        renderToolbar();
        if (m.isFileViewer && m.docs.length === 0 && m.conversations.length === 0) {
          refreshList().catch(() => {});
        }
      },
    }));
  }
  if (m.doc) {
    left.append(
      el("span", { className: extBadgeClass(m.doc.ext), textContent: (m.doc.ext || "").toUpperCase() }),
      el("span", { className: "dv-doc-title", textContent: m.doc.name, title: m.doc.path }),
      el("span", { className: "dv-doc-size", textContent: m.doc.sizeText }),
    );
    if (m.doc.kind === "image" && m.imgNaturalSize.w > 0 && m.imgNaturalSize.h > 0) {
      left.append(el("span", { className: "dv-doc-size dv-res-pill", textContent: `${m.imgNaturalSize.w} × ${m.imgNaturalSize.h}` }));
    }
  } else {
    left.append(el("span", { className: "dv-doc-title", textContent: tr.appSubtitle }));
  }

  const right = el("div", { className: "dv-toolbar-right" });
  if (m.loading) {
    right.append(el("span", { className: "dv-spinner-text", textContent: tr.loading }));
  }
  if (m.doc?.path) {
    if (m.canAttachContext) {
      right.append(el("button", {
        className: "dv-btn dv-btn-sm dv-btn-accent",
        textContent: tr.attachToChat,
        onClick: attachContext,
      }));
    }
    right.append(
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.revealBtn,
        onClick: () => openInSystem("reveal"),
      }),
      el("button", {
        className: "dv-btn dv-btn-sm dv-btn-primary",
        textContent: tr.openSystemBtn,
        onClick: () => openInSystem("open"),
      }),
    );
  }

  const langSelect = el("select", {
    className: "dv-select dv-lang-select",
    title: tr.langTooltip,
    "aria-label": tr.langTooltip,
    onChange: (ev) => setLanguagePref(ev.target.value),
  }, [
    el("option", { value: "auto", textContent: tr.langAuto }),
    el("option", { value: "zh-CN", textContent: tr.langZh }),
    el("option", { value: "en", textContent: tr.langEn }),
  ]);
  langSelect.value = m.langPref;
  right.append(langSelect);

  toolbarEl.replaceChildren(left, right);
}

function makePageJumpPager(opts) {
  const {
    idPrefix,
    current,
    total,
    prevLabel,
    nextLabel,
    disabled = false,
    onJump,
    extraText = "",
  } = opts;
  const tot = Math.max(1, Number(total) || 1);
  const cur = Math.max(1, Math.min(tot, Number(current) || 1));
  let lastCommitted = cur;

  const prevBtn = el("button", {
    id: `${idPrefix}-prev`,
    className: "dv-btn dv-btn-sm",
    textContent: prevLabel,
    disabled: disabled || cur <= 1,
    onClick: () => {
      const next = Math.max(1, (Number(inp.value) || cur) - 1);
      lastCommitted = next;
      onJump(next);
    },
  });
  const inp = el("input", {
    id: `${idPrefix}-input`,
    className: "dv-input dv-page-input",
    type: "number",
    min: 1,
    max: tot,
    value: cur,
    disabled: disabled || tot <= 1,
    title: T().pageJumpHint,
  });
  const commit = (allowSame = false) => {
    const raw = Number(inp.value);
    if (!Number.isFinite(raw)) {
      inp.value = String(lastCommitted);
      return;
    }
    const target = Math.max(1, Math.min(tot, Math.round(raw)));
    inp.value = String(target);
    if (target !== lastCommitted || allowSame) {
      lastCommitted = target;
      onJump(target);
    }
  };
  inp.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      commit(true);
    }
  });
  inp.addEventListener("change", () => commit(false));

  const nextBtn = el("button", {
    id: `${idPrefix}-next`,
    className: "dv-btn dv-btn-sm",
    textContent: nextLabel,
    disabled: disabled || cur >= tot,
    onClick: () => {
      const next = Math.min(tot, (Number(inp.value) || cur) + 1);
      lastCommitted = next;
      onJump(next);
    },
  });

  const parts = [
    prevBtn,
    inp,
    el("span", { className: "dv-sep-text", textContent: `/ ${tot}` }),
    nextBtn,
  ];
  if (extraText) parts.push(el("span", { className: "dv-sep-text", textContent: extraText }));
  return el("div", { className: "dv-pager-group" }, parts);
}

function syncPagerDom(idPrefix, current, total) {
  const tot = Math.max(1, Number(total) || 1);
  const cur = Math.max(1, Math.min(tot, Number(current) || 1));
  const inp = document.getElementById(`${idPrefix}-input`);
  if (inp && document.activeElement !== inp) inp.value = String(cur);
  const prevBtn = document.getElementById(`${idPrefix}-prev`);
  if (prevBtn) prevBtn.disabled = cur <= 1;
  const nextBtn = document.getElementById(`${idPrefix}-next`);
  if (nextBtn) nextBtn.disabled = cur >= tot;
}

function goToPptSlide(targetSlide) {
  if (!m.doc || m.doc.kind !== "pptx") return;
  const count = m.doc.slideCount || m.doc.slides?.length || 1;
  const clamped = Math.max(1, Math.min(count, Math.round(Number(targetSlide) || 1)));
  m.pptxSlideIdx = clamped - 1;
  if (m.pptxMode === "single") {
    renderSubbar();
    renderViewport();
    viewportEl.scrollTop = 0;
  } else {
    syncPagerDom("dv-ppt-pager", clamped, count);
    const card = viewportEl.querySelector(`[data-dv-slide="${clamped}"]`);
    if (card) {
      m.programmaticScrollUntil = Date.now() + 600;
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

async function goToPdfPage(targetPage) {
  if (!m.doc || m.doc.kind !== "pdf") return;
  const total = m.doc.pageCount || 1;
  const clamped = Math.max(1, Math.min(total, Math.round(Number(targetPage) || 1)));
  if (m.pdfMode === "batch") {
    m.doc.page = clamped;
    syncPagerDom("dv-pdf-pager", clamped, total);
    const card = viewportEl.querySelector(`[data-dv-pdf-page="${clamped}"]`);
    if (card) {
      m.programmaticScrollUntil = Date.now() + 600;
      card.scrollIntoView({ behavior: "auto", block: "start" });
    }
    if (!m.pdfPageMap.has(clamped)) {
      await fetchVisiblePdfPages(clamped);
    } else {
      scheduleVisiblePdfFetch(60);
    }
  } else {
    if (clamped === (m.doc.page || 1) && m.pdfMode === "single" && m.pdfPageMap.has(clamped)) return;
    reloadCurrentDoc({ page: clamped, zoom: pdfZoomNum() });
  }
}

function renderSubbar() {
  const tr = T();
  const doc = m.doc;
  if (!doc) {
    subbarEl.className = "dv-subbar hidden";
    subbarEl.replaceChildren();
    return;
  }
  subbarEl.className = "dv-subbar";
  const nodes = [];

  if (doc.kind === "image") {
    if (doc.isSvg) {
      nodes.push(el("div", { className: "dv-seg" }, [
        el("button", {
          className: `dv-seg-btn${m.imgView === "preview" ? " active" : ""}`,
          textContent: tr.svgRendered,
          onClick: () => { m.imgView = "preview"; renderSubbar(); renderViewport(); },
        }),
        el("button", {
          className: `dv-seg-btn${m.imgView === "source" ? " active" : ""}`,
          textContent: tr.svgSource,
          onClick: () => { m.imgView = "source"; renderSubbar(); renderViewport(); },
        }),
      ]));
      if (m.imgView === "source" && doc.svgSource) {
        nodes.push(el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: tr.copySource,
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(doc.svgSource);
              setStatus(tr.svgCopied);
            } catch {
              setStatus(tr.svgCopyFailed, true);
            }
          },
        }));
      }
      nodes.push(el("span", { className: "dv-divider" }));
    }
    if (m.imgView === "preview") {
      const zOpts = [["fit", tr.fitWindow], ["0.25", "25%"], ["0.5", "50%"], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"], ["3", "300%"], ["4", "400%"]];
      const zSel = el("select", {
        className: "dv-select dv-img-zoom-select",
        id: "dv-img-zoom-sel",
        title: tr.zoomHint,
        value: m.imgZoom,
        onChange: (ev) => { runAnchoredZoom(null, () => { m.imgZoom = ev.target.value; applyImgZoomLive(); }); },
      }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
      zSel.value = zOpts.some(([v]) => v === String(m.imgZoom)) ? String(m.imgZoom) : "fit";
      nodes.push(
        zSel,
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "−",
          title: tr.zoomOutTitle,
          onClick: () => stepActiveZoom(-1, 1.2),
        }),
        el("span", {
          className: "dv-zoom-readout",
          id: "dv-img-zoom-label",
          title: tr.zoomHint,
          textContent: m.imgZoom === "fit" ? tr.fitWindow : `${Math.round(Number(m.imgZoom) * 100)}%`,
        }),
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "+",
          title: tr.zoomInTitle,
          onClick: () => stepActiveZoom(1, 1.2),
        }),
        el("button", {
          type: "button",
          id: "dv-img-rot-btn",
          className: `dv-btn dv-btn-sm${m.imgRotate ? " dv-btn-accent" : ""}`,
          title: tr.imgRotateTitle,
          textContent: tr.imgRotateLabel(m.imgRotate),
          onClick: () => {
            m.imgRotate = (m.imgRotate + 90) % 360;
            applyImgRotationLive();
          },
        }),
        el("div", { className: "dv-seg" }, [
          ["checker", tr.bgChecker],
          ["light", tr.bgLight],
          ["dark", tr.bgDark],
        ].map(([k, lbl]) => el("button", {
          className: `dv-seg-btn${m.imgBg === k ? " active" : ""}`,
          textContent: lbl,
          onClick: () => { m.imgBg = k; renderSubbar(); renderViewport(); },
        }))),
      );
    }
    const imgs = filteredImages();
    const idx = imgs.findIndex((r) => r.path.toLowerCase() === (doc.path || "").toLowerCase());
    if (imgs.length > 1 && idx >= 0) {
      nodes.push(
        el("span", { className: "dv-divider" }),
        makePageJumpPager({
          idPrefix: "dv-img-pager",
          current: idx + 1,
          total: imgs.length,
          prevLabel: tr.prevImg,
          nextLabel: tr.nextImg,
          onJump: (p) => loadDocPath(imgs[p - 1].path),
        }),
      );
    }
  } else if (doc.kind === "pdf") {
    if (m.texReturnDoc && doc.compiledFrom === "latex") {
      nodes.push(el("button", {
        className: "dv-btn dv-btn-sm dv-btn-accent",
        textContent: tr.texBackToSource,
        onClick: () => {
          m.doc = m.texReturnDoc;
          m.texReturnDoc = null;
          renderAll();
        },
      }));
    }
    if (doc.supportsFastMode && doc.convertedFrom === "pptx") {
      nodes.push(el("div", { className: "dv-seg" }, [
        el("button", { className: "dv-seg-btn active", textContent: tr.officeLayoutMode }),
        el("button", {
          className: "dv-seg-btn",
          textContent: tr.pptxFastMode,
          onClick: () => reloadCurrentDoc({ prefer_mode: "fast", restorePptIdx: (doc.page || 1) - 1 }),
        }),
      ]));
    } else if (doc.supportsFastMode && doc.convertedFrom === "docx") {
      nodes.push(el("div", { className: "dv-seg" }, [
        el("button", { className: "dv-seg-btn active", textContent: tr.officeLayoutMode }),
        el("button", {
          className: "dv-seg-btn",
          textContent: tr.docxFastMode,
          onClick: () => { m.docxMode = "rich"; reloadCurrentDoc({ prefer_mode: "fast" }); },
        }),
        el("button", {
          className: "dv-seg-btn",
          textContent: tr.docxText,
          onClick: () => { m.docxMode = "text"; reloadCurrentDoc({ prefer_mode: "fast" }); },
        }),
      ]));
    }
    if (doc.compiledVia) {
      nodes.push(el("span", { className: "dv-converted-pill", textContent: tr.compiledViaTex(doc.compiledVia) }));
    } else if (doc.convertedFrom) {
      const viaTxt = doc.convertedVia === "ms_office"
        ? tr.convertedViaMs(doc.convertedFrom)
        : doc.convertedVia === "wps"
          ? tr.convertedViaWps(doc.convertedFrom)
          : tr.convertedViaLo(doc.convertedFrom);
      nodes.push(el("span", { className: "dv-converted-pill", textContent: viaTxt }));
    }
    if (doc.partialPreview) {
      const pInfo = doc.partialPreviewInfo || {};
      nodes.push(el("span", {
        className: "dv-partial-pill",
        textContent: tr.partialPreviewPill(Number(pInfo.shownCount) || doc.pageCount || 0, Number(pInfo.totalCount) || doc.totalPageCount || 0),
      }));
    }
    const zOpts = [["fit", tr.fitWidth], ["0.5", "50%"], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"], ["3", "300%"], ["4", "400%"]];
    const zSel = el("select", {
      id: "dv-pdf-zoom-sel",
      className: "dv-select dv-img-zoom-select",
      title: tr.zoomHint,
      value: String(m.pdfZoom),
      onChange: (ev) => {
        runAnchoredZoom(null, () => {
          m.pdfZoom = ev.target.value;
          applyPdfZoomLive();
        });
      },
    }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
    zSel.value = zOpts.some(([v]) => v === String(m.pdfZoom)) ? String(m.pdfZoom) : "fit";
    const isSlide = doc.convertedFrom === "pptx" || doc.convertedFrom === "ppt" || doc.convertedFrom === "dps";
    nodes.push(
      makePageJumpPager({
        idPrefix: "dv-pdf-pager",
        current: doc.page || 1,
        total: doc.pageCount || 1,
        prevLabel: isSlide ? tr.prevSlide : tr.prevPage,
        nextLabel: isSlide ? tr.nextSlide : tr.nextPage,
        onJump: goToPdfPage,
      }),
      zSel,
      el("button", { className: "dv-btn dv-btn-sm", textContent: "−", title: tr.zoomOutTitle, onClick: () => stepActiveZoom(-1, 1.15) }),
      el("span", { className: "dv-zoom-readout", id: "dv-pdf-zoom-label", title: tr.zoomHint, textContent: m.pdfZoom === "fit" ? tr.fitWidth : `${Math.round((Number(m.pdfZoom) || 1) * 100)}%` }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: "+", title: tr.zoomInTitle, onClick: () => stepActiveZoom(1, 1.15) }),
      el("div", { className: "dv-seg" }, [
        ["batch", tr.pdfBatch],
        ["single", tr.pdfSingle],
        ["text", tr.pdfText],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.pdfMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => {
          m.pdfMode = k;
          if (k === "single" && !m.pdfPageMap.has(doc.page || 1)) {
            reloadCurrentDoc({ page: doc.page || 1, zoom: pdfZoomNum() });
            return;
          }
          renderSubbar();
          renderViewport();
          if (k === "batch") scheduleVisiblePdfFetch(40);
          else if (k === "text") reloadCurrentDoc({ page: doc.page || 1, zoom: pdfZoomNum() });
        },
      }))),
      (m.pdfMode === "text" && doc.pageText) ? el("button", {
        type: "button",
        className: "dv-btn dv-btn-sm",
        textContent: `📋 ${tr.pdfCopyPageText}`,
        onClick: () => copyTextWithStatus(doc.pageText || "", tr.pdfPageTextCopied),
      }) : null,
    );
    if (Array.isArray(doc.toc) && doc.toc.length) {
      nodes.push(el("select", {
        className: "dv-select dv-toc-select",
        onChange: (ev) => {
          const p = Number(ev.target.value);
          if (p >= 1) goToPdfPage(p);
        },
      }, [
        el("option", { value: "", textContent: tr.tocJump }),
        ...doc.toc.map((item) => el("option", {
          value: String(item.page),
          textContent: `${"\u3000".repeat(Math.max(0, (item.level || 1) - 1))}${item.title} (P${item.page})`,
        })),
      ]));
    }
    if (Array.isArray(doc.slideNotes) && doc.slideNotes.some(Boolean)) {
      nodes.push(el("button", {
        className: `dv-btn dv-btn-sm${m.pdfShowNotes ? " dv-btn-accent" : ""}`,
        textContent: `📝 ${tr.pdfNotesToggle}`,
        onClick: () => {
          m.pdfShowNotes = !m.pdfShowNotes;
          renderSubbar();
          renderViewport();
        },
      }));
    }
    const pdfSearchInput = el("input", {
      className: "dv-input dv-pdf-search-input",
      type: "text",
      value: m.pdfSearchQuery,
      placeholder: tr.pdfSearchPlaceholder,
      "data-dv-focus-key": "pdf-search",
      onInput: (ev) => {
        m.pdfSearchQuery = ev.target.value;
        schedulePdfSearch();
      },
      onKeydown: (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          if (pdfSearchDebounceTimer) {
            clearTimeout(pdfSearchDebounceTimer);
            pdfSearchDebounceTimer = null;
          }
          if (m.pdfSearchHits.length > 0 && m.pdfSearchQuery.trim().toLowerCase() === m.pdfSearchLastRunQuery && !m.pdfSearchBusy) {
            stepPdfSearch(ev.shiftKey ? -1 : 1);
          } else {
            runPdfSearch(m.pdfSearchQuery);
          }
        }
      },
    });
    const pdfSearchNodes = [pdfSearchInput];
    if (m.pdfSearchQuery) {
      pdfSearchNodes.push(el("button", {
        className: "dv-btn dv-btn-clear",
        title: tr.sheetClearBtn,
        textContent: "✕",
        onClick: () => {
          m.pdfSearchQuery = "";
          if (pdfSearchDebounceTimer) {
            clearTimeout(pdfSearchDebounceTimer);
            pdfSearchDebounceTimer = null;
          }
          runPdfSearch("");
        },
      }));
      if (m.pdfSearchHits.length > 0) {
        pdfSearchNodes.push(
          el("span", {
            className: "dv-sheet-match-pill",
            textContent: tr.pdfSearchHitCount(m.pdfSearchIdx + 1, m.pdfSearchMatchedPages || m.pdfSearchHits.length, m.pdfSearchTotal),
          }),
          el("div", { className: "dv-pdf-search-nav" }, [
            el("button", { className: "dv-btn dv-btn-sm", textContent: "▲", title: tr.pdfSearchPrev, onClick: () => stepPdfSearch(-1) }),
            el("button", { className: "dv-btn dv-btn-sm", textContent: "▼", title: tr.pdfSearchNext, onClick: () => stepPdfSearch(1) }),
          ]),
        );
      } else if (!m.pdfSearchBusy) {
        pdfSearchNodes.push(el("span", { className: "dv-sheet-match-pill zero", textContent: tr.pdfSearchNoHit }));
      }
    }
    nodes.push(el("span", { className: "dv-divider" }), el("div", { className: "dv-pdf-search-box" }, pdfSearchNodes));
  } else if (doc.kind === "docx") {
    const canLayout = !!(doc.canRenderLayout || doc.hasCachedLayout);
    nodes.push(
      el("div", { className: "dv-seg" }, [
        canLayout ? el("button", {
          className: "dv-seg-btn",
          disabled: m.officeLayoutLoading,
          textContent: m.officeLayoutLoading ? tr.officeLayoutRendering : tr.officeLayoutMode,
          onClick: () => reloadCurrentDoc({ prefer_mode: "layout", page: 1, zoom: 1.5 }),
        }) : null,
        el("button", {
          className: `dv-seg-btn${m.docxMode === "rich" ? " active" : ""}`,
          textContent: tr.docxFastMode,
          onClick: () => { m.docxMode = "rich"; renderSubbar(); renderViewport(); },
        }),
        el("button", {
          className: `dv-seg-btn${m.docxMode === "text" ? " active" : ""}`,
          textContent: tr.docxText,
          onClick: () => { m.docxMode = "text"; renderSubbar(); renderViewport(); },
        }),
      ].filter(Boolean)),
      (m.docxMode === "rich" && m.docxOutlineCount >= 2) ? el("button", {
        className: `dv-btn dv-btn-sm${m.docxOutlineOpen ? " dv-btn-accent" : ""}`,
        textContent: `📑 ${tr.docxOutlineToggle}`,
        onClick: () => { m.docxOutlineOpen = !m.docxOutlineOpen; renderSubbar(); renderViewport(); },
      }) : null,
      el("span", { className: "dv-muted-tag", textContent: tr.docxMeta(doc.paragraphCount || 0, doc.tableCount || 0) }),
    );
  } else if (doc.kind === "spreadsheet") {
    if (doc.convertedFrom) {
      const viaTxt = doc.convertedVia === "ms_office"
        ? tr.convertedViaMs(doc.convertedFrom)
        : doc.convertedVia === "wps"
          ? tr.convertedViaWps(doc.convertedFrom)
          : tr.convertedViaLo(doc.convertedFrom);
      nodes.push(el("span", { className: "dv-converted-pill", textContent: viaTxt }));
    }
    if (doc.partialPreview) {
      nodes.push(el("span", {
        className: "dv-partial-pill",
        textContent: tr.partialPreviewPill(0, 0),
      }));
    }
    const sheets = Array.isArray(doc.sheets) ? doc.sheets : [];
    if (sheets.length > 1) {
      nodes.push(el("div", { className: "dv-seg dv-sheet-tabs" }, sheets.map((sName) => el("button", {
        className: `dv-seg-btn${sName === doc.activeSheet ? " active" : ""}`,
        textContent: sName,
        onClick: () => {
          resetSheetFilters();
          reloadCurrentDoc({ sheet: sName, row_offset: 0, query: "", column_filters: {} });
        },
      }))));
    }
    const cfCount = Object.keys(activeColFiltersObj()).length;
    const searchInput = el("input", {
      className: "dv-input dv-sheet-search-input",
      type: "text",
      value: m.sheetQuery,
      placeholder: tr.sheetSearchPlaceholder,
      "data-dv-focus-key": "sheet-query",
      onInput: (ev) => {
        m.sheetQuery = ev.target.value;
        scheduleSheetReload();
      },
      onKeydown: (ev) => {
        if (ev.key === "Enter") flushSheetReload();
      },
    });
    const searchBox = el("div", { className: "dv-sheet-search-box" }, [
      searchInput,
      m.sheetQuery ? el("button", {
        className: "dv-btn dv-btn-clear",
        title: tr.sheetClearBtn,
        textContent: "✕",
        onClick: () => {
          m.sheetQuery = "";
          flushSheetReload();
        },
      }) : null,
    ]);
    const filterToggleBtn = el("button", {
      className: `dv-btn dv-btn-sm${m.sheetFilterOpen || cfCount > 0 ? " dv-btn-accent" : ""}`,
      textContent: `🔽 ${tr.sheetColFilterToggle(cfCount)}`,
      onClick: () => {
        m.sheetFilterOpen = !m.sheetFilterOpen;
        renderSubbar();
        renderViewport();
      },
    });
    const clearAllBtn = hasAnySheetFilter()
      ? el("button", {
        className: "dv-btn dv-btn-sm dv-btn-clear",
        textContent: tr.sheetClearAllFilters,
        onClick: clearAllSheetFiltersAndReload,
      })
      : null;
    const matchPill = renderSheetMatchCount(doc);
    const off = doc.rowOffset || 0;
    const size = doc.pageSize || 200;
    const effTotal = typeof doc.filteredRows == "number" ? doc.filteredRows : (doc.totalRows || 0);
    const end = Math.min(effTotal, off + (doc.rows?.length || 0));
    const totalPages = Math.max(1, Math.ceil(effTotal / size));
    const curPage = effTotal > 0 ? Math.floor(off / size) + 1 : 1;
    nodes.push(
      searchBox,
      filterToggleBtn,
      clearAllBtn,
      matchPill,
      el("span", { className: "dv-divider" }),
      makePageJumpPager({
        idPrefix: "dv-sheet-pager",
        current: curPage,
        total: totalPages,
        prevLabel: tr.prevPage,
        nextLabel: tr.nextPage,
        disabled: effTotal <= 0,
        extraText: effTotal ? `(${tr.sheetRows(off + 1, end, effTotal)})` : tr.sheetZeroRows,
        onJump: (p) => reloadCurrentDoc({
          sheet: doc.activeSheet,
          row_offset: (p - 1) * size,
          query: m.sheetQuery,
          column_filters: activeColFiltersObj(),
          preserveFilters: true,
        }),
      }),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copyPageTsv,
        disabled: !(doc.rows && doc.rows.length),
        onClick: () => {
          const tsv = (doc.rows || []).map((row) => row.join("\t")).join("\n");
          copyTextWithStatus(tsv, tr.tsvCopied);
        },
      }),
      el("span", { className: "dv-divider" }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: "−", title: tr.zoomOutTitle, onClick: () => stepActiveZoom(-1, 1.15) }),
      el("span", { className: "dv-zoom-readout", id: "dv-sheet-zoom-label", title: tr.zoomHint, textContent: `${Math.round((Number(m.sheetZoom) || 1) * 100)}%` }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: "+", title: tr.zoomInTitle, onClick: () => stepActiveZoom(1, 1.15) }),
      (Object.keys(m.sheetColWidths).length || Object.keys(m.sheetRowHeights).length)
        ? el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: tr.sheetResetLayout,
          onClick: () => {
            m.sheetColWidths = {};
            m.sheetRowHeights = {};
            renderSubbar();
            renderViewport();
          },
        })
        : null,
    );
  } else if (doc.kind === "markdown") {
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["rich", tr.mdRich],
        ["source", tr.mdSource],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.mdMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.mdMode = k; renderSubbar(); renderViewport(); },
      }))),
      (m.mdMode === "rich" && m.mdOutlineCount >= 2) ? el("button", {
        type: "button",
        className: `dv-btn dv-btn-sm${m.mdOutlineOpen ? " dv-btn-accent" : ""}`,
        textContent: `📑 ${tr.mdOutlineToggle}`,
        onClick: () => { m.mdOutlineOpen = !m.mdOutlineOpen; renderSubbar(); renderViewport(); },
      }) : null,
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copySource,
        onClick: () => copyTextWithStatus(doc.source || "", tr.sourceCopied),
      }),
      doc.lineCount ? el("span", { className: "dv-muted-tag", textContent: tr.lineCountTag(doc.lineCount) }) : null,
    );
  } else if (doc.kind === "html") {
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["preview", tr.htmlPreview],
        ["source", tr.htmlSource],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.htmlMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.htmlMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copySource,
        onClick: () => copyTextWithStatus(doc.source || "", tr.sourceCopied),
      }),
      m.htmlMode === "preview" ? (() => {
        const zOpts = [["0.5", "50%"], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"], ["3", "300%"]];
        const zSel = el("select", {
          className: "dv-select dv-img-zoom-select",
          id: "dv-html-zoom-sel",
          title: tr.zoomHint,
          value: String(m.htmlZoom),
          onChange: (ev) => {
            const prevZ = Number(m.htmlZoom) || 1;
            m.htmlZoom = Math.max(0.25, Math.min(4, Number(ev.target.value) || 1));
            applyHtmlZoomLive(prevZ, null);
          },
        }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
        zSel.value = zOpts.some(([v]) => Number(v) === m.htmlZoom) ? String(m.htmlZoom) : "1";
        return el("div", { className: "dv-sheet-search-box" }, [
          zSel,
          el("button", { className: "dv-btn dv-btn-sm", textContent: "−", title: tr.zoomOutTitle, onClick: () => stepActiveZoom(-1, 1.15) }),
          el("span", { className: "dv-zoom-readout", id: "dv-html-zoom-label", title: tr.zoomHint, textContent: `${Math.round(m.htmlZoom * 100)}%` }),
          el("button", { className: "dv-btn dv-btn-sm", textContent: "+", title: tr.zoomInTitle, onClick: () => stepActiveZoom(1, 1.15) }),
        ]);
      })() : null,
      m.htmlMode === "preview" ? el("div", { className: "dv-seg" }, [
        ["light", tr.bgLight],
        ["dark", tr.bgDark],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.htmlBg === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.htmlBg = k; renderSubbar(); renderViewport(); },
      }))) : null,
      doc.lineCount ? el("span", { className: "dv-muted-tag", textContent: tr.lineCountTag(doc.lineCount) }) : null,
    );
  } else if (doc.kind === "mermaid") {
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["preview", tr.mmdDiagram],
        ["source", tr.mmdSource],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.mmdMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.mmdMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copySource,
        onClick: () => copyTextWithStatus(doc.source || "", tr.sourceCopied),
      }),
    );
    if (m.mmdMode === "preview") {
      const zOpts = [["fit", tr.fitWindow], ["0.5", "50%"], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"], ["3", "300%"]];
      const zSel = el("select", {
        id: "dv-mmd-zoom-sel",
        className: "dv-select dv-img-zoom-select",
        title: tr.zoomHint,
        value: m.mmdZoom,
        onChange: (ev) => { runAnchoredZoom(null, () => { m.mmdZoom = ev.target.value; applyMmdZoom(); }); },
      }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
      zSel.value = zOpts.some(([v]) => v === String(m.mmdZoom)) ? String(m.mmdZoom) : "fit";
      nodes.push(
        el("span", { className: "dv-divider" }),
        zSel,
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "−",
          title: tr.zoomOutTitle,
          onClick: () => stepActiveZoom(-1, 1.15),
        }),
        el("span", {
          className: "dv-zoom-readout",
          id: "dv-mmd-zoom-label",
          title: tr.zoomHint,
          textContent: m.mmdZoom === "fit" ? tr.fitWindow : `${Math.round((Number(m.mmdZoom) || 1) * 100)}%`,
        }),
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "+",
          title: tr.zoomInTitle,
          onClick: () => stepActiveZoom(1, 1.15),
        }),
        el("div", { className: "dv-seg" }, [
          ["checker", tr.bgChecker],
          ["light", tr.bgLight],
          ["dark", tr.bgDark],
        ].map(([k, lbl]) => el("button", {
          className: `dv-seg-btn${m.mmdBg === k ? " active" : ""}`,
          textContent: lbl,
          onClick: () => { m.mmdBg = k; renderSubbar(); renderViewport(); },
        }))),
      );
    }
  } else if (doc.kind === "pptx") {
    const count = doc.slideCount || doc.slides?.length || 0;
    const canLayout = !!(doc.canRenderLayout || doc.hasCachedLayout);
    if (canLayout) {
      nodes.push(el("div", { className: "dv-seg" }, [
        el("button", {
          className: "dv-seg-btn",
          disabled: m.officeLayoutLoading,
          textContent: m.officeLayoutLoading ? tr.officeLayoutRendering : tr.officeLayoutMode,
          onClick: () => reloadCurrentDoc({ prefer_mode: "layout", page: m.pptxSlideIdx + 1, zoom: 1.5 }),
        }),
        el("button", { className: "dv-seg-btn active", textContent: tr.pptxFastMode }),
      ]));
    }
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["all", tr.pptAll],
        ["single", tr.pptSingle],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.pptxMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => {
          const prevMode = m.pptxMode;
          m.pptxMode = k;
          renderSubbar();
          renderViewport();
          if (k === "all" && prevMode === "single") {
            const card = viewportEl.querySelector(`[data-dv-slide="${m.pptxSlideIdx + 1}"]`);
            if (card) {
              m.programmaticScrollUntil = Date.now() + 600;
              card.scrollIntoView({ block: "start" });
            }
          }
        },
      }))),
      makePageJumpPager({
        idPrefix: "dv-ppt-pager",
        current: m.pptxSlideIdx + 1,
        total: count,
        prevLabel: tr.prevSlide,
        nextLabel: tr.nextSlide,
        disabled: count <= 0,
        onJump: goToPptSlide,
      }),
      el("span", { className: "dv-divider" }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: "−", title: tr.zoomOutTitle, onClick: () => stepActiveZoom(-1, 1.15) }),
      el("span", { className: "dv-zoom-readout", id: "dv-ppt-zoom-label", title: tr.zoomHint, textContent: `${Math.round((Number(m.pptxZoom) || 1) * 100)}%` }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: "+", title: tr.zoomInTitle, onClick: () => stepActiveZoom(1, 1.15) }),
    );
  } else if (doc.kind === "json") {
    const parsedInfo = getParsedJsonDoc(doc);
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["tree", tr.jsonTree],
        ["pretty", tr.jsonPretty],
        ["raw", tr.jsonRaw],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.jsonMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.jsonMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copySource,
        onClick: () => copyTextWithStatus(m.jsonMode === "pretty" && doc.pretty ? doc.pretty : (doc.source || ""), tr.sourceCopied),
      }),
    );
    if (m.jsonMode === "tree" && parsedInfo.valid) {
      nodes.push(
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: tr.jsonExpandAll,
          onClick: () => { m.jsonCollapsed = new Set(); renderViewport(); },
        }),
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: tr.jsonCollapseAll,
          onClick: () => {
            m.jsonCollapsed = new Set(collectAllJsonPaths(parsedInfo.obj));
            renderViewport();
          },
        }),
        el("div", { className: "dv-sheet-search-box" }, [
          el("input", {
            className: "dv-input dv-sheet-search-input",
            type: "text",
            value: m.jsonSearch,
            placeholder: tr.jsonSearchPlaceholder,
            "data-dv-focus-key": "json-search",
            onInput: (ev) => {
              m.jsonSearch = ev.target.value;
              scheduleJsonSearchRender();
            },
            onKeydown: (ev) => {
              if (ev.key === "Enter") {
                ev.preventDefault();
                flushJsonSearchRender();
              }
            },
          }),
          m.jsonSearch ? el("button", {
            className: "dv-btn dv-btn-clear",
            title: tr.sheetClearBtn,
            textContent: "✕",
            onClick: () => {
              if (jsonSearchDebounceTimer) {
                clearTimeout(jsonSearchDebounceTimer);
                jsonSearchDebounceTimer = null;
              }
              m.jsonSearch = "";
              renderSubbar();
              renderViewport();
            },
          }) : null,
        ]),
      );
    }
    if (doc.stats && doc.valid) {
      nodes.push(el("span", { className: "dv-muted-tag", textContent: tr.jsonStats(doc.stats.rootType, doc.stats.nodeCount, doc.stats.maxDepth) }));
    }
  } else if (doc.kind === "jsonl") {
    const off = doc.rowOffset || 0;
    const size = doc.pageSize || 100;
    const effTotal = typeof doc.filteredLines == "number" ? doc.filteredLines : (doc.totalLines || 0);
    const end = Math.min(effTotal, off + (doc.records?.length || 0));
    const totalPages = Math.max(1, Math.ceil(effTotal / size));
    const curPage = effTotal > 0 ? Math.floor(off / size) + 1 : 1;
    const isFiltered = !!String(doc.activeQuery || "").trim();
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["card", tr.jsonlCard],
        ["table", tr.jsonlTable],
        ["source", tr.jsonlSource],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.jsonlMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.jsonlMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("div", { className: "dv-sheet-search-box" }, [
        el("input", {
          className: "dv-input dv-sheet-search-input",
          type: "text",
          value: m.jsonlQuery,
          placeholder: tr.jsonlSearchPlaceholder,
          "data-dv-focus-key": "jsonl-query",
          onInput: (ev) => {
            m.jsonlQuery = ev.target.value;
            scheduleJsonlReload();
          },
          onKeydown: (ev) => { if (ev.key === "Enter") flushJsonlReload(); },
        }),
        m.jsonlQuery ? el("button", {
          className: "dv-btn dv-btn-clear",
          title: tr.sheetClearBtn,
          textContent: "✕",
          onClick: () => { m.jsonlQuery = ""; flushJsonlReload(); },
        }) : null,
      ]),
      isFiltered ? el("span", { className: `dv-sheet-match-pill${effTotal === 0 ? " zero" : ""}`, textContent: tr.jsonlMatched(effTotal, doc.totalLines || 0) }) : null,
      (doc.totalErrorCount || 0) > 0 ? el("span", { className: "dv-jsonl-err-pill", textContent: tr.jsonlBadCount(doc.totalErrorCount) }) : null,
      el("span", { className: "dv-divider" }),
      makePageJumpPager({
        idPrefix: "dv-jsonl-pager",
        current: curPage,
        total: totalPages,
        prevLabel: tr.prevPage,
        nextLabel: tr.nextPage,
        disabled: effTotal <= 0,
        extraText: effTotal ? `(${tr.sheetRows(off + 1, end, effTotal)})` : tr.sheetZeroRows,
        onJump: (p) => reloadCurrentDoc({ row_offset: (p - 1) * size, query: m.jsonlQuery, preserveFilters: true }),
      }),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.jsonlCopyPage,
        disabled: !(doc.records && doc.records.length),
        onClick: () => copyTextWithStatus((doc.records || []).map((r) => r.raw).join("\n"), tr.jsonlPageCopied),
      }),
    );
  } else if (doc.kind === "latex") {
    const comp = doc.latexCompiler || {};
    const names = Array.isArray(comp.names) ? comp.names : [];
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["highlight", tr.texHighlight],
        ["raw", tr.texRaw],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.texMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.texMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("button", {
        className: `dv-btn dv-btn-sm${m.texOutlineOpen ? " dv-btn-accent" : ""}`,
        textContent: `📑 ${tr.texOutline}`,
        onClick: () => { m.texOutlineOpen = !m.texOutlineOpen; renderSubbar(); renderViewport(); },
      }),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.copySource,
        onClick: () => copyTextWithStatus(doc.source || "", tr.sourceCopied),
      }),
      el("span", { className: "dv-divider" }),
    );
    if (comp.available && names.length) {
      if (names.length > 1) {
        const cSel = el("select", {
          className: "dv-select dv-img-zoom-select",
          onChange: (ev) => { m.texCompiler = ev.target.value; },
        }, names.map((nm) => el("option", { value: nm, textContent: nm })));
        cSel.value = m.texCompiler && names.includes(m.texCompiler) ? m.texCompiler : (comp.preferred || names[0]);
        nodes.push(cSel);
      }
      nodes.push(el("button", {
        className: "dv-btn dv-btn-sm dv-btn-primary",
        textContent: m.texCompiling ? tr.texCompiling : (doc.hasCompiledPdf ? tr.texOpenCachedPdf : tr.texCompilePdf),
        disabled: m.texCompiling,
        onClick: compileCurrentLatex,
      }));
    } else {
      nodes.push(el("span", { className: "dv-muted-tag", textContent: tr.texNoCompilerHint }));
    }
    nodes.push(el("span", { className: "dv-muted-tag", textContent: tr.texMeta(doc.lineCount || 0, doc.outlineCount || 0, doc.mathCount || 0) }));
  } else if (doc.kind === "office_fallback") {
    nodes.push(el("span", { className: "dv-muted-tag", textContent: tr.fallbackMeta(doc.sizeText || "", doc.mtime || "") }));
  }
  subbarEl.replaceChildren(...nodes);
}

function buildPartialPreviewFooter(doc) {
  if (!doc || !doc.partialPreview) return null;
  const tr = T();
  const info = doc.partialPreviewInfo || {
    fileSize: Number(doc.size) || 0,
    fileSizeText: doc.sizeText || "",
    unit: doc.kind === "pdf" ? "pages" : doc.kind === "pptx" ? "slides" : doc.kind === "spreadsheet" ? "rows" : doc.kind === "jsonl" ? "lines" : doc.kind === "image" ? "image" : "head",
    shownCount: doc.kind === "pdf" ? (Number(doc.pageCount) || 0) : doc.kind === "pptx" ? (Number(doc.slideCount) || 0) : 0,
    totalCount: doc.kind === "pdf" ? (Number(doc.totalPageCount) || 0) : doc.kind === "pptx" ? (Number(doc.totalSlideCount) || 0) : 0,
  };
  const actions = doc.path
    ? el("div", { className: "dv-partial-footer-actions" }, [
        el("button", {
          type: "button",
          className: "dv-btn dv-btn-sm dv-btn-primary",
          textContent: tr.partialOpenSystemBtn,
          onClick: () => openInSystem("open"),
        }),
        el("button", {
          type: "button",
          className: "dv-btn dv-btn-sm",
          textContent: tr.partialRevealBtn,
          onClick: () => openInSystem("reveal"),
        }),
      ])
    : el("div", { className: "dv-partial-footer-hint", textContent: tr.partialNoPathHint });
  return el("div", { className: "dv-partial-footer" }, [
    el("div", { className: "dv-partial-footer-title", textContent: tr.partialPreviewTitle }),
    el("div", { className: "dv-partial-footer-desc", textContent: tr.partialPreviewDesc(info) }),
    actions,
  ]);
}

function refreshPartialFooterInPlace() {
  const existing = viewportEl.querySelector(".dv-partial-footer");
  if (!existing || !m.doc) return;
  const next = buildPartialPreviewFooter(m.doc);
  if (next) existing.replaceWith(next);
  else existing.remove();
}

function renderViewport() {
  const tr = T();
  const doc = m.doc;
  const isSheetViewport = !!(doc && (doc.kind === "spreadsheet" || (doc.kind === "jsonl" && m.jsonlMode === "table")));
  const isStageViewport = !!(doc && (((doc.kind === "image" && (!doc.isSvg || m.imgView === "preview")) || (doc.kind === "mermaid" && m.mmdMode === "preview")) && !doc.partialPreview));
  viewportEl.classList.toggle("dv-viewport-sheet", isSheetViewport);
  viewportEl.classList.toggle("dv-viewport-stage", isStageViewport);
  if (!doc) {
    const isChat = m.scope === "conversation";
    viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [
      el("div", { className: "dv-empty-title", textContent: isChat ? tr.emptyTitleChat : tr.emptyTitleWorkspace }),
      el("div", { textContent: isChat ? tr.emptyDescChat : tr.emptyDescWorkspace }),
      isChat ? el("button", {
        className: "dv-btn dv-btn-primary",
        textContent: tr.viewWorkspaceBtn,
        onClick: () => loadScope("workspace", m.conversationId || m.lockedConvId),
      }) : null,
    ]));
    return;
  }

  if (doc.kind === "image") {
    if (doc.isSvg && (m.imgView === "source" || (!doc.imageDataUrl && doc.svgSource))) {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.svgTruncated ? el("div", { className: "dv-note-warn", textContent: tr.svgTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.svgSource || tr.svgEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    if (!doc.imageDataUrl) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [
        el("div", { className: "dv-empty-title", textContent: doc.partialPreview ? tr.partialPreviewTitle : tr.loadingImage }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const img = el("img", {
      className: `dv-img-view${m.imgZoom === "fit" ? " fit" : ""}`,
      src: doc.imageDataUrl,
      alt: doc.name || "",
      title: tr.zoomHint,
      onDblclick: (ev) => {
        runAnchoredZoom({ clientX: ev.clientX, clientY: ev.clientY, isCursor: true }, () => {
          m.imgZoom = m.imgZoom === "fit" ? "1" : "fit";
          applyImgZoomLive();
        });
      },
      onLoad: (ev) => {
        const w = ev.target.naturalWidth || 0;
        const h = ev.target.naturalHeight || 0;
        if (w > 0 && h > 0 && (m.imgNaturalSize.w !== w || m.imgNaturalSize.h !== h)) {
          m.imgNaturalSize = { w, h };
          renderToolbar();
        }
        if (m.imgZoom !== "fit" && w > 0) ev.target.style.width = `${Math.round(w * Number(m.imgZoom))}px`;
        applyImgRotationLive();
      },
    });
    if (m.imgZoom !== "fit" && m.imgNaturalSize.w > 0) {
      img.style.width = `${Math.round(m.imgNaturalSize.w * Number(m.imgZoom))}px`;
    }
    const rotBox = el("div", { className: "dv-img-rot-box" }, [img]);
    const imgStage = el("div", { className: `dv-img-stage dv-img-bg-${m.imgBg}` }, [rotBox]);
    attachStageDragPan(imgStage);
    viewportEl.replaceChildren(...[
      imgStage,
      buildPartialPreviewFooter(doc),
    ].filter(Boolean));
    applyImgRotationLive();
    return;
  }

  if (doc.kind === "pdf") {
    syncPdfPageMapFromDoc(doc);
    if (m.pdfMode === "text") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        el("div", { className: "dv-paper-label", textContent: tr.pdfTextLabel(doc.page || 1) }),
        el("pre", { className: "dv-plain-pre", textContent: doc.pageText || tr.pdfNoText }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    if (m.pdfMode === "batch") {
      const total = Math.max(1, Number(doc.pageCount) || 1);
      const stack = el("div", { className: "dv-pdf-stack" });
      for (let pg = 1; pg <= total; pg++) {
        const slot = el("div", { className: "dv-pdf-page-slot" });
        fillPdfSlotNode(slot, doc, pg, m.pdfPageMap.get(pg) || null);
        const cardChildren = [
          el("div", { className: "dv-paper-label", textContent: pdfCardLabel(doc, pg) }),
          slot,
        ];
        const noteText = m.pdfShowNotes && Array.isArray(doc.slideNotes) ? String(doc.slideNotes[pg - 1] || "").trim() : "";
        if (noteText) {
          cardChildren.push(el("div", { className: "dv-pdf-slide-note" }, [
            el("strong", { textContent: tr.slideNotesLabel }),
            el("span", { textContent: noteText }),
          ]));
        }
        stack.append(el("div", { className: "dv-pdf-card", "data-dv-pdf-page": String(pg) }, cardChildren));
      }
      const pFooter = buildPartialPreviewFooter(doc);
      if (pFooter) stack.append(pFooter);
      viewportEl.replaceChildren(stack);
      scheduleVisiblePdfFetch(20);
      return;
    }
    const singleInfo = m.pdfPageMap.get(doc.page || 1);
    const singleSrc = singleInfo?.imageDataUrl || "";
    if (!singleSrc) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: tr.pdfLoadingHiRes })]));
      return;
    }
    const sImg = el("img", { className: `dv-pdf-img dv-pdf-single-img${m.pdfZoom === "fit" ? " fit" : ""}`, src: singleSrc, alt: pdfCardLabel(doc, doc.page || 1) });
    sImg.style.width = `${getPdfSlotWidthPx()}px`;
    const singleCardChildren = [sImg];
    const singleNote = m.pdfShowNotes && Array.isArray(doc.slideNotes) ? String(doc.slideNotes[(doc.page || 1) - 1] || "").trim() : "";
    if (singleNote) {
      singleCardChildren.push(el("div", { className: "dv-pdf-slide-note" }, [
        el("strong", { textContent: tr.slideNotesLabel }),
        el("span", { textContent: singleNote }),
      ]));
    }
    viewportEl.replaceChildren(el("div", { className: "dv-pdf-stack" }, [
      el("div", { className: "dv-pdf-card" }, singleCardChildren),
      buildPartialPreviewFooter(doc),
    ].filter(Boolean)));
    schedulePdfHiResRefresh(320);
    return;
  }

  if (doc.kind === "docx") {
    if (m.docxMode === "text") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        el("pre", { className: "dv-plain-pre", textContent: doc.plainText || tr.docxEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const article = el("article", { className: "dv-paper dv-docx-body" });
    if (doc.truncated) article.append(el("div", { className: "dv-note-warn", textContent: tr.docxTruncatedWarn }));
    const frag = sanitizeDocxHtml(doc.html || "");
    const outline = [];
    if (frag.childNodes.length) {
      const headings = frag.querySelectorAll("h1, h2, h3, h4");
      headings.forEach((h, i) => {
        const title = (h.textContent || "").trim();
        if (!title) return;
        h.setAttribute("data-dv-docx-h", String(i));
        outline.push({ idx: i, level: Number(h.tagName.slice(1)) || 1, title });
      });
      article.append(frag);
    } else {
      article.append(el("div", { className: "dv-empty-small", textContent: tr.docxEmpty }));
    }
    const docxFooter = buildPartialPreviewFooter(doc);
    if (docxFooter) article.append(docxFooter);
    if (outline.length !== m.docxOutlineCount) {
      m.docxOutlineCount = outline.length;
      renderSubbar();
    }
    if (m.docxOutlineOpen && outline.length >= 2) {
      const panel = el("aside", { className: "dv-docx-outline" }, [
        el("div", { className: "dv-tex-outline-title", textContent: `${tr.docxOutlineToggle} (${outline.length})` }),
        ...outline.map((item) => el("button", {
          className: "dv-tex-outline-item",
          style: `padding-left:${6 + Math.max(0, item.level - 1) * 12}px`,
          onClick: () => {
            const target = article.querySelector(`[data-dv-docx-h="${item.idx}"]`);
            if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
          },
        }, [
          el("span", { style: "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", textContent: item.title, title: item.title }),
        ])),
      ]);
      viewportEl.replaceChildren(el("div", { className: "dv-docx-layout" }, [panel, article]));
    } else {
      viewportEl.replaceChildren(article);
    }
    return;
  }

  if (doc.kind === "spreadsheet") {
    const rows = Array.isArray(doc.rows) ? doc.rows : [];
    const headerRow = Array.isArray(doc.headerRow) ? doc.headerRow : [];
    const maxCols = Math.max(doc.maxCols || 0, headerRow.length, ...rows.map((r) => r.length), 0);
    const totalRows = Number(doc.totalRows) || 0;
    if (!rows.length && maxCols === 0 && totalRows === 0) {
      viewportEl.classList.remove("dv-viewport-sheet");
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: doc.emptyHint || tr.sheetEmpty })]));
      return;
    }
    const activeFilters = doc.activeColumnFilters && typeof doc.activeColumnFilters == "object" ? doc.activeColumnFilters : {};
    const showFilterRow = m.sheetFilterOpen || Object.keys(activeColFiltersObj()).length > 0 || Object.keys(activeFilters).length > 0;
    const headRows = [
      el("tr", {}, [
        el("th", { className: "dv-row-idx", textContent: "#" }),
        ...Array.from({ length: maxCols }, (_, i) => {
          const colKey = String(i);
          const letter = sheetColLetter(i);
          const sub = String(headerRow[i] || "").trim();
          const savedW = Number(m.sheetColWidths[colKey]) || 0;
          const thAttrs = { title: sub ? `${letter}: ${sub}` : letter };
          if (savedW > 0) thAttrs.style = `width:${savedW}px;min-width:${savedW}px;max-width:${savedW}px;`;
          const handle = el("div", {
            className: "dv-col-resizer",
            title: tr.sheetColResizeHint,
            onDblclick: (ev) => {
              ev.stopPropagation();
              delete m.sheetColWidths[colKey];
              renderSubbar();
              renderViewport();
            },
            onPointerdown: (ev) => {
              if (ev.button !== 0) return;
              ev.stopPropagation();
              ev.preventDefault();
              const thEl = handle.parentElement;
              const startX = ev.clientX;
              const startW = thEl.getBoundingClientRect().width || 100;
              handle.classList.add("dragging");
              document.body.classList.add("dv-col-resizing");
              const colIdxInTable = i + 1; // +1 for row-idx col
              const tblEl = thEl.closest("table");
              const onMove = (me) => {
                const w = Math.max(48, Math.min(900, Math.round(startW + (me.clientX - startX))));
                m.sheetColWidths[colKey] = w;
                thEl.style.width = `${w}px`;
                thEl.style.minWidth = `${w}px`;
                thEl.style.maxWidth = `${w}px`;
                if (tblEl) {
                  for (const trEl of tblEl.querySelectorAll("tbody tr")) {
                    const cell = trEl.children[colIdxInTable];
                    if (cell) {
                      cell.style.width = `${w}px`;
                      cell.style.minWidth = `${w}px`;
                      cell.style.maxWidth = `${w}px`;
                    }
                  }
                }
              };
              const onUp = () => {
                handle.classList.remove("dragging");
                document.body.classList.remove("dv-col-resizing");
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onUp);
                window.removeEventListener("pointercancel", onUp);
                renderSubbar();
              };
              window.addEventListener("pointermove", onMove);
              window.addEventListener("pointerup", onUp);
              window.addEventListener("pointercancel", onUp);
            },
          });
          return el("th", thAttrs, [
            el("div", { className: "dv-sheet-col-header" }, [
              el("span", { textContent: letter }),
              sub ? el("span", { className: "dv-sheet-col-sub", textContent: sub }) : null,
            ]),
            handle,
          ]);
        }),
      ]),
    ];
    if (showFilterRow) {
      headRows.push(el("tr", { className: "dv-col-filter-row" }, [
        el("th", { className: "dv-row-idx", textContent: "⛃" }),
        ...Array.from({ length: maxCols }, (_, i) => {
          const colKey = String(i);
          const curVal = m.sheetColFilters[colKey] || "";
          const inp = el("input", {
            className: "dv-col-filter-input",
            type: "text",
            value: curVal,
            placeholder: tr.sheetColFilterPlaceholder(sheetColLetter(i)),
            "data-dv-focus-key": `sheet-col-${colKey}`,
            onInput: (ev) => {
              const v = ev.target.value;
              if (v) m.sheetColFilters[colKey] = v;
              else delete m.sheetColFilters[colKey];
              scheduleSheetReload();
            },
            onKeydown: (ev) => {
              if (ev.key === "Enter") flushSheetReload();
            },
          });
          return el("th", {}, [
            el("div", { className: "dv-col-filter-cell" }, [
              inp,
              curVal ? el("button", {
                className: "dv-col-filter-clear",
                title: tr.sheetClearBtn,
                textContent: "✕",
                onClick: () => {
                  delete m.sheetColFilters[colKey];
                  flushSheetReload();
                },
              }) : null,
            ]),
          ]);
        }),
      ]));
    }
    const thead = el("thead", {}, headRows);
    const off = doc.rowOffset || 0;
    const rowNumbers = Array.isArray(doc.rowNumbers) ? doc.rowNumbers : [];
    const globalNeedle = String(doc.activeQuery || "").trim();
    const tbodyRows = rows.length
      ? rows.map((row, rIdx) => {
        const realRowNum = String(rowNumbers[rIdx] ?? (off + rIdx + 1));
        const savedH = Number(m.sheetRowHeights[realRowNum]) || 0;
        const rowAttrs = savedH > 0 ? { style: `height:${savedH}px;` } : {};
        const rHandle = el("div", {
          className: "dv-row-resizer",
          title: tr.sheetRowResizeHint,
          onDblclick: (ev) => {
            ev.stopPropagation();
            delete m.sheetRowHeights[realRowNum];
            renderSubbar();
            renderViewport();
          },
          onPointerdown: (ev) => {
            if (ev.button !== 0) return;
            ev.stopPropagation();
            ev.preventDefault();
            const trEl = rHandle.closest("tr");
            const startY = ev.clientY;
            const startH = trEl ? trEl.getBoundingClientRect().height : 28;
            rHandle.classList.add("dragging");
            document.body.classList.add("dv-row-resizing");
            const onMove = (me) => {
              const h = Math.max(22, Math.min(400, Math.round(startH + (me.clientY - startY))));
              m.sheetRowHeights[realRowNum] = h;
              if (trEl) trEl.style.height = `${h}px`;
            };
            const onUp = () => {
              rHandle.classList.remove("dragging");
              document.body.classList.remove("dv-row-resizing");
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
              window.removeEventListener("pointercancel", onUp);
              renderSubbar();
            };
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
            window.addEventListener("pointercancel", onUp);
          },
        });
        return el("tr", rowAttrs, [
          el("td", { className: "dv-row-idx" }, [document.createTextNode(realRowNum), rHandle]),
          ...Array.from({ length: maxCols }, (_, cIdx) => {
            const savedW = Number(m.sheetColWidths[String(cIdx)]) || 0;
            const tdAttrs = { title: String(row[cIdx] ?? "") };
            if (savedW > 0) tdAttrs.style = `width:${savedW}px;min-width:${savedW}px;max-width:${savedW}px;`;
            const td = el("td", tdAttrs);
            const colNeedle = String(activeFilters[String(cIdx)] || m.sheetColFilters[String(cIdx)] || "").trim();
            appendHighlightedText(td, row[cIdx] ?? "", [globalNeedle, colNeedle]);
            return td;
          }),
        ]);
      })
      : [el("tr", {}, [
        el("td", {
          className: "dv-sheet-empty-cell",
          colspan: String(maxCols + 1),
        }, [
          el("div", { className: "dv-sheet-empty-box" }, [
            el("div", { textContent: doc.emptyHint || (totalRows > 0 ? tr.sheetNoMatch(totalRows) : tr.sheetEmpty) }),
            hasAnySheetFilter() ? el("button", {
              className: "dv-btn dv-btn-sm dv-btn-primary",
              textContent: tr.sheetClearAllFilters,
              onClick: clearAllSheetFiltersAndReload,
            }) : null,
          ]),
        ]),
      ])];
    const tbody = el("tbody", {}, tbodyRows);
    const wrapNodes = [];
    if (doc.scanTruncated) wrapNodes.push(el("div", { className: "dv-note-warn", textContent: tr.sheetScanTruncated }));
    const tblEl = el("table", { className: "dv-sheet-table", style: `--dv-sheet-zoom:${m.sheetZoom || 1};` }, [thead, tbody]);
    wrapNodes.push(el("div", { className: "dv-sheet-wrap" }, [tblEl]));
    const sheetFooter = buildPartialPreviewFooter(doc);
    if (sheetFooter) wrapNodes.push(sheetFooter);
    viewportEl.replaceChildren(...wrapNodes);
    return;
  }

  if (doc.kind === "markdown") {
    if (m.mdMode === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mdEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const article = el("article", { className: "dv-paper dv-md-body" });
    if (doc.truncated) article.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    const rawHtml = parseMarkdownOffline(doc.source || "");
    const { fragment, mermaidBlocks, headings } = sanitizeMarkdownHtml(rawHtml);
    if (fragment.childNodes.length) article.append(fragment);
    else article.append(el("div", { className: "dv-empty-small", textContent: tr.mdEmpty }));
    article.addEventListener("click", (ev) => {
      const a = ev.target && typeof ev.target.closest == "function" ? ev.target.closest("a[data-dv-md-anchor]") : null;
      if (!a) return;
      ev.preventDefault();
      const rawAnchor = a.getAttribute("data-dv-md-anchor") || "";
      let decoded = rawAnchor;
      try { decoded = decodeURIComponent(rawAnchor); } catch {}
      const wanted = new Set([rawAnchor.toLowerCase(), decoded.toLowerCase(), slugifyMdHeading(decoded)]);
      const candidates = article.querySelectorAll("[data-dv-md-slug]");
      for (const h of candidates) {
        const slug = String(h.getAttribute("data-dv-md-slug") || "").toLowerCase();
        if (wanted.has(slug)) {
          h.scrollIntoView({ block: "start", behavior: "smooth" });
          break;
        }
      }
    });
    const mdFooter = buildPartialPreviewFooter(doc);
    if (mdFooter) article.append(mdFooter);
    if (headings.length !== m.mdOutlineCount) {
      m.mdOutlineCount = headings.length;
      renderSubbar();
    }
    if (m.mdOutlineOpen && headings.length >= 2) {
      const panel = el("aside", { className: "dv-docx-outline" }, [
        el("div", { className: "dv-tex-outline-title", textContent: `${tr.mdOutlineToggle} (${headings.length})` }),
        ...headings.map((item) => el("button", {
          type: "button",
          className: "dv-tex-outline-item",
          style: `padding-left:${6 + Math.max(0, item.level - 1) * 12}px`,
          onClick: () => {
            const target = article.querySelector(`#${typeof CSS < "u" && CSS.escape ? CSS.escape(item.id) : item.id}`);
            if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
          },
        }, [
          el("span", { style: "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", textContent: item.title, title: item.title }),
        ])),
      ]);
      viewportEl.replaceChildren(el("div", { className: "dv-docx-layout" }, [panel, article]));
    } else {
      viewportEl.replaceChildren(article);
    }
    if (mermaidBlocks.length) {
      const seq = ++m.mmdRenderSeq;
      for (const blk of mermaidBlocks) {
        const container = article.querySelector(`[data-dv-mmd-idx="${blk.idx}"]`);
        if (!container) continue;
        renderMermaidSvg(blk.code, "light").then((res) => {
          if (seq !== m.mmdRenderSeq) return;
          if (res.ok && res.svgNode) {
            container.replaceChildren(res.svgNode);
          } else {
            const msg = res.missingLib ? tr.mmdMissingLib : tr.mmdSyntaxError(res.error || "");
            container.replaceChildren(el("div", { className: "dv-md-mermaid-fallback" }, [
              el("div", { className: "dv-note-warn", textContent: msg }),
              el("pre", { className: "dv-plain-pre", textContent: blk.code }),
            ]));
          }
        });
      }
    }
    return;
  }

  if (doc.kind === "html") {
    if (m.htmlMode === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.htmlEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const stage = el("div", { className: `dv-html-stage${m.htmlBg === "dark" ? " dark" : ""}` });
    if (doc.truncated) stage.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    const scrollWrap = el("div", { className: "dv-html-scroll" });
    const frame = document.createElement("iframe");
    frame.className = "dv-html-frame";
    // Strictly allow-scripts without allow-same-origin, plus offline CSP inside srcdoc.
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.srcdoc = buildSandboxedHtmlSrcdoc(doc.source || "", m.htmlBg);
    scrollWrap.append(frame);
    stage.append(scrollWrap);
    const htmlFooter = buildPartialPreviewFooter(doc);
    if (htmlFooter) stage.append(htmlFooter);
    viewportEl.replaceChildren(stage);
    applyHtmlZoomLive();
    return;
  }

  if (doc.kind === "mermaid") {
    if (m.mmdMode === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mmdEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const seq = ++m.mmdRenderSeq;
    const holder = el("div", { className: `dv-mmd-stage-svg${m.mmdZoom === "fit" ? " fit" : ""}` }, [
      el("div", { className: "dv-empty-small", textContent: tr.mmdRendering }),
    ]);
    const stage = el("div", { className: `dv-img-stage dv-img-bg-${m.mmdBg}` }, [holder]);
    attachStageDragPan(stage);
    viewportEl.replaceChildren(...[
      doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
      stage,
      buildPartialPreviewFooter(doc),
    ].filter(Boolean));
    renderMermaidSvg(doc.source || "", m.mmdBg === "dark" ? "dark" : "light").then((res) => {
      if (seq !== m.mmdRenderSeq) return;
      if (res.ok && res.svgNode) {
        holder.replaceChildren(res.svgNode);
        applyMmdZoom();
        if (typeof stage._dvSyncPannable == "function") stage._dvSyncPannable();
      } else {
        const msg = res.missingLib ? tr.mmdMissingLib : tr.mmdSyntaxError(res.error || "");
        viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
          el("div", { className: "dv-note-warn", textContent: msg }),
          el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mmdEmpty }),
          buildPartialPreviewFooter(doc),
        ].filter(Boolean)));
      }
    });
    return;
  }

  if (doc.kind === "pptx") {
    const slides = Array.isArray(doc.slides) ? doc.slides : [];
    if (!slides.length) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: tr.pptEmpty })]));
      return;
    }
    const shown = m.pptxMode === "all" ? slides : [slides[Math.min(m.pptxSlideIdx, slides.length - 1)]];
    const cards = shown.map((slide) => {
      const card = el("section", { className: "dv-slide-card", "data-dv-slide": String(slide.index) }, [
        el("div", { className: "dv-slide-head" }, [
          el("span", { className: "dv-badge dv-badge-pptx", textContent: `P${slide.index}` }),
          el("h2", { className: "dv-slide-title", textContent: slide.title || tr.slideFallback(slide.index) }),
        ]),
      ]);
      for (const txt of slide.texts || []) card.append(el("p", { className: "dv-slide-text", textContent: txt }));
      for (const tbl of slide.tables || []) {
        card.append(el("table", { className: "dv-docx-table" }, [
          el("tbody", {}, tbl.map((row) => el("tr", {}, row.map((cell) => el("td", { textContent: cell }))))),
        ]));
      }
      for (const img of slide.images || []) {
        if (SAFE_DATA_IMG_RE.test(img.src || "")) {
          card.append(el("img", { className: "dv-slide-img", src: img.src, alt: img.name || "" }));
        }
      }
      if (slide.notes) {
        card.append(el("div", { className: "dv-slide-notes" }, [
          el("strong", { textContent: tr.slideNotesLabel }),
          el("span", { textContent: slide.notes }),
        ]));
      }
      return card;
    });
    const z = Math.max(0.5, Math.min(2.5, Number(m.pptxZoom) || 1));
    const aspect = Number(doc.slideAspect) > 0 ? Number(doc.slideAspect) : 0;
    const stackStyle = aspect ? `--dv-ppt-zoom:${z};--dv-slide-aspect:${aspect};` : `--dv-ppt-zoom:${z};`;
    const stack = el("div", { className: "dv-pdf-stack dv-ppt-stack", style: stackStyle }, cards);
    const pptFooter = buildPartialPreviewFooter(doc);
    if (pptFooter) stack.append(pptFooter);
    viewportEl.replaceChildren(stack);
    return;
  }

  if (doc.kind === "json") {
    const parsedInfo = getParsedJsonDoc(doc);
    if (!doc.valid || !parsedInfo.valid) {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.parseError ? el("div", { className: "dv-note-warn", textContent: tr.jsonInvalidWarn(doc.parseError) }) : null,
        doc.truncated && !doc.partialPreview ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.jsonEmpty }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    if (m.jsonMode === "raw" || m.jsonMode === "pretty") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: m.jsonMode === "pretty" ? (doc.pretty || doc.source || tr.jsonEmpty) : (doc.source || tr.jsonEmpty) }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      return;
    }
    const tree = buildJsonTreeEl(parsedInfo.obj, {
      search: m.jsonSearch,
      collapsedSet: m.jsonCollapsed,
      onToggle: (p) => {
        if (m.jsonCollapsed.has(p)) m.jsonCollapsed.delete(p);
        else m.jsonCollapsed.add(p);
        renderViewport();
      },
    });
    const wrap = [doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null, tree, buildPartialPreviewFooter(doc)].filter(Boolean);
    viewportEl.replaceChildren(...wrap);
    return;
  }

  if (doc.kind === "jsonl") {
    const records = Array.isArray(doc.records) ? doc.records : [];
    const wrapNodes = [];
    if (doc.scanTruncated) wrapNodes.push(el("div", { className: "dv-note-warn", textContent: tr.jsonlScanTruncated }));
    if (!records.length) {
      wrapNodes.push(el("div", { className: "dv-empty" }, [
        el("div", { className: "dv-empty-title", textContent: doc.emptyHint || (doc.totalLines ? tr.jsonlNoMatch(doc.totalLines) : tr.jsonlEmpty) }),
      ]));
      viewportEl.replaceChildren(...wrapNodes);
      return;
    }
    if (m.jsonlMode === "source") {
      wrapNodes.push(el("div", { className: "dv-paper dv-text-paper" }, [
        el("pre", { className: "dv-plain-pre", textContent: records.map((r) => `${r.line}: ${r.raw}`).join("\n") }),
        buildPartialPreviewFooter(doc),
      ].filter(Boolean)));
      viewportEl.replaceChildren(...wrapNodes);
      return;
    }
    if (m.jsonlMode === "table") {
      const cols = Array.isArray(doc.columns) ? doc.columns : [];
      const effCols = cols.length ? cols : ["value"];
      const thead = el("thead", {}, [
        el("tr", {}, [
          el("th", { className: "dv-row-idx", textContent: "#" }),
          ...effCols.map((c) => el("th", { textContent: c })),
        ]),
      ]);
      const tbody = el("tbody", {}, records.map((rec) => {
        if (!rec.valid) {
          return el("tr", { className: "dv-jsonl-bad-row" }, [
            el("td", { className: "dv-row-idx", textContent: String(rec.line) }),
            el("td", { colspan: String(effCols.length), textContent: `⚠ ${rec.error} — ${rec.raw}` }),
          ]);
        }
        const p = rec.parsed;
        return el("tr", {}, [
          el("td", { className: "dv-row-idx", textContent: String(rec.line) }),
          ...effCols.map((c) => {
            const val = p && typeof p === "object" && !Array.isArray(p) ? p[c] : (c === "value" ? p : "");
            const txt = val === undefined ? "" : (typeof val === "object" && val !== null ? formatJsonInlineSummary(val) : String(val));
            const td = el("td", { title: txt });
            if (doc.activeQuery) appendHighlightedText(td, txt, [doc.activeQuery]);
            else td.textContent = txt;
            return td;
          }),
        ]);
      }));
      const tblEl = el("table", { className: "dv-sheet-table", style: `--dv-sheet-zoom:${m.sheetZoom || 1};` }, [thead, tbody]);
      wrapNodes.push(el("div", { className: "dv-sheet-wrap" }, [tblEl]));
      const jlTblFooter = buildPartialPreviewFooter(doc);
      if (jlTblFooter) wrapNodes.push(jlTblFooter);
      viewportEl.replaceChildren(...wrapNodes);
      return;
    }
    // Card view (default)
    const list = el("div", { className: "dv-jsonl-list" }, records.map((rec) => {
      const isOpen = m.jsonlExpanded.has(rec.line);
      const head = el("div", {
        className: "dv-jsonl-card-head",
        onClick: () => {
          if (m.jsonlExpanded.has(rec.line)) m.jsonlExpanded.delete(rec.line);
          else m.jsonlExpanded.add(rec.line);
          renderViewport();
        },
      }, [
        el("span", { className: "dv-json-toggle", textContent: isOpen ? "▾" : "▸" }),
        el("span", { className: "dv-jsonl-line-no", textContent: tr.jsonlLineLabel(rec.line) }),
        el("span", {
          className: `dv-role-badge ${rec.valid ? "dv-role-out" : "dv-role-read"}`,
          textContent: rec.valid ? tr.jsonlValid : tr.jsonlInvalid,
        }),
        (() => {
          const pv = el("span", { className: "dv-jsonl-preview", title: rec.raw });
          const txt = rec.valid ? formatJsonInlineSummary(rec.parsed) : `${rec.error} — ${rec.raw}`;
          if (doc.activeQuery) appendHighlightedText(pv, txt, [doc.activeQuery]);
          else pv.textContent = txt;
          return pv;
        })(),
      ]);
      const children = [head];
      if (isOpen || !rec.valid) {
        if (!rec.valid) {
          children.push(el("div", { className: "dv-jsonl-card-body" }, [
            el("div", { className: "dv-note-warn", textContent: rec.error }),
            el("pre", { className: "dv-plain-pre", textContent: rec.raw }),
          ]));
        } else {
          const tree = buildJsonTreeEl(rec.parsed, {
            search: doc.activeQuery || "",
            maxNodes: 800,
          });
          children.push(el("div", { className: "dv-jsonl-card-body" }, [tree]));
        }
      }
      return el("div", { className: `dv-jsonl-card${rec.valid ? "" : " invalid"}` }, children);
    }));
    wrapNodes.push(list);
    const jlCardFooter = buildPartialPreviewFooter(doc);
    if (jlCardFooter) wrapNodes.push(jlCardFooter);
    viewportEl.replaceChildren(...wrapNodes);
    return;
  }

  if (doc.kind === "latex") {
    const src = String(doc.source || "");
    if (!src) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: tr.texEmpty })]));
      return;
    }
    const outline = Array.isArray(doc.outline) ? doc.outline : [];
    const lines = src.replace(/\r\n/g, "\n").split("\n");
    const codeWrap = el("div", { className: "dv-tex-code-wrap" });
    if (doc.truncated) codeWrap.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    const maxRenderLines = 8000;
    const renderCount = Math.min(lines.length, maxRenderLines);
    for (let i = 0; i < renderCount; i++) {
      const ln = i + 1;
      const codeCell = el("span", { className: "dv-tex-code" });
      if (m.texMode === "highlight") appendLatexHighlightedLine(codeCell, lines[i]);
      else codeCell.textContent = lines[i] || " ";
      codeWrap.append(el("div", {
        className: `dv-tex-line${m.texHighlightLine === ln ? " highlight" : ""}`,
        "data-dv-tex-line": String(ln),
      }, [
        el("span", { className: "dv-tex-ln", textContent: String(ln) }),
        codeCell,
      ]));
    }
    if (lines.length > maxRenderLines) {
      codeWrap.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    }
    const texFooter = buildPartialPreviewFooter(doc);
    if (texFooter) codeWrap.append(texFooter);
    const layoutChildren = [];
    if (m.texOutlineOpen) {
      const panel = el("aside", { className: "dv-tex-outline" }, [
        el("div", { className: "dv-tex-outline-title", textContent: `${tr.texOutline} (${outline.length})` }),
        ...(outline.length ? outline.map((item) => el("button", {
          className: "dv-tex-outline-item",
          style: `padding-left:${6 + Math.max(0, (item.level || 1) - 1) * 12}px`,
          onClick: () => {
            m.texHighlightLine = item.line;
            for (const row of codeWrap.querySelectorAll(".dv-tex-line.highlight")) row.classList.remove("highlight");
            const target = codeWrap.querySelector(`[data-dv-tex-line="${item.line}"]`);
            if (target) {
              target.classList.add("highlight");
              target.scrollIntoView({ block: "center", behavior: "smooth" });
            }
          },
        }, [
          el("span", { style: "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", textContent: item.title, title: item.title }),
          el("span", { className: "dv-tex-outline-ln", textContent: `L${item.line}` }),
        ])) : [el("div", { className: "dv-empty-small", textContent: tr.texNoOutline })]),
      ]);
      layoutChildren.push(panel);
    }
    layoutChildren.push(codeWrap);
    viewportEl.replaceChildren(el("div", { className: "dv-tex-layout" }, layoutChildren));
    return;
  }

  if (doc.kind === "office_fallback") {
    const ext = String(doc.originalExt || doc.ext || "").toUpperCase();
    const title = (doc.reason === "no_converter" || doc.reason === "no_soffice") ? tr.fallbackTitleNoSoffice(ext) : tr.fallbackTitleFailed(ext);
    const actions = [];
    if (doc.path) {
      actions.push(
        el("button", {
          className: "dv-btn dv-btn-primary",
          textContent: tr.openSystemBtn,
          onClick: () => openInSystem("open"),
        }),
        el("button", {
          className: "dv-btn",
          textContent: tr.revealBtn,
          onClick: () => openInSystem("reveal"),
        }),
      );
    }
    viewportEl.replaceChildren(el("div", { className: "dv-fallback-card" }, [
      el("span", { className: extBadgeClass(doc.ext), textContent: ext }),
      el("div", { className: "dv-fallback-title", textContent: title }),
      el("div", { className: "dv-fallback-msg", textContent: doc.message || "" }),
      el("div", { className: "dv-fallback-meta", textContent: tr.fallbackMeta(doc.sizeText || "", doc.mtime || "") }),
      el("div", { className: "dv-fallback-actions" }, actions),
    ]));
    return;
  }
}

function getMmdBaseWidth(svg) {
  if (!svg) return 600;
  const cached = Number(svg.dataset.dvBaseW);
  if (Number.isFinite(cached) && cached > 0) return cached;
  let baseW = 0;
  const vb = svg.getAttribute("viewBox");
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && parts[2] > 0) baseW = parts[2];
  }
  if (!baseW) {
    const rect = svg.getBoundingClientRect();
    baseW = rect.width || 600;
  }
  svg.dataset.dvBaseW = String(baseW);
  return baseW;
}

function applyMmdZoom() {
  const tr = T();
  const holder = viewportEl.querySelector(".dv-mmd-stage-svg");
  const svg = holder ? holder.querySelector("svg") : null;
  if (holder && svg) {
    if (m.mmdZoom === "fit") {
      holder.classList.add("fit");
      svg.style.width = "";
      svg.style.height = "";
    } else {
      holder.classList.remove("fit");
      const z = Math.max(0.25, Math.min(5, Number(m.mmdZoom) || 1));
      const baseW = getMmdBaseWidth(svg);
      svg.style.width = `${Math.round(baseW * z)}px`;
      svg.style.height = "auto";
    }
  }
  const label = document.getElementById("dv-mmd-zoom-label");
  if (label) label.textContent = m.mmdZoom === "fit" ? tr.fitWindow : `${Math.round((Number(m.mmdZoom) || 1) * 100)}%`;
  const sel = document.getElementById("dv-mmd-zoom-sel");
  if (sel) {
    const match = Array.from(sel.options).find((o) => o.value === String(m.mmdZoom));
    if (match) sel.value = match.value;
  }
  const mmdStage = viewportEl.querySelector(".dv-img-stage");
  if (mmdStage && typeof mmdStage._dvSyncPannable == "function") mmdStage._dvSyncPannable();
}

function attachStageDragPan(stage) {
  if (!stage) return;
  const syncPannable = () => {
    const canPan = stage.scrollWidth > stage.clientWidth + 2 || stage.scrollHeight > stage.clientHeight + 2;
    stage.classList.toggle("dv-pannable", canPan);
  };
  stage._dvSyncPannable = syncPannable;
  stage.addEventListener("pointerenter", syncPannable);
  let active = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let startSL = 0;
  let startST = 0;
  stage.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    if (!(stage.scrollWidth > stage.clientWidth + 2 || stage.scrollHeight > stage.clientHeight + 2)) return;
    active = true;
    moved = false;
    startX = ev.clientX;
    startY = ev.clientY;
    startSL = stage.scrollLeft;
    startST = stage.scrollTop;
  });
  stage.addEventListener("pointermove", (ev) => {
    if (!active) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 4) {
      moved = true;
      stage.classList.add("dv-panning");
      try { stage.setPointerCapture(ev.pointerId); } catch {}
    }
    if (moved) {
      stage.scrollLeft = startSL - dx;
      stage.scrollTop = startST - dy;
      ev.preventDefault();
    }
  });
  const endPan = (ev) => {
    if (!active) return;
    active = false;
    if (moved) {
      moved = false;
      stage.classList.remove("dv-panning");
      try { stage.releasePointerCapture(ev.pointerId); } catch {}
    }
  };
  stage.addEventListener("pointerup", endPan);
  stage.addEventListener("pointercancel", endPan);
}

function applyImgRotationLive() {
  const img = viewportEl.querySelector(".dv-img-view");
  const rotBox = viewportEl.querySelector(".dv-img-rot-box");
  const deg = ((Number(m.imgRotate) || 0) % 360 + 360) % 360;
  if (img) {
    img.style.transform = deg ? `rotate(${deg}deg)` : "";
    if (rotBox) {
      if (deg % 180 !== 0) {
        const w = img.offsetWidth || img.getBoundingClientRect().width || 0;
        const h = img.offsetHeight || img.getBoundingClientRect().height || 0;
        if (w > 0 && h > 0) {
          rotBox.style.width = `${Math.round(h)}px`;
          rotBox.style.height = `${Math.round(w)}px`;
        }
      } else {
        rotBox.style.width = "";
        rotBox.style.height = "";
      }
    }
  }
  const rotBtn = document.getElementById("dv-img-rot-btn");
  if (rotBtn) {
    rotBtn.textContent = T().imgRotateLabel(deg);
    rotBtn.classList.toggle("dv-btn-accent", deg !== 0);
  }
  const stage = viewportEl.querySelector(".dv-img-stage");
  if (stage && typeof stage._dvSyncPannable == "function") stage._dvSyncPannable();
}

function applyImgZoomLive() {
  const img = viewportEl.querySelector(".dv-img-view");
  const tr = T();
  if (img) {
    if (m.imgZoom === "fit") {
      img.classList.add("fit");
      img.style.width = "";
    } else {
      img.classList.remove("fit");
      const w = m.imgNaturalSize.w || img.naturalWidth || 0;
      const z = Math.max(0.15, Math.min(8, Number(m.imgZoom) || 1));
      if (w > 0) img.style.width = `${Math.round(w * z)}px`;
    }
  }
  const label = document.getElementById("dv-img-zoom-label");
  if (label) label.textContent = m.imgZoom === "fit" ? tr.fitWindow : `${Math.round(Number(m.imgZoom) * 100)}%`;
  const sel = document.getElementById("dv-img-zoom-sel");
  if (sel) {
    const hasOpt = Array.from(sel.options).some((o) => o.value === String(m.imgZoom));
    if (hasOpt) sel.value = String(m.imgZoom);
  }
  applyImgRotationLive();
}

function applyHtmlZoomLive(prevZoom, anchor = null) {
  const frame = viewportEl.querySelector(".dv-html-frame");
  const z = Math.max(0.25, Math.min(4, Number(m.htmlZoom) || 1));
  if (frame) {
    if (Math.abs(z - 1) < 0.001) {
      frame.style.transform = "";
      frame.style.width = "100%";
      frame.style.height = "100%";
    } else {
      frame.style.transform = `scale(${z})`;
      frame.style.transformOrigin = "top left";
      frame.style.width = `${(100 / z).toFixed(3)}%`;
      frame.style.height = `${(100 / z).toFixed(3)}%`;
    }
    const z1 = Number(prevZoom) || z;
    if (frame.contentWindow && Math.abs(z - z1) > 0.0001) {
      let fx = 0.5;
      let fy = 0.5;
      let isCursor = false;
      if (anchor) {
        isCursor = anchor.isCursor !== false;
        if (typeof anchor.fx == "number" && typeof anchor.fy == "number") {
          fx = Math.max(0, Math.min(1, anchor.fx));
          fy = Math.max(0, Math.min(1, anchor.fy));
        } else if (typeof anchor.clientX == "number" && typeof anchor.clientY == "number") {
          const fr = frame.getBoundingClientRect();
          if (fr.width > 0 && fr.height > 0) {
            fx = Math.max(0, Math.min(1, (anchor.clientX - fr.left) / fr.width));
            fy = Math.max(0, Math.min(1, (anchor.clientY - fr.top) / fr.height));
          }
        }
      }
      try {
        frame.contentWindow.postMessage({ type: "dv-html-did-zoom", z1, z2: z, fx, fy, isCursor }, "*");
      } catch {}
    }
  }
  const label = document.getElementById("dv-html-zoom-label");
  if (label) label.textContent = `${Math.round(z * 100)}%`;
  const sel = document.getElementById("dv-html-zoom-sel");
  if (sel) {
    const match = Array.from(sel.options).find((o) => Math.abs(Number(o.value) - z) < 0.01);
    if (match) sel.value = match.value;
  }
}

function applyPptZoomLive() {
  const z = Math.max(0.5, Math.min(2.5, Number(m.pptxZoom) || 1));
  const stack = viewportEl.querySelector(".dv-ppt-stack");
  if (stack) stack.style.setProperty("--dv-ppt-zoom", String(z));
  const label = document.getElementById("dv-ppt-zoom-label");
  if (label) label.textContent = `${Math.round(z * 100)}%`;
}

function applySheetZoomLive() {
  const z = Math.max(0.5, Math.min(2.5, Number(m.sheetZoom) || 1));
  const tbl = viewportEl.querySelector(".dv-sheet-table");
  if (tbl) tbl.style.setProperty("--dv-sheet-zoom", String(z));
  const label = document.getElementById("dv-sheet-zoom-label");
  if (label) label.textContent = `${Math.round(z * 100)}%`;
}

function applyDocZoomLive() {
  const z = Math.max(0.5, Math.min(2.5, Number(m.docZoom) || 1));
  viewportEl.style.setProperty("--dv-doc-zoom", String(z));
}

function pickNearestByY(nodes, ay) {
  let best = null;
  let bestDist = Infinity;
  for (const node of nodes || []) {
    const r = node.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (ay >= r.top && ay <= r.bottom) return node;
    const dist = Math.min(Math.abs(ay - r.top), Math.abs(ay - r.bottom));
    if (dist < bestDist) {
      bestDist = dist;
      best = node;
    }
  }
  return best;
}

function getZoomBaseScroller() {
  const doc = m.doc;
  if (!doc) return viewportEl;
  if ((doc.kind === "image" && m.imgView === "preview") || (doc.kind === "mermaid" && m.mmdMode === "preview")) {
    return viewportEl.querySelector(".dv-img-stage") || viewportEl;
  }
  if (doc.kind === "spreadsheet" || (doc.kind === "jsonl" && m.jsonlMode === "table")) {
    return viewportEl.querySelector(".dv-sheet-wrap") || viewportEl;
  }
  if (doc.kind === "latex") {
    return viewportEl.querySelector(".dv-tex-code-wrap") || viewportEl;
  }
  return viewportEl;
}

function getZoomContext(ax, ay) {
  const doc = m.doc;
  if (!doc) return { scroller: viewportEl, targetEl: null };
  if (doc.kind === "pdf" && m.pdfMode !== "text") {
    const targetEl = m.pdfMode === "batch"
      ? pickNearestByY(viewportEl.querySelectorAll(".dv-pdf-page-slot"), ay)
      : viewportEl.querySelector(".dv-pdf-single-img");
    return { scroller: viewportEl, targetEl };
  }
  if (doc.kind === "image" && m.imgView === "preview") {
    return {
      scroller: viewportEl.querySelector(".dv-img-stage") || viewportEl,
      targetEl: viewportEl.querySelector(".dv-img-view"),
    };
  }
  if (doc.kind === "mermaid" && m.mmdMode === "preview") {
    return {
      scroller: viewportEl.querySelector(".dv-img-stage") || viewportEl,
      targetEl: viewportEl.querySelector(".dv-mmd-stage-svg svg") || viewportEl.querySelector(".dv-mmd-stage-svg"),
    };
  }
  if (doc.kind === "spreadsheet" || (doc.kind === "jsonl" && m.jsonlMode === "table")) {
    return {
      scroller: viewportEl.querySelector(".dv-sheet-wrap") || viewportEl,
      targetEl: viewportEl.querySelector(".dv-sheet-table"),
    };
  }
  if (doc.kind === "pptx") {
    return {
      scroller: viewportEl,
      targetEl: pickNearestByY(viewportEl.querySelectorAll(".dv-slide-card"), ay),
    };
  }
  if (doc.kind === "latex") {
    const codeWrap = viewportEl.querySelector(".dv-tex-code-wrap");
    if (codeWrap) {
      const cr = codeWrap.getBoundingClientRect();
      if (ax >= cr.left && ax <= cr.right && ay >= cr.top && ay <= cr.bottom) {
        return {
          scroller: codeWrap,
          targetEl: pickNearestByY(codeWrap.querySelectorAll(".dv-tex-line"), ay) || codeWrap,
        };
      }
    }
    return { scroller: codeWrap || viewportEl, targetEl: codeWrap || viewportEl.querySelector(".dv-paper") };
  }
  return {
    scroller: viewportEl,
    targetEl: pickNearestByY(viewportEl.querySelectorAll(".dv-jsonl-card"), ay) || viewportEl.querySelector(".dv-paper, .dv-json-tree"),
  };
}

let zoomGestureLock = { ts: 0, clientX: 0, clientY: 0, targetEl: null, u: 0, v: 0, effAx: 0, effAy: 0 };

function runAnchoredZoom(anchor, mutateFn) {
  const baseScroller = getZoomBaseScroller();
  const isCursor = !!(anchor && anchor.isCursor !== false && typeof anchor.clientX == "number" && typeof anchor.clientY == "number");
  let ax;
  let ay;
  if (isCursor) {
    ax = anchor.clientX;
    ay = anchor.clientY;
  } else {
    const sr = baseScroller.getBoundingClientRect();
    ax = sr.left + sr.width / 2;
    ay = sr.top + sr.height / 2;
  }
  const { scroller, targetEl } = getZoomContext(ax, ay);
  if (!scroller || !targetEl) {
    mutateFn();
    return;
  }
  const r0 = targetEl.getBoundingClientRect();
  if (r0.width <= 0 || r0.height <= 0) {
    mutateFn();
    return;
  }
  let effAx = Math.max(r0.left, Math.min(r0.right, ax));
  let effAy = Math.max(r0.top, Math.min(r0.bottom, ay));
  let u = (effAx - r0.left) / r0.width;
  let v = (effAy - r0.top) / r0.height;

  const now = Date.now();
  if (
    isCursor &&
    now - zoomGestureLock.ts < 240 &&
    zoomGestureLock.targetEl === targetEl &&
    Math.hypot(ax - zoomGestureLock.clientX, ay - zoomGestureLock.clientY) <= 3
  ) {
    if (scroller.scrollWidth > scroller.clientWidth + 1) {
      u = zoomGestureLock.u;
      effAx = zoomGestureLock.effAx;
    }
    if (scroller.scrollHeight > scroller.clientHeight + 1) {
      v = zoomGestureLock.v;
      effAy = zoomGestureLock.effAy;
    }
  }

  mutateFn();

  const r1 = targetEl.getBoundingClientRect();
  if (r1.width > 0 && r1.height > 0) {
    const dx = (r1.left + u * r1.width) - effAx;
    const dy = (r1.top + v * r1.height) - effAy;
    if (Math.abs(dx) >= 0.5) scroller.scrollLeft += dx;
    if (Math.abs(dy) >= 0.5) scroller.scrollTop += dy;
  }
  zoomGestureLock = { ts: now, clientX: ax, clientY: ay, targetEl, u, v, effAx, effAy };
}

function stepActiveZoom(dir, factor = 1.12, anchor = null) {
  const doc = m.doc;
  if (!doc) return;
  const mult = dir > 0 ? factor : 1 / factor;
  if (doc.kind === "html" && m.htmlMode === "preview") {
    const prevZ = Number(m.htmlZoom) || 1;
    m.htmlZoom = Math.max(0.25, Math.min(4, Math.round(prevZ * mult * 100) / 100));
    applyHtmlZoomLive(prevZ, anchor);
    return;
  }
  runAnchoredZoom(anchor, () => {
    if (doc.kind === "image" && m.imgView === "preview") {
      let cur = m.imgZoom === "fit" ? 1 : Number(m.imgZoom);
      if (m.imgZoom === "fit") {
        const img = viewportEl.querySelector(".dv-img-view");
        const nw = m.imgNaturalSize.w || img?.naturalWidth || 0;
        const rw = img?.getBoundingClientRect().width || 0;
        if (nw > 0 && rw > 0) cur = rw / nw;
      }
      const next = Math.max(0.15, Math.min(8, Math.round(cur * mult * 100) / 100));
      m.imgZoom = String(next);
      applyImgZoomLive();
    } else if (doc.kind === "mermaid" && m.mmdMode === "preview") {
      const svg = viewportEl.querySelector(".dv-mmd-stage-svg svg");
      let cur = m.mmdZoom === "fit" ? 1 : (Number(m.mmdZoom) || 1);
      if (m.mmdZoom === "fit" && svg) {
        const baseW = getMmdBaseWidth(svg);
        const rw = svg.getBoundingClientRect().width || 0;
        if (baseW > 0 && rw > 0) cur = rw / baseW;
      }
      const next = Math.max(0.25, Math.min(5, Math.round(cur * mult * 100) / 100));
      m.mmdZoom = String(next);
      applyMmdZoom();
    } else if (doc.kind === "spreadsheet" || (doc.kind === "jsonl" && m.jsonlMode === "table")) {
      const cur = Number(m.sheetZoom) || 1;
      m.sheetZoom = Math.max(0.5, Math.min(2.5, Math.round(cur * mult * 100) / 100));
      applySheetZoomLive();
    } else if (doc.kind === "pptx") {
      const cur = Number(m.pptxZoom) || 1;
      m.pptxZoom = Math.max(0.5, Math.min(2.5, Math.round(cur * mult * 100) / 100));
      applyPptZoomLive();
    } else if (doc.kind === "pdf" && m.pdfMode !== "text") {
      const refW = getPdfBaseRefWidth(doc);
      let cur = Number(m.pdfZoom) || 1;
      if (m.pdfZoom === "fit") {
        const node = viewportEl.querySelector(".dv-pdf-page-slot, .dv-pdf-single-img");
        const actualW = node?.getBoundingClientRect().width || getPdfSlotWidthPx();
        cur = actualW / refW;
      }
      const next = Math.max(0.25, Math.min(5, Math.round(cur * mult * 100) / 100));
      m.pdfZoom = String(next);
      applyPdfZoomLive();
    } else {
      const cur = Number(m.docZoom) || 1;
      m.docZoom = Math.max(0.5, Math.min(2.5, Math.round(cur * mult * 100) / 100));
      applyDocZoomLive();
    }
  });
}

function resetActiveZoom() {
  const doc = m.doc;
  if (!doc) return;
  if (doc.kind === "html" && m.htmlMode === "preview") {
    const prevZ = Number(m.htmlZoom) || 1;
    m.htmlZoom = 1;
    applyHtmlZoomLive(prevZ, null);
    return;
  }
  runAnchoredZoom(null, () => {
    if (doc.kind === "image" && m.imgView === "preview") {
      m.imgZoom = "fit";
      applyImgZoomLive();
    } else if (doc.kind === "mermaid" && m.mmdMode === "preview") {
      m.mmdZoom = "fit";
      applyMmdZoom();
    } else if (doc.kind === "spreadsheet" || (doc.kind === "jsonl" && m.jsonlMode === "table")) {
      m.sheetZoom = 1;
      applySheetZoomLive();
    } else if (doc.kind === "pptx") {
      m.pptxZoom = 1;
      applyPptZoomLive();
    } else if (doc.kind === "pdf" && m.pdfMode !== "text") {
      m.pdfZoom = "fit";
      applyPdfZoomLive();
    } else {
      m.docZoom = 1;
      applyDocZoomLive();
    }
  });
}

(function initFreeZoomListeners() {
  viewportEl.addEventListener("wheel", (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || !m.doc) return;
    ev.preventDefault();
    stepActiveZoom(ev.deltaY < 0 ? 1 : -1, 1.12, {
      clientX: ev.clientX,
      clientY: ev.clientY,
      isCursor: true,
    });
  }, { passive: false });

  window.addEventListener("keydown", (ev) => {
    const doc = m.doc;
    if (!doc) return;
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === "f" || ev.key === "F")) {
      const focusKey = doc.kind === "pdf" ? "pdf-search"
        : doc.kind === "spreadsheet" ? "sheet-query"
          : doc.kind === "json" ? "json-search"
            : doc.kind === "jsonl" ? "jsonl-query" : "";
      if (focusKey) {
        if (m.chromeCollapsed) {
          m.chromeCollapsed = false;
          renderChromeToggle();
        }
        const inp = document.querySelector(`[data-dv-focus-key="${focusKey}"]`);
        if (inp) {
          ev.preventDefault();
          inp.focus();
          if (typeof inp.select == "function") inp.select();
          return;
        }
      }
    }
    if (ev.ctrlKey || ev.metaKey) {
      if (ev.key === "=" || ev.key === "+") {
        ev.preventDefault();
        stepActiveZoom(1, 1.15, null);
      } else if (ev.key === "-" || ev.key === "_") {
        ev.preventDefault();
        stepActiveZoom(-1, 1.15, null);
      } else if (ev.key === "0") {
        ev.preventDefault();
        resetActiveZoom();
      }
      return;
    }
    if (ev.key === "Escape" && document.activeElement?.dataset?.dvFocusKey) {
      const fk = document.activeElement.dataset.dvFocusKey;
      if (fk === "pdf-search") {
        ev.preventDefault();
        if (m.pdfSearchQuery) {
          m.pdfSearchQuery = "";
          if (pdfSearchDebounceTimer) {
            clearTimeout(pdfSearchDebounceTimer);
            pdfSearchDebounceTimer = null;
          }
          runPdfSearch("");
        } else {
          document.activeElement.blur();
        }
        return;
      }
      if (fk === "sheet-query") {
        ev.preventDefault();
        if (m.sheetQuery) {
          m.sheetQuery = "";
          flushSheetReload();
        } else {
          document.activeElement.blur();
        }
        return;
      }
      if (fk.startsWith("sheet-col-")) {
        ev.preventDefault();
        const ck = fk.slice("sheet-col-".length);
        if (m.sheetColFilters[ck]) {
          delete m.sheetColFilters[ck];
          flushSheetReload();
        } else {
          document.activeElement.blur();
        }
        return;
      }
      if (fk === "json-search") {
        ev.preventDefault();
        if (jsonSearchDebounceTimer) {
          clearTimeout(jsonSearchDebounceTimer);
          jsonSearchDebounceTimer = null;
        }
        if (m.jsonSearch) {
          m.jsonSearch = "";
          renderSubbar();
          renderViewport();
        } else {
          document.activeElement.blur();
        }
        return;
      }
      if (fk === "jsonl-query") {
        ev.preventDefault();
        if (m.jsonlQuery) {
          m.jsonlQuery = "";
          flushJsonlReload();
        } else {
          document.activeElement.blur();
        }
        return;
      }
    }
    if (ev.altKey) return;
    const tag = (document.activeElement?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) return;

    if (doc.kind === "pdf" && m.pdfMode !== "text") {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        goToPdfPage((doc.page || 1) - 1);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        goToPdfPage((doc.page || 1) + 1);
      } else if (m.pdfMode === "single" && ev.key === "PageUp") {
        ev.preventDefault();
        goToPdfPage((doc.page || 1) - 1);
      } else if (m.pdfMode === "single" && ev.key === "PageDown") {
        ev.preventDefault();
        goToPdfPage((doc.page || 1) + 1);
      } else if (m.pdfMode === "single" && ev.key === "Home") {
        ev.preventDefault();
        goToPdfPage(1);
      } else if (m.pdfMode === "single" && ev.key === "End") {
        ev.preventDefault();
        goToPdfPage(doc.pageCount || 1);
      }
    } else if (doc.kind === "pptx") {
      const cnt = doc.slideCount || doc.slides?.length || 1;
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        goToPptSlide(m.pptxSlideIdx);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        goToPptSlide(m.pptxSlideIdx + 2);
      } else if (m.pptxMode === "single" && ev.key === "PageUp") {
        ev.preventDefault();
        goToPptSlide(m.pptxSlideIdx);
      } else if (m.pptxMode === "single" && ev.key === "PageDown") {
        ev.preventDefault();
        goToPptSlide(m.pptxSlideIdx + 2);
      } else if (m.pptxMode === "single" && ev.key === "Home") {
        ev.preventDefault();
        goToPptSlide(1);
      } else if (m.pptxMode === "single" && ev.key === "End") {
        ev.preventDefault();
        goToPptSlide(cnt);
      }
    } else if (doc.kind === "image") {
      if ((ev.key === "r" || ev.key === "R") && m.imgView === "preview") {
        ev.preventDefault();
        m.imgRotate = (m.imgRotate + 90) % 360;
        applyImgRotationLive();
        return;
      }
      const imgs = filteredImages();
      const idx = imgs.findIndex((r) => (r.path || "").toLowerCase() === (doc.path || "").toLowerCase());
      if (imgs.length > 1 && idx >= 0) {
        if (ev.key === "ArrowLeft" && idx > 0) {
          ev.preventDefault();
          loadDocPath(imgs[idx - 1].path);
        } else if (ev.key === "ArrowRight" && idx < imgs.length - 1) {
          ev.preventDefault();
          loadDocPath(imgs[idx + 1].path);
        }
      }
    }
  });

  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || d.type !== "dv-html-zoom") return;
    const frame = viewportEl.querySelector(".dv-html-frame");
    if (!frame || ev.source !== frame.contentWindow) return;
    if (d.action === "reset") {
      resetActiveZoom();
    } else if (d.action === "step") {
      const anchor = (typeof d.fx == "number" && typeof d.fy == "number")
        ? { fx: d.fx, fy: d.fy, isCursor: true }
        : null;
      stepActiveZoom(d.dir > 0 ? 1 : -1, 1.12, anchor);
    }
  });
})();

(function initScrollPageSync() {
  let rafPending = false;
  viewportEl.addEventListener("scroll", () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (Date.now() < (m.programmaticScrollUntil || 0)) return;
      const doc = m.doc;
      if (!doc) return;
      const vpTop = viewportEl.getBoundingClientRect().top + 80;
      if (doc.kind === "pptx" && m.pptxMode === "all") {
        const items = viewportEl.querySelectorAll("[data-dv-slide]");
        if (!items.length) return;
        let hit = items[items.length - 1];
        for (const item of items) {
          if (item.getBoundingClientRect().bottom > vpTop) {
            hit = item;
            break;
          }
        }
        const idx = Number(hit.dataset.dvSlide) - 1;
        if (Number.isFinite(idx) && idx >= 0 && idx !== m.pptxSlideIdx) {
          m.pptxSlideIdx = idx;
          syncPagerDom("dv-ppt-pager", idx + 1, doc.slideCount || doc.slides?.length || 1);
        }
      } else if (doc.kind === "pdf" && m.pdfMode === "batch") {
        const items = viewportEl.querySelectorAll("[data-dv-pdf-page]");
        if (!items.length) return;
        let hit = items[items.length - 1];
        for (const item of items) {
          if (item.getBoundingClientRect().bottom > vpTop) {
            hit = item;
            break;
          }
        }
        const pg = Number(hit.dataset.dvPdfPage);
        if (Number.isFinite(pg) && pg >= 1 && pg !== doc.page) {
          doc.page = pg;
          syncPagerDom("dv-pdf-pager", pg, doc.pageCount || 1);
        }
        scheduleVisiblePdfFetch(80);
      }
    });
  }, { passive: true });
})();

function renderAll() {
  applyDocLocale();
  renderSidebar();
  renderToolbar();
  renderSubbar();
  renderBanner();
  renderChromeToggle();
  renderPdfSearchHitBar();
  renderViewport();
}

function applyHostContext(ctx) {
  if (!ctx) return;
  if (ctx.theme) hg(ctx.theme);
  if (ctx.styles?.variables) fg(ctx.styles.variables);
  if (ctx.locale && typeof ctx.locale == "string") {
    const prev = activeLang();
    m.hostLocale = ctx.locale;
    if (m.langPref === "auto" && activeLang() !== prev) renderAll();
  }
}

async function dvSync() {
  if (document.hidden || m.isFileViewer || (!ue && (!Ke || m.canAttachContext)) || m.loading || m.syncBusy) return;
  const cid = m.conversationId || m.lockedConvId || "";
  if (!cid && m.scope === "conversation") return;
  m.syncBusy = true;
  try {
    let n = null;
    if (ue) {
      const resp = await ue.fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: cid }),
      });
      if (!resp.ok) return;
      n = await resp.json();
    } else {
      n = await callTool("app_check_sync", { conversation_id: cid });
    }
    if (!n || n.ok === false) return;
    if (n.language && syncLangPref(n.language)) {
      syncTabTitle();
      renderAll();
    }
    if (m.scope !== "conversation" || !cid) return;
    const o = Number(n.transcriptMtimeMs) || 0;
    const r = Number(n.uploadMtimeMs) || 0;
    const s = n.selection;
    if (s && typeof s.ts == "number" && s.ts > m.lastSelectionTs && s.path) {
      m.lastSelectionTs = s.ts;
      if (o > 0) m.lastTranscriptMtime = o;
      if (r > 0) m.lastUploadMtime = r;
      await refreshList({ silent: true });
      const diffPath = (m.doc?.path || "").toLowerCase() !== String(s.path).toLowerCase();
      const diffPage = !!(s.page && m.doc?.kind === "pdf" && m.doc.page !== s.page);
      if (!m.doc || diffPath || diffPage) await loadDocPath(s.path, { page: s.page || 1, zoom: pdfZoomNum() });
      return;
    }
    if (m.lastTranscriptMtime === 0 && m.lastUploadMtime === 0) {
      m.lastTranscriptMtime = o;
      m.lastUploadMtime = r;
      return;
    }
    if (o !== m.lastTranscriptMtime || r !== m.lastUploadMtime) {
      m.lastTranscriptMtime = o;
      m.lastUploadMtime = r;
      const hadNoDoc = !m.doc;
      await refreshList({ silent: true });
      if (hadNoDoc && m.docs.length > 0 && !m.doc) await loadDocPath(m.docs[0].path, { page: 1, zoom: pdfZoomNum() });
    }
  } catch {} finally {
    m.syncBusy = false;
  }
}

async function bootSidecar() {
  renderAll();
  let ws = "";
  try {
    if (typeof ue.getWorkspaceUris == "function") {
      const uris = await ue.getWorkspaceUris();
      if (Array.isArray(uris) && uris.length > 0) ws = fileUriToPath(uris[0]);
    }
  } catch {}
  if (ws) m.workspace = ws;
  if (typeof ue.onWorkspaceChange == "function") {
    ue.onWorkspaceChange((uris) => {
      if (Array.isArray(uris) && uris.length > 0) {
        const nextWs = fileUriToPath(uris[0]);
        if (nextWs && nextWs !== m.workspace) {
          m.workspace = nextWs;
          refreshList();
        }
      }
    });
  }
  await loadScope(m.lockedConvId ? "conversation" : "workspace", m.lockedConvId);
  await dvSync();
  setInterval(dvSync, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) dvSync(); });
}

async function bootMcpApp() {
  Ke.ontoolinput = (ev) => {
    const file = ev?.arguments?.file;
    if (file && (file.resourceUri || file.uri)) {
      m.isFileViewer = true;
      m.sidebarOpen = false;
      m.pendingFileEntry = file;
    }
    m.loading = true;
    setStatus(T().statusPreparing);
    renderAll();
  };
  Ke.ontoolresult = (ev) => {
    const res = unwrapResult(ev);
    if (!res) {
      m.loading = false;
      setStatus(T().statusNoValidPreview, true);
      renderAll();
      return;
    }
    if (ev?.isError || res.ok === false) {
      m.loading = false;
      setStatus(res.error || T().statusOpenFailed, true);
      renderAll();
      return;
    }
    if (res.language) syncLangPref(res.language);
    if (res.isFileEntry || m.pendingFileEntry) {
      m.isFileViewer = true;
      m.sidebarOpen = false;
      if (typeof res.sidebarWidth == "number" && res.sidebarWidth >= 150) m.sidebarWidth = res.sidebarWidth;
      if (res.scope) m.scope = res.scope;
      if (res.conversationId !== void 0) m.conversationId = res.conversationId || "";
      if (Array.isArray(res.conversations)) m.conversations = res.conversations;
      if (res.workspace) m.workspace = res.workspace;
      if (Array.isArray(res.docs)) m.docs = res.docs;
      if (Array.isArray(res.recentFiles)) m.recentFiles = res.recentFiles;
      const entry = res.fileEntry || m.pendingFileEntry;
      m.pendingFileEntry = null;
      openFileEntry(entry);
      return;
    }
    m.loading = false;
    applyOpenResult(res);
    if (res.needsFullLoad && res.document?.path) {
      loadDocPath(res.document.path, { page: res.requestedPage || res.document.page || 1, zoom: pdfZoomNum() });
    }
  };
  Ke.ontoolcancelled = () => {
    m.loading = false;
    setStatus(T().statusCancelled);
    renderAll();
  };
  Ke.onhostcontextchanged = (ctx) => applyHostContext(ctx);
  renderAll();
  try {
    await Ke.connect();
    applyHostContext(Ke.getHostContext());
    const caps = Ke.getHostCapabilities();
    m.canAttachContext = !!caps?.updateModelContext;
    if (resolveConnectReady) resolveConnectReady();
    renderToolbar();
    if (!m.canAttachContext && !m.isFileViewer) {
      setInterval(dvSync, 2500);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) dvSync(); });
    }
  } catch (err) {
    if (resolveConnectReady) resolveConnectReady();
    setStatus(T().statusHostConnectFailed(err.message), true);
  }
}

if (ue) bootSidecar();
else bootMcpApp();
