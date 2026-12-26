/* Doc & Image Viewer UI (v1.5.0) — Bilingual (Auto / zh-CN / en) */
const IMAGE_EXTS = new Set(["svg", "png", "jpg", "jpeg", "webp", "gif", "bmp", "ico", "tiff", "tif"]);
const OFFICE_EXTS = new Set(["docx", "xlsx", "csv", "tsv", "pptx"]);
const MARKDOWN_EXTS = new Set(["md", "markdown"]);
const HTML_EXTS = new Set(["html", "htm"]);
const MERMAID_EXTS = new Set(["mmd", "mermaid"]);
const MARKUP_EXTS = new Set(["md", "markdown", "html", "htm", "mmd", "mermaid"]);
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
  "app_open_in_system",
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
    zoomOutTitle: "缩小",
    zoomInTitle: "放大",
    bgChecker: "棋盘透明",
    bgLight: "纯白底",
    bgDark: "深色底",
    prevImg: "◀ 上一张",
    nextImg: "下一张 ▶",
    loadingImage: "正在加载图像…",
    prevPage: "上一页",
    nextPage: "下一页",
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
    statusFileReadFail10mb: (err) => `读取文件失败（单文件直读上限 10 MB，可点击左上角「文件栏」从本地列表打开）：${err}`,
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
    zoomOutTitle: "Zoom Out",
    zoomInTitle: "Zoom In",
    bgChecker: "Checker",
    bgLight: "Light",
    bgDark: "Dark",
    prevImg: "◀ Prev",
    nextImg: "Next ▶",
    loadingImage: "Loading image…",
    prevPage: "Prev",
    nextPage: "Next",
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
    statusFileReadFail10mb: (err) => `Failed to read file (10 MB inline limit; open \"Files\" to browse locally): ${err}`,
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
  },
};

const ue = typeof window < "u" && window.sidecar && typeof window.sidecar.fetch == "function" ? window.sidecar : null;
const Ke = ue ? null : new ec({ name: "doc-viewer", version: "1.5.0" }, {});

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
  sidebarWidth: 268,
  langPref: "auto",
  hostLocale: "",
  loading: false,
  statusText: "",
  statusIsError: false,
  pdfZoom: "fit",
  pdfMode: "single",
  pdfBatchPages: [],
  pdfBatchLoading: false,
  docxMode: "rich",
  pptxMode: "single",
  pptxSlideIdx: 0,
  imgView: "preview",
  imgZoom: "fit",
  imgBg: "checker",
  imgNaturalSize: { w: 0, h: 0 },
  sheetQuery: "",
  sheetColFilters: {},
  sheetFilterOpen: false,
  sheetReqSeq: 0,
  mdMode: "rich",
  htmlMode: "preview",
  htmlBg: "light",
  mmdMode: "preview",
  mmdZoom: "fit",
  mmdBg: "light",
  mmdRenderSeq: 0,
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
}

function resetDocViewModes() {
  m.pptxSlideIdx = 0;
  m.pdfBatchPages = [];
  m.imgView = "preview";
  m.mdMode = "rich";
  m.htmlMode = "preview";
  m.mmdMode = "preview";
  m.mmdZoom = "fit";
  m.mmdRenderSeq += 1;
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

async function readHostFileResource(e) {
  const t = await Ke.readServerResource({ uri: e });
  const n = Array.isArray(t?.contents) ? t.contents[0] : null;
  if (!n) throw new Error(T().hostNoContent);
  if (typeof n.blob == "string") return { b64: n.blob, u8: b64ToBytes(n.blob) };
  if (typeof n.text == "string") {
    const o = new TextEncoder().encode(n.text);
    return { b64: bytesToB64(o), u8: o };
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
  });
  if (reqSeq !== m.sheetReqSeq) return;
  if (n?.cacheMiss && m.blobMap.has(e)) {
    const o = m.blobMap.get(e);
    n = await uploadAndLoadBlob(e, o.name, o.b64, { ...t, query: q, column_filters: cf });
    if (reqSeq !== m.sheetReqSeq) return;
  }
  m.loading = false;
  if (!n || n.ok === false || !n.document) {
    setStatus(n?.error || T().statusReadFailed, true);
    renderAll();
    restoreFocusState(focusInfo);
    return;
  }
  m.doc = n.document;
  if (!sameBlob) resetDocViewModes();
  else {
    m.pdfBatchPages = [];
    m.mmdRenderSeq += 1;
  }
  m.imgNaturalSize = { w: Number(m.doc.width) || 0, h: Number(m.doc.height) || 0 };
  if (m.doc.kind === "pdf" && m.pdfMode === "batch") m.pdfMode = "single";
  setStatus(T().statusOpened(m.doc.name));
  syncTabTitle();
  renderAll();
  restoreFocusState(focusInfo);
}

function reloadCurrentDoc(e = {}) {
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
      const { b64: r, u8: s } = await readHostFileResource(t);
      if (FAST_IMG_MIME[o]) {
        const u = o === "svg" ? new TextDecoder("utf-8").decode(s) : "";
        const p = u.length > 2e5;
        m.doc = {
          kind: "image",
          name: n,
          path: "",
          ext: o,
          size: s.byteLength,
          sizeText: fmtBytes(s.byteLength),
          mtime: "",
          mimeType: FAST_IMG_MIME[o],
          imageDataUrl: `data:${FAST_IMG_MIME[o]};base64,${r}`,
          isSvg: o === "svg",
          ...(o === "svg" ? { svgSource: u.slice(0, 2e5), svgTruncated: p } : {}),
        };
        m.loading = false;
        m.imgView = "preview";
        m.imgNaturalSize = { w: 0, h: 0 };
        setStatus(T().statusOpened(n));
        syncTabTitle();
        renderAll();
        callTool("app_resolve_local_file", {
          name: n,
          size: s.byteLength,
          head_b64: bytesToB64(s.subarray(0, 4096)),
          workspace: m.workspace || "",
        }).then((h) => {
          if (h?.ok && h.path && m.doc && !m.doc.path && m.doc.name === n) {
            m.doc.path = h.path;
            m.doc.mtime = h.mtime || "";
            if (h.conversationId) m.conversationId = h.conversationId;
            if (Array.isArray(h.docs)) m.docs = h.docs;
            renderToolbar();
            renderSubbar();
            renderFileList();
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
      setStatus(T().statusOpened(m.doc.name));
      syncTabTitle();
      renderAll();
      if (i.matchedConversationId && i.matchedConversationId !== m.conversationId) {
        m.conversationId = i.matchedConversationId;
        refreshList().catch(() => {});
      }
      return;
    } catch (r) {
      let s = String(e?.fallbackPath || "");
      try {
        const i = await callTool("app_resolve_local_file", {
          name: n,
          size: -1,
          workspace: m.workspace || "",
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

function sanitizeMarkdownHtml(rawHtml) {
  const frag = document.createDocumentFragment();
  const mermaidBlocks = [];
  if (!rawHtml) return { fragment: frag, mermaidBlocks };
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
        out.setAttribute("href", href);
      }
    }
    for (const ch of node.childNodes) {
      const mapped = walk(ch);
      if (mapped) out.append(mapped);
    }
    return out;
  }

  for (const ch of parsed.body.childNodes) {
    const mapped = walk(ch);
    if (mapped) frag.append(mapped);
  }
  return { fragment: frag, mermaidBlocks };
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
async function renderMermaidSvg(code, themeMode = "light") {
  const src = String(code || "").trim();
  if (!src) return { ok: false, error: T().mmdEmpty };
  if (typeof window > "u" || !window.mermaid || typeof window.mermaid.render != "function") {
    return { ok: false, missingLib: true };
  }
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

function buildSandboxedHtmlSrcdoc(rawHtml, bgMode) {
  const src = String(rawHtml || "");
  const isDark = bgMode === "dark";
  const baseStyle = `<style>:where(:root){color-scheme:${isDark ? "dark" : "light"};background:${isDark ? "#0f172a" : "#ffffff"};color:${isDark ? "#e2e8f0" : "#1f2328"};}</style>`;
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${HTML_OFFLINE_CSP}">`;
  const cleaned = src.replace(/<base\b[^>]*>/gi, "");
  if (/<head\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head\b([^>]*)>/i, `<head$1>${metaTag}${baseStyle}`);
  }
  if (/<html\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<html\b([^>]*)>/i, `<html$1><head>${metaTag}${baseStyle}</head>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${metaTag}${baseStyle}</head><body>${cleaned}</body></html>`;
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

async function refreshList() {
  const e = await callTool("app_list_docs", {
    workspace: m.workspace || "",
    conversation_id: m.conversationId || m.lockedConvId || "",
    scope: m.scope,
  });
  if (!e || e.ok === false) {
    setStatus(e?.error || T().statusRefreshFailed, true);
    return;
  }
  if (e.language) syncLangPref(e.language);
  if (e.scope) m.scope = e.scope;
  if (e.conversationId) m.conversationId = e.conversationId;
  if (Array.isArray(e.conversations)) m.conversations = e.conversations;
  if (e.workspace) m.workspace = e.workspace;
  if (Array.isArray(e.docs)) m.docs = e.docs;
  if (Array.isArray(e.recentFiles)) m.recentFiles = e.recentFiles;
  if (typeof e.sidebarWidth == "number" && e.sidebarWidth >= 150) m.sidebarWidth = e.sidebarWidth;
  setStatus(T().statusRefreshed(m.scope, m.docs.length));
  renderAll();
}

async function loadDocPath(e, t = {}) {
  if (!e) return;
  const sameFile = (m.doc?.path || "").toLowerCase() === String(e).toLowerCase();
  const sheetChanged = t.sheet !== void 0 && m.doc?.kind === "spreadsheet" && t.sheet !== m.doc.activeSheet;
  if (!sameFile || (sheetChanged && !t.preserveFilters)) {
    resetSheetFilters();
  }
  const reqSeq = ++m.sheetReqSeq;
  const q = t.query !== void 0 ? t.query : (sameFile && !sheetChanged ? m.sheetQuery : "");
  const cf = t.column_filters !== void 0 ? t.column_filters : (sameFile && !sheetChanged ? activeColFiltersObj() : {});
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
  });
  if (reqSeq !== m.sheetReqSeq) return;
  m.loading = false;
  if (!n || n.ok === false || !n.document) {
    setStatus(n?.error || T().statusReadFailed, true);
    renderAll();
    restoreFocusState(focusInfo);
    return;
  }
  m.doc = n.document;
  if (!sameFile) resetDocViewModes();
  else {
    m.pdfBatchPages = [];
    m.mmdRenderSeq += 1;
  }
  m.imgNaturalSize = { w: Number(m.doc.width) || 0, h: Number(m.doc.height) || 0 };
  if (m.doc.kind === "pdf" && m.pdfMode === "batch") m.pdfMode = "single";
  setStatus(T().statusOpened(m.doc.name));
  syncTabTitle();
  renderAll();
  restoreFocusState(focusInfo);
}

async function loadPdfBatch(e, t) {
  const o = m.doc?.blobKey || "";
  const r = e || m.doc?.path || "";
  if ((!r && !o) || m.pdfBatchLoading) return;
  m.pdfBatchLoading = true;
  setStatus(T().statusBatchRendering(t));
  renderSubbar();
  const s = Math.min(1.6, pdfZoomNum());
  let n = await callTool("app_get_pdf_batch", { path: r, blob_key: o, start_page: t, count: 3, zoom: s });
  if (n?.cacheMiss && o && m.blobMap.has(o)) {
    const c = m.blobMap.get(o);
    const u = await uploadAndLoadBlob(o, c.name, c.b64, { page: t, zoom: s });
    if (u?.ok !== false) {
      n = await callTool("app_get_pdf_batch", { path: r, blob_key: o, start_page: t, count: 3, zoom: s });
    }
  }
  m.pdfBatchLoading = false;
  if (!n || n.ok === false || !Array.isArray(n.pages)) {
    setStatus(n?.error || T().statusBatchFailed, true);
    renderSubbar();
    return;
  }
  const i = new Set(m.pdfBatchPages.map((c) => c.page));
  for (const c of n.pages) {
    if (!i.has(c.page)) m.pdfBatchPages.push(c);
  }
  m.pdfBatchPages.sort((c, u) => c.page - u.page);
  setStatus(T().statusBatchLoaded(m.pdfBatchPages.length, n.pageCount));
  renderAll();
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
  resetDocViewModes();
  m.imgNaturalSize = { w: Number(m.doc?.width) || 0, h: Number(m.doc?.height) || 0 };
  if (m.doc) setStatus(T().statusOpened(m.doc.name));
  else setStatus(m.scope === "conversation" ? T().statusOpenedEmptyChat : T().statusOpenedWorkspace(m.docs.length));
  syncTabTitle();
  renderAll();
}

const appRoot = document.getElementById("app");
const sidebarEl = el("aside", { className: "dv-sidebar" });
const dvResizer = el("div", { className: "dv-resizer", title: T().splitterTitle });
const mainEl = el("main", { className: "dv-main" });
const toolbarEl = el("header", { className: "dv-toolbar" });
const subbarEl = el("div", { className: "dv-subbar hidden" });
const bannerEl = el("div", { className: "dv-banner dv-banner-info" });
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
  window.addEventListener("resize", applySw);
})();

mainEl.append(toolbarEl, subbarEl, bannerEl, viewportEl);
appRoot.append(sidebarEl, dvResizer, mainEl);

function renderBanner() {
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
      onClick: () => { m.sidebarOpen = true; renderSidebar(); renderToolbar(); },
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
      const zOpts = [["fit", tr.fitWindow], ["0.5", "50%"], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"], ["3", "300%"]];
      const zSel = el("select", {
        className: "dv-select dv-img-zoom-select",
        value: m.imgZoom,
        onChange: (ev) => { m.imgZoom = ev.target.value; renderViewport(); },
      }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
      zSel.value = m.imgZoom;
      nodes.push(
        zSel,
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "−",
          title: tr.zoomOutTitle,
          onClick: () => {
            const cur = m.imgZoom === "fit" ? 1 : Number(m.imgZoom);
            m.imgZoom = String(Math.max(0.5, Math.round((cur - 0.25) * 100) / 100));
            renderSubbar();
            renderViewport();
          },
        }),
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "+",
          title: tr.zoomInTitle,
          onClick: () => {
            const cur = m.imgZoom === "fit" ? 1 : Number(m.imgZoom);
            m.imgZoom = String(Math.min(3, Math.round((cur + 0.25) * 100) / 100));
            renderSubbar();
            renderViewport();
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
        el("button", { className: "dv-btn dv-btn-sm", textContent: tr.prevImg, disabled: idx <= 0, onClick: () => loadDocPath(imgs[idx - 1].path) }),
        el("span", { className: "dv-sep-text", textContent: `${idx + 1} / ${imgs.length}` }),
        el("button", { className: "dv-btn dv-btn-sm", textContent: tr.nextImg, disabled: idx >= imgs.length - 1, onClick: () => loadDocPath(imgs[idx + 1].path) }),
      );
    }
  } else if (doc.kind === "pdf") {
    const pgInput = el("input", {
      className: "dv-input dv-page-input",
      type: "number",
      min: 1,
      max: doc.pageCount || 1,
      value: doc.page || 1,
      onKeydown: (ev) => {
        if (ev.key === "Enter") {
          const target = Math.max(1, Math.min(doc.pageCount || 1, Number(pgInput.value) || 1));
          reloadCurrentDoc({ page: target, zoom: pdfZoomNum() });
        }
      },
    });
    const zSel = el("select", {
      className: "dv-select dv-img-zoom-select",
      value: m.pdfZoom,
      onChange: (ev) => {
        m.pdfZoom = ev.target.value;
        if (m.pdfMode === "single") reloadCurrentDoc({ page: doc.page || 1, zoom: pdfZoomNum() });
        else renderViewport();
      },
    }, [["fit", tr.fitWidth], ["0.75", "75%"], ["1", "100%"], ["1.25", "125%"], ["1.5", "150%"], ["2", "200%"]].map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
    zSel.value = m.pdfZoom;
    nodes.push(
      el("button", { className: "dv-btn dv-btn-sm", textContent: tr.prevPage, disabled: (doc.page || 1) <= 1, onClick: () => reloadCurrentDoc({ page: (doc.page || 1) - 1, zoom: pdfZoomNum() }) }),
      pgInput,
      el("span", { className: "dv-sep-text", textContent: `/ ${doc.pageCount || 1}` }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: tr.nextPage, disabled: (doc.page || 1) >= (doc.pageCount || 1), onClick: () => reloadCurrentDoc({ page: (doc.page || 1) + 1, zoom: pdfZoomNum() }) }),
      zSel,
      el("div", { className: "dv-seg" }, [
        ["single", tr.pdfSingle],
        ["batch", tr.pdfBatch],
        ["text", tr.pdfText],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.pdfMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => {
          m.pdfMode = k;
          if (k === "batch" && !m.pdfBatchPages.length) loadPdfBatch(doc.path, 1);
          else { renderSubbar(); renderViewport(); }
        },
      }))),
    );
    if (Array.isArray(doc.toc) && doc.toc.length) {
      nodes.push(el("select", {
        className: "dv-select dv-toc-select",
        onChange: (ev) => {
          const p = Number(ev.target.value);
          if (p >= 1) reloadCurrentDoc({ page: p, zoom: pdfZoomNum() });
        },
      }, [
        el("option", { value: "", textContent: tr.tocJump }),
        ...doc.toc.map((item) => el("option", {
          value: String(item.page),
          textContent: `${"\u3000".repeat(Math.max(0, (item.level || 1) - 1))}${item.title} (P${item.page})`,
        })),
      ]));
    }
  } else if (doc.kind === "docx") {
    nodes.push(
      el("div", { className: "dv-seg" }, [
        ["rich", tr.docxRich],
        ["text", tr.docxText],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.docxMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.docxMode = k; renderSubbar(); renderViewport(); },
      }))),
      el("span", { className: "dv-muted-tag", textContent: tr.docxMeta(doc.paragraphCount || 0, doc.tableCount || 0) }),
    );
  } else if (doc.kind === "spreadsheet") {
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
    nodes.push(
      searchBox,
      filterToggleBtn,
      clearAllBtn,
      matchPill,
      el("span", { className: "dv-divider" }),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.prevPage,
        disabled: off <= 0,
        onClick: () => reloadCurrentDoc({
          sheet: doc.activeSheet,
          row_offset: Math.max(0, off - size),
          query: m.sheetQuery,
          column_filters: activeColFiltersObj(),
          preserveFilters: true,
        }),
      }),
      el("span", { className: "dv-sep-text", textContent: effTotal ? tr.sheetRows(off + 1, end, effTotal) : tr.sheetZeroRows }),
      el("button", {
        className: "dv-btn dv-btn-sm",
        textContent: tr.nextPage,
        disabled: off + size >= effTotal,
        onClick: () => reloadCurrentDoc({
          sheet: doc.activeSheet,
          row_offset: off + size,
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
        className: "dv-select dv-img-zoom-select",
        value: m.mmdZoom,
        onChange: (ev) => { m.mmdZoom = ev.target.value; applyMmdZoom(); },
      }, zOpts.map(([val, lbl]) => el("option", { value: val, textContent: lbl })));
      zSel.value = m.mmdZoom;
      nodes.push(
        el("span", { className: "dv-divider" }),
        zSel,
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "−",
          title: tr.zoomOutTitle,
          onClick: () => {
            const cur = m.mmdZoom === "fit" ? 1 : Number(m.mmdZoom);
            m.mmdZoom = String(Math.max(0.5, Math.round((cur - 0.25) * 100) / 100));
            renderSubbar();
            applyMmdZoom();
          },
        }),
        el("button", {
          className: "dv-btn dv-btn-sm",
          textContent: "+",
          title: tr.zoomInTitle,
          onClick: () => {
            const cur = m.mmdZoom === "fit" ? 1 : Number(m.mmdZoom);
            m.mmdZoom = String(Math.min(3, Math.round((cur + 0.25) * 100) / 100));
            renderSubbar();
            applyMmdZoom();
          },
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
    nodes.push(
      el("button", { className: "dv-btn dv-btn-sm", textContent: tr.prevSlide, disabled: m.pptxMode === "all" || m.pptxSlideIdx <= 0, onClick: () => { m.pptxSlideIdx = Math.max(0, m.pptxSlideIdx - 1); renderSubbar(); renderViewport(); } }),
      el("span", { className: "dv-sep-text", textContent: `${m.pptxSlideIdx + 1} / ${count}` }),
      el("button", { className: "dv-btn dv-btn-sm", textContent: tr.nextSlide, disabled: m.pptxMode === "all" || m.pptxSlideIdx >= count - 1, onClick: () => { m.pptxSlideIdx = Math.min(Math.max(0, count - 1), m.pptxSlideIdx + 1); renderSubbar(); renderViewport(); } }),
      el("div", { className: "dv-seg" }, [
        ["single", tr.pptSingle],
        ["all", tr.pptAll],
      ].map(([k, lbl]) => el("button", {
        className: `dv-seg-btn${m.pptxMode === k ? " active" : ""}`,
        textContent: lbl,
        onClick: () => { m.pptxMode = k; renderSubbar(); renderViewport(); },
      }))),
    );
  }
  subbarEl.replaceChildren(...nodes);
}

function renderViewport() {
  const tr = T();
  const doc = m.doc;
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
    if (doc.isSvg && m.imgView === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.svgTruncated ? el("div", { className: "dv-note-warn", textContent: tr.svgTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.svgSource || tr.svgEmpty }),
      ]));
      return;
    }
    if (!doc.imageDataUrl) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: tr.loadingImage })]));
      return;
    }
    const img = el("img", {
      className: `dv-img-view${m.imgZoom === "fit" ? " fit" : ""}`,
      src: doc.imageDataUrl,
      alt: doc.name || "",
      onLoad: (ev) => {
        const w = ev.target.naturalWidth || 0;
        const h = ev.target.naturalHeight || 0;
        if (w > 0 && h > 0 && (m.imgNaturalSize.w !== w || m.imgNaturalSize.h !== h)) {
          m.imgNaturalSize = { w, h };
          renderToolbar();
        }
        if (m.imgZoom !== "fit" && w > 0) ev.target.style.width = `${Math.round(w * Number(m.imgZoom))}px`;
      },
    });
    if (m.imgZoom !== "fit" && m.imgNaturalSize.w > 0) {
      img.style.width = `${Math.round(m.imgNaturalSize.w * Number(m.imgZoom))}px`;
    }
    viewportEl.replaceChildren(el("div", { className: `dv-img-stage dv-img-bg-${m.imgBg}` }, [img]));
    return;
  }

  if (doc.kind === "pdf") {
    if (m.pdfMode === "text") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        el("div", { className: "dv-paper-label", textContent: tr.pdfTextLabel(doc.page || 1) }),
        el("pre", { className: "dv-plain-pre", textContent: doc.pageText || tr.pdfNoText }),
      ]));
      return;
    }
    if (m.pdfMode === "batch") {
      const stack = el("div", { className: "dv-pdf-stack" });
      for (const pg of m.pdfBatchPages) {
        stack.append(el("div", { className: "dv-pdf-card" }, [
          el("div", { className: "dv-paper-label", textContent: tr.pdfPageOf(pg.page, doc.pageCount) }),
          el("img", { className: `dv-pdf-img${m.pdfZoom === "fit" ? " fit" : ""}`, src: pg.imageDataUrl, alt: tr.pdfPageOf(pg.page, doc.pageCount) }),
        ]));
      }
      const nextPage = m.pdfBatchPages.length ? m.pdfBatchPages[m.pdfBatchPages.length - 1].page + 1 : 1;
      if (nextPage <= (doc.pageCount || 1)) {
        stack.append(el("button", {
          className: "dv-btn dv-btn-primary dv-load-more",
          textContent: m.pdfBatchLoading ? tr.pdfLoadingMore : tr.pdfLoadMoreFrom(nextPage),
          disabled: m.pdfBatchLoading,
          onClick: () => loadPdfBatch(doc.path, nextPage),
        }));
      }
      viewportEl.replaceChildren(stack);
      return;
    }
    if (!doc.imageDataUrl) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: tr.pdfLoadingHiRes })]));
      return;
    }
    viewportEl.replaceChildren(el("div", { className: "dv-pdf-stack" }, [
      el("div", { className: "dv-pdf-card" }, [
        el("img", { className: `dv-pdf-img${m.pdfZoom === "fit" ? " fit" : ""}`, src: doc.imageDataUrl, alt: tr.pdfPageOf(doc.page, doc.pageCount) }),
      ]),
    ]));
    return;
  }

  if (doc.kind === "docx") {
    if (m.docxMode === "text") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        el("pre", { className: "dv-plain-pre", textContent: doc.plainText || tr.docxEmpty }),
      ]));
      return;
    }
    const article = el("article", { className: "dv-paper dv-docx-body" });
    if (doc.truncated) article.append(el("div", { className: "dv-note-warn", textContent: tr.docxTruncatedWarn }));
    const frag = sanitizeDocxHtml(doc.html || "");
    if (frag.childNodes.length) article.append(frag);
    else article.append(el("div", { className: "dv-empty-small", textContent: tr.docxEmpty }));
    viewportEl.replaceChildren(article);
    return;
  }

  if (doc.kind === "spreadsheet") {
    const rows = Array.isArray(doc.rows) ? doc.rows : [];
    const headerRow = Array.isArray(doc.headerRow) ? doc.headerRow : [];
    const maxCols = Math.max(doc.maxCols || 0, headerRow.length, ...rows.map((r) => r.length), 0);
    const totalRows = Number(doc.totalRows) || 0;
    if (!rows.length && maxCols === 0 && totalRows === 0) {
      viewportEl.replaceChildren(el("div", { className: "dv-empty" }, [el("div", { className: "dv-empty-title", textContent: doc.emptyHint || tr.sheetEmpty })]));
      return;
    }
    const activeFilters = doc.activeColumnFilters && typeof doc.activeColumnFilters == "object" ? doc.activeColumnFilters : {};
    const showFilterRow = m.sheetFilterOpen || Object.keys(activeColFiltersObj()).length > 0 || Object.keys(activeFilters).length > 0;
    const headRows = [
      el("tr", {}, [
        el("th", { className: "dv-row-idx", textContent: "#" }),
        ...Array.from({ length: maxCols }, (_, i) => {
          const letter = sheetColLetter(i);
          const sub = String(headerRow[i] || "").trim();
          return el("th", { title: sub ? `${letter}: ${sub}` : letter }, [
            el("div", { className: "dv-sheet-col-header" }, [
              el("span", { textContent: letter }),
              sub ? el("span", { className: "dv-sheet-col-sub", textContent: sub }) : null,
            ]),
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
      ? rows.map((row, rIdx) => el("tr", {}, [
        el("td", { className: "dv-row-idx", textContent: String(rowNumbers[rIdx] ?? (off + rIdx + 1)) }),
        ...Array.from({ length: maxCols }, (_, cIdx) => {
          const td = el("td", { title: String(row[cIdx] ?? "") });
          const colNeedle = String(activeFilters[String(cIdx)] || m.sheetColFilters[String(cIdx)] || "").trim();
          appendHighlightedText(td, row[cIdx] ?? "", [globalNeedle, colNeedle]);
          return td;
        }),
      ]))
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
    wrapNodes.push(el("div", { className: "dv-sheet-wrap" }, [el("table", { className: "dv-sheet-table" }, [thead, tbody])]));
    viewportEl.replaceChildren(...wrapNodes);
    return;
  }

  if (doc.kind === "markdown") {
    if (m.mdMode === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mdEmpty }),
      ]));
      return;
    }
    const article = el("article", { className: "dv-paper dv-md-body" });
    if (doc.truncated) article.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    const rawHtml = parseMarkdownOffline(doc.source || "");
    const { fragment, mermaidBlocks } = sanitizeMarkdownHtml(rawHtml);
    if (fragment.childNodes.length) article.append(fragment);
    else article.append(el("div", { className: "dv-empty-small", textContent: tr.mdEmpty }));
    viewportEl.replaceChildren(article);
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
      ]));
      return;
    }
    const stage = el("div", { className: `dv-html-stage${m.htmlBg === "dark" ? " dark" : ""}` });
    if (doc.truncated) stage.append(el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }));
    const frame = document.createElement("iframe");
    frame.className = "dv-html-frame";
    // Strictly allow-scripts without allow-same-origin, plus offline CSP inside srcdoc.
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.srcdoc = buildSandboxedHtmlSrcdoc(doc.source || "", m.htmlBg);
    stage.append(frame);
    viewportEl.replaceChildren(stage);
    return;
  }

  if (doc.kind === "mermaid") {
    if (m.mmdMode === "source") {
      viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
        doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : null,
        el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mmdEmpty }),
      ]));
      return;
    }
    const seq = ++m.mmdRenderSeq;
    const holder = el("div", { className: `dv-mmd-stage-svg${m.mmdZoom === "fit" ? " fit" : ""}` }, [
      el("div", { className: "dv-empty-small", textContent: tr.mmdRendering }),
    ]);
    const stage = el("div", { className: `dv-img-stage dv-img-bg-${m.mmdBg}` }, [holder]);
    viewportEl.replaceChildren(
      doc.truncated ? el("div", { className: "dv-note-warn", textContent: tr.textTruncatedWarn }) : "",
      stage,
    );
    renderMermaidSvg(doc.source || "", m.mmdBg === "dark" ? "dark" : "light").then((res) => {
      if (seq !== m.mmdRenderSeq) return;
      if (res.ok && res.svgNode) {
        holder.replaceChildren(res.svgNode);
        applyMmdZoom();
      } else {
        const msg = res.missingLib ? tr.mmdMissingLib : tr.mmdSyntaxError(res.error || "");
        viewportEl.replaceChildren(el("div", { className: "dv-paper dv-text-paper" }, [
          el("div", { className: "dv-note-warn", textContent: msg }),
          el("pre", { className: "dv-plain-pre", textContent: doc.source || tr.mmdEmpty }),
        ]));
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
      const card = el("section", { className: "dv-slide-card" }, [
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
    viewportEl.replaceChildren(el("div", { className: "dv-pdf-stack" }, cards));
  }
}

function applyMmdZoom() {
  const holder = viewportEl.querySelector(".dv-mmd-stage-svg");
  if (!holder) return;
  const svg = holder.querySelector("svg");
  if (!svg) return;
  if (m.mmdZoom === "fit") {
    holder.classList.add("fit");
    svg.style.width = "";
    svg.style.height = "";
    return;
  }
  holder.classList.remove("fit");
  const z = Number(m.mmdZoom) || 1;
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
  svg.style.width = `${Math.round(baseW * z)}px`;
  svg.style.height = "auto";
}

function renderAll() {
  applyDocLocale();
  renderSidebar();
  renderToolbar();
  renderSubbar();
  renderBanner();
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
      await refreshList();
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
      await refreshList();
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
