import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const APP_DATA_DIR =
  process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
const DATA_DIR = join(APP_DATA_DIR, 'plugin_data', 'doc-viewer');
const CACHE_FILE = join(DATA_DIR, 'python_runtime.json');
const MANAGED_VENV_DIR = join(DATA_DIR, '.venv');

const CHECK_DEPS_CODE =
  'import sys, mcp, pymupdf, mammoth, docx, openpyxl, pptx; assert sys.version_info >= (3, 10)';
const CHECK_PYTHON_CODE =
  'import sys; assert sys.version_info >= (3, 10); print(sys.executable)';

function venvPythonPath(venvDir) {
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python');
}

function readCachedRuntime() {
  try {
    if (!existsSync(CACHE_FILE)) return null;
    const raw = JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
    if (
      raw &&
      typeof raw.command === 'string' &&
      raw.command.trim() &&
      Array.isArray(raw.prefixArgs) &&
      raw.prefixArgs.every((a) => typeof a === 'string')
    ) {
      return { command: raw.command, prefixArgs: raw.prefixArgs };
    }
  } catch {}
  return null;
}

function saveCachedRuntime(rt) {
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(
      CACHE_FILE,
      JSON.stringify({ command: rt.command, prefixArgs: rt.prefixArgs, updatedAt: Date.now() }, null, 2),
      'utf8',
    );
  } catch {}
}

function isExecutableLikelyPresent(command) {
  if (!command) return false;
  if (command.includes('/') || command.includes('\\')) {
    return existsSync(command);
  }
  return true;
}

function runPythonCheck(candidate, code, timeout = 15000) {
  try {
    const res = spawnSync(candidate.command, [...candidate.prefixArgs, '-c', code], {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUTF8: '1',
      },
    });
    return {
      ok: res.status === 0 && !res.error,
      stdout: (res.stdout || '').trim(),
      stderr: (res.stderr || '').trim(),
    };
  } catch {
    return { ok: false, stdout: '', stderr: '' };
  }
}

function buildCandidates(pluginRoot) {
  const list = [];
  const seen = new Set();
  const push = (command, prefixArgs = []) => {
    if (!command) return;
    const key = `${command}\0${prefixArgs.join('\0')}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ command, prefixArgs });
  };

  if (process.env.DOC_VIEWER_PYTHON && process.env.DOC_VIEWER_PYTHON.trim()) {
    push(process.env.DOC_VIEWER_PYTHON.trim());
  }

  const cached = readCachedRuntime();
  if (cached && isExecutableLikelyPresent(cached.command)) {
    push(cached.command, cached.prefixArgs);
  }

  const managedPy = venvPythonPath(MANAGED_VENV_DIR);
  if (existsSync(managedPy)) {
    push(managedPy);
  }

  if (pluginRoot) {
    const localPy = venvPythonPath(join(pluginRoot, '.venv'));
    if (existsSync(localPy)) {
      push(localPy);
    }
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
    for (const ver of ['Python313', 'Python312', 'Python311', 'Python310']) {
      const p = join(localAppData, 'Programs', 'Python', ver, 'python.exe');
      if (existsSync(p)) push(p);
    }
    push('python');
    push('py', ['-3']);
  } else {
    push('python3');
    for (const p of ['/opt/homebrew/bin/python3', '/usr/local/bin/python3', '/usr/bin/python3']) {
      if (existsSync(p)) push(p);
    }
    push('python');
  }

  return list;
}

function bootstrapManagedVenv(baseCandidate, pluginRoot) {
  const reqFile = join(pluginRoot, 'requirements.txt');
  if (!existsSync(reqFile)) {
    throw new Error(`Missing requirements.txt at ${reqFile}`);
  }

  mkdirSync(dirname(MANAGED_VENV_DIR), { recursive: true });
  const venvPy = venvPythonPath(MANAGED_VENV_DIR);

  if (!existsSync(venvPy)) {
    process.stderr.write(`[doc-viewer] Creating managed Python venv at ${MANAGED_VENV_DIR}...\n`);
    const createRes = spawnSync(
      baseCandidate.command,
      [...baseCandidate.prefixArgs, '-m', 'venv', MANAGED_VENV_DIR],
      {
        stdio: ['ignore', process.stderr, process.stderr],
        windowsHide: true,
        timeout: 120000,
      },
    );
    if (createRes.status !== 0 || createRes.error || !existsSync(venvPy)) {
      throw new Error(
        `Failed to create Python venv: ${createRes.error?.message || `exit code ${createRes.status}`}`,
      );
    }
  }

  process.stderr.write(
    `[doc-viewer] Installing Python dependencies from ${reqFile} (first run only)...\n`,
  );
  const pipRes = spawnSync(
    venvPy,
    ['-m', 'pip', 'install', '--disable-pip-version-check', '-r', reqFile],
    {
      stdio: ['ignore', process.stderr, process.stderr],
      windowsHide: true,
      timeout: 300000,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUTF8: '1',
      },
    },
  );
  if (pipRes.status !== 0 || pipRes.error) {
    throw new Error(
      `Failed to install Python dependencies: ${pipRes.error?.message || `exit code ${pipRes.status}`}`,
    );
  }

  const managedCandidate = { command: venvPy, prefixArgs: [] };
  const verify = runPythonCheck(managedCandidate, CHECK_DEPS_CODE, 20000);
  if (!verify.ok) {
    throw new Error(`Managed Python venv verification failed: ${verify.stderr || 'unknown error'}`);
  }
  saveCachedRuntime(managedCandidate);
  return managedCandidate;
}

export function ensurePythonRuntime({ pluginRoot }) {
  const candidates = buildCandidates(pluginRoot);

  for (const candidate of candidates) {
    if (!isExecutableLikelyPresent(candidate.command)) continue;
    const check = runPythonCheck(candidate, CHECK_DEPS_CODE);
    if (check.ok) {
      saveCachedRuntime(candidate);
      return candidate;
    }
  }

  let baseCandidate = null;
  for (const candidate of candidates) {
    if (!isExecutableLikelyPresent(candidate.command)) continue;
    const pyCheck = runPythonCheck(candidate, CHECK_PYTHON_CODE);
    if (pyCheck.ok) {
      baseCandidate = candidate;
      break;
    }
  }

  if (!baseCandidate) {
    throw new Error(
      'Python 3.10+ was not found. Install Python 3.10+ or set DOC_VIEWER_PYTHON to your interpreter path.',
    );
  }

  return bootstrapManagedVenv(baseCandidate, pluginRoot);
}
