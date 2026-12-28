import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startTitlebarIntegration } from './titlebar.mjs';
import { ensurePythonRuntime } from '../../python_runtime.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = join(__dirname, '..', '..');
const SERVER_PY = join(PLUGIN_ROOT, 'server.py');
const APP_HTML_PATH = join(PLUGIN_ROOT, 'app.html');
const STATE_DIR = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'doc-viewer');
const STATE_FILE = join(STATE_DIR, 'state.json');
const ALIVE_FILE = join(STATE_DIR, 'sidecar_alive.json');
const APP_DATA_DIR =
  process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
const BRAIN_DIR = resolve(join(APP_DATA_DIR, 'brain'));
const CONV_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_~-]{0,127}$/;

const ALLOWED_TOOLS = new Set([
  'open_document',
  'open_viewer',
  'view_file',
  'app_list_docs',
  'app_list_conversations',
  'app_load_doc',
  'app_put_blob_chunk',
  'app_load_blob',
  'app_resolve_local_file',
  'app_get_pdf_batch',
  'app_get_mermaid_js',
  'app_compile_latex',
  'app_search_pdf',
  'app_open_in_system',
  'app_save_prefs',
  'app_check_sync',
]);

const LONG_TIMEOUT_TOOLS = new Set([
  'app_load_doc',
  'app_load_blob',
  'app_compile_latex',
]);

let cachedAppHtml = { mtimeMs: -1, text: '' };

async function loadSidecarSdk() {
  try {
    return await import('sidecar_sdk');
  } catch {
    const appDataDir =
      process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
    const sdkEntry = join(appDataDir, 'lib', 'node_modules', 'sidecar_sdk', 'index.mjs');
    return await import(pathToFileURL(sdkEntry).href);
  }
}

let worker = null;
let workerRl = null;
let nextReqId = 1;
const pending = new Map();

function rejectAllPending(reason) {
  for (const [id, entry] of pending.entries()) {
    clearTimeout(entry.timer);
    pending.delete(id);
    entry.reject(new Error(reason));
  }
}

function stopWorker() {
  const proc = worker;
  worker = null;
  if (workerRl) {
    try { workerRl.close(); } catch {}
    workerRl = null;
  }
  if (proc) {
    try { proc.kill(); } catch {}
  }
  rejectAllPending('Python worker stopped');
}

function ensureWorker() {
  if (worker && worker.exitCode === null && !worker.killed) {
    return worker;
  }
  const rt = ensurePythonRuntime({ pluginRoot: PLUGIN_ROOT });
  const proc = spawn(rt.command, [...rt.prefixArgs, SERVER_PY, '--worker'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    },
    windowsHide: true,
  });
  worker = proc;

  const rl = readline.createInterface({ input: proc.stdout, crlfDelay: Infinity });
  workerRl = rl;

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }
    const entry = pending.get(msg.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(msg.id);
    entry.resolve(msg.result ?? { ok: false, error: 'Empty worker response' });
  });

  proc.stderr.on('data', (chunk) => {
    const text = chunk.toString('utf8').trim();
    if (text) console.error('[doc-viewer worker]', text);
  });

  proc.on('error', (err) => {
    if (worker === proc) {
      worker = null;
      workerRl = null;
    }
    rejectAllPending(`Python worker error: ${err.message}`);
  });

  proc.on('exit', (code, signal) => {
    if (worker === proc) {
      worker = null;
      workerRl = null;
    }
    rejectAllPending(`Python worker exited (code=${code}, signal=${signal})`);
  });

  return proc;
}

function callWorker(tool, args = {}) {
  return new Promise((resolve, reject) => {
    let proc;
    try {
      proc = ensureWorker();
    } catch (err) {
      reject(err);
      return;
    }
    const id = nextReqId++;
    const timeoutMs = LONG_TIMEOUT_TOOLS.has(tool) ? 95000 : 30000;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Tool timed out: ${tool}`));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });

    try {
      proc.stdin.write(JSON.stringify({ id, tool, args }) + '\n', 'utf8');
    } catch (err) {
      clearTimeout(timer);
      pending.delete(id);
      reject(err);
    }
  });
}

function writeAliveMarker() {
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(
      ALIVE_FILE,
      JSON.stringify({ pid: process.pid, startedAt: Date.now() }, null, 2),
      'utf8',
    );
  } catch {}
}

function getConvSyncInfo(rawCid) {
  const cid = String(rawCid || '').trim();
  if (!cid || !CONV_ID_RE.test(cid)) {
    return { ok: true, transcriptMtimeMs: 0, uploadMtimeMs: 0, selection: null };
  }
  const cdir = resolve(join(BRAIN_DIR, cid));
  const prefix = BRAIN_DIR.endsWith(sep) ? BRAIN_DIR : BRAIN_DIR + sep;
  if (!cdir.startsWith(prefix)) {
    return { ok: true, transcriptMtimeMs: 0, uploadMtimeMs: 0, selection: null };
  }

  let transcriptMtimeMs = 0;
  try {
    const tfile = join(cdir, '.system_generated', 'logs', 'transcript.jsonl');
    if (existsSync(tfile)) {
      transcriptMtimeMs = statSync(tfile).mtimeMs || 0;
    }
  } catch {}

  let uploadMtimeMs = 0;
  try {
    const upDir = join(cdir, '.user_uploaded');
    if (existsSync(upDir)) {
      uploadMtimeMs = statSync(upDir).mtimeMs || 0;
      for (const name of readdirSync(upDir)) {
        try {
          const mt = statSync(join(upDir, name)).mtimeMs || 0;
          if (mt > uploadMtimeMs) uploadMtimeMs = mt;
        } catch {}
      }
    }
  } catch {}

  let selection = null;
  let language = 'auto';
  try {
    if (existsSync(STATE_FILE)) {
      const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
      const sel = state?.convSelections?.[cid];
      if (sel && typeof sel === 'object' && sel.path) {
        selection = sel;
      }
      if (state?.language === 'zh-CN' || state?.language === 'en' || state?.language === 'auto') {
        language = state.language;
      }
    }
  } catch {}

  return { ok: true, transcriptMtimeMs, uploadMtimeMs, selection, language };
}

function injectPreload(html) {
  if (html.includes('/preload.js')) return html;
  const idx = html.indexOf('<script>');
  if (idx >= 0) {
    return html.slice(0, idx) + '<script src="/preload.js"></script>\n' + html.slice(idx);
  }
  const headEnd = html.indexOf('</head>');
  if (headEnd >= 0) {
    return html.slice(0, headEnd) + '<script src="/preload.js"></script>\n' + html.slice(headEnd);
  }
  return '<script src="/preload.js"></script>\n' + html;
}

const { SidecarApp, Response } = await loadSidecarSdk();
const app = new SidecarApp();

app.page('/', () => {
  let html = '';
  try {
    const mtimeMs = statSync(APP_HTML_PATH).mtimeMs || 0;
    if (cachedAppHtml.mtimeMs === mtimeMs && cachedAppHtml.text) {
      html = cachedAppHtml.text;
    } else {
      html = injectPreload(readFileSync(APP_HTML_PATH, 'utf8'));
      cachedAppHtml = { mtimeMs, text: html };
    }
  } catch {
    html = injectPreload(readFileSync(APP_HTML_PATH, 'utf8'));
  }
  return new Response(html, {
    contentType: 'text/html; charset=utf-8',
    headers: {
      'Cache-Control': 'no-store',
    },
  });
});

app.api('/api/sync', (data) => {
  return getConvSyncInfo(String(data?.conversationId || '').trim());
});

app.api('/api/tool', async (data) => {
  const tool = String(data?.tool || '').trim();
  if (!ALLOWED_TOOLS.has(tool)) {
    return { ok: false, error: `Unsupported tool: ${tool}` };
  }
  const args = data?.args && typeof data.args === 'object' && !Array.isArray(data.args) ? data.args : {};
  try {
    return await callWorker(tool, args);
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
});

let stopTitlebar = () => {};
process.on('SIGTERM', () => {
  stopTitlebar();
  stopWorker();
  process.exit(0);
});
process.on('SIGINT', () => {
  stopTitlebar();
  stopWorker();
  process.exit(0);
});
process.on('exit', () => {
  stopTitlebar();
  stopWorker();
});

await app.run();
stopTitlebar = startTitlebarIntegration();
writeAliveMarker();
setImmediate(() => {
  try { ensureWorker(); } catch {}
});
