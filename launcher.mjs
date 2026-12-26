import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensurePythonRuntime } from './python_runtime.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverPy = join(__dirname, 'server.py');
const cliArgs = process.argv.slice(2);

let runtime;
try {
  runtime = ensurePythonRuntime({ pluginRoot: __dirname });
} catch (err) {
  process.stderr.write(`[doc-viewer] Runtime setup error: ${err?.message || err}\n`);
  process.exit(1);
}

if (cliArgs.includes('--self-test')) {
  process.stderr.write(JSON.stringify({ ok: true, runtime, serverPy }) + '\n');
  process.exit(0);
}

const child = spawn(runtime.command, [...runtime.prefixArgs, serverPy, ...cliArgs], {
  stdio: 'inherit',
  windowsHide: true,
  env: {
    ...process.env,
    PYTHONIOENCODING: 'utf-8',
    PYTHONUTF8: '1',
  },
});

const forwardSignal = (sig) => {
  try {
    child.kill(sig);
  } catch {}
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('error', (err) => {
  process.stderr.write(`[doc-viewer] Failed to launch Python server: ${err?.message || err}\n`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.exit(1);
    return;
  }
  process.exit(code ?? 0);
});
