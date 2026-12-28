import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const POLL_INTERVAL_MS = 2000;
const REQUEST_TIMEOUT_MS = 5000;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

// Serialized into the Antigravity renderer. Do not reference Node variables here.
function titlebarRenderer(config) {
  const VERSION = '6';
  let SIDECAR_URL = typeof config?.sidecarUrl === 'string' ? config.sidecarUrl : '';
  const previous = globalThis.__docViewerTitlebar;
  if (previous?.version === VERSION) {
    previous.setSidecarUrl?.(SIDECAR_URL);
    previous.sync();
    return;
  }
  try { previous?.dispose?.(); } catch {}

  let disposed = false;
  let scheduled = false;
  let button = null;
  let popover = null;
  let frame = null;
  let open = false;
  let observer = null;

  const getTitlebarAnchor = () => document.querySelector('[data-testid="titlebar-more-actions"]')
    || document.querySelector('[data-testid="toggle-overview-panel"]')
    || document.querySelector('[data-testid="toggle-aux-sidebar"]');

  // Powertools mounts <span data-agy-powertools-root="titlebar-quick"> immediately
  // before the native anchor and requires mount.nextSibling === that anchor.
  // Inserting our button *before* that root satisfies both sides.
  const getSlot = () => {
    const anchor = getTitlebarAnchor();
    const parent = anchor?.parentElement;
    if (!parent) return null;
    const powertoolsRoot = [...(parent.children || [])].find(
      el => el.getAttribute?.('data-agy-powertools-root') === 'titlebar-quick',
    );
    return { parent, before: powertoolsRoot || anchor };
  };

  const currentConversationId = () => {
    const match = String(window.location?.pathname || '').match(/^\/c\/([^/?#]+)/);
    if (!match) return '';
    try { return decodeURIComponent(match[1]); } catch { return match[1]; }
  };

  const popoverUrl = () => {
    if (!SIDECAR_URL) return '';
    try {
      const url = new URL(SIDECAR_URL);
      const cid = currentConversationId();
      if (cid) url.searchParams.set('conversationId', cid);
      else url.searchParams.delete('conversationId');
      return url.href;
    } catch { return SIDECAR_URL; }
  };

  const syncFrameSrc = () => {
    if (!open || !frame) return;
    const target = popoverUrl();
    if (target && frame.getAttribute('src') !== target) frame.setAttribute('src', target);
  };

  const setSidecarUrl = value => {
    if (typeof value !== 'string' || !value) return;
    SIDECAR_URL = value;
    syncFrameSrc();
  };

  const positionPopover = () => {
    if (!popover || !button) return;
    const rect = button.getBoundingClientRect();
    popover.style.top = `${Math.round(rect.bottom + 6)}px`;
    popover.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
  };

  const createPopover = () => {
    const el = document.createElement('div');
    el.dataset.docViewerTitlebarPopover = '';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '文档与图片预览');
    el.style.cssText = [
      'position:fixed',
      'top:44px',
      'right:12px',
      'width:min(480px, calc(100vw - 24px))',
      'height:min(520px, calc(100vh - 64px))',
      'display:none',
      'flex-direction:column',
      'z-index:9999',
      'border:1px solid var(--border, #d0d7de)',
      'border-radius:12px',
      'background:var(--card, #ffffff)',
      'color:var(--foreground, #1f2328)',
      'box-shadow:0 10px 28px rgba(0,0,0,.18)',
      'overflow:hidden',
      'font-family:var(--font-sans, system-ui, sans-serif)',
      '-webkit-app-region:no-drag',
      'app-region:no-drag',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = [
      'height:36px',
      'min-height:36px',
      'padding:0 6px 0 12px',
      'display:flex',
      'align-items:center',
      'justify-content:space-between',
      'border-bottom:1px solid var(--border, #d0d7de)',
      'font-size:12px',
      'font-weight:600',
      '-webkit-app-region:no-drag',
    ].join(';');
    const title = document.createElement('span');
    title.textContent = '文档与图片预览';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '✕';
    close.setAttribute('aria-label', '关闭文档与图片预览弹窗');
    close.style.cssText = [
      'width:26px',
      'height:26px',
      'padding:0',
      'border:0',
      'border-radius:6px',
      'background:transparent',
      'color:inherit',
      'font-size:13px',
      'line-height:1',
      'cursor:default',
      '-webkit-app-region:no-drag',
    ].join(';');
    close.addEventListener('click', event => {
      event?.stopPropagation?.();
      setOpen(false);
    });
    header.appendChild(title);
    header.appendChild(close);

    frame = document.createElement('iframe');
    frame.title = '文档与图片预览';
    frame.style.cssText = [
      'flex:1',
      'min-height:0',
      'width:100%',
      'border:0',
      'background:var(--background, #ffffff)',
      '-webkit-app-region:no-drag',
    ].join(';');

    el.appendChild(header);
    el.appendChild(frame);
    document.body.appendChild(el);
    positionPopover();
    return el;
  };

  const setOpen = next => {
    open = Boolean(next);
    if (open && !popover && document.body) popover = createPopover();
    if (popover) {
      popover.style.display = open ? 'flex' : 'none';
      popover.setAttribute('aria-hidden', String(!open));
      if (open) positionPopover();
    }
    if (open) syncFrameSrc();
    if (button) {
      const label = open ? '关闭文档与图片预览弹窗' : '打开文档与图片预览弹窗';
      if (button.getAttribute('aria-expanded') !== String(open)) {
        button.setAttribute('aria-expanded', String(open));
      }
      if (button.getAttribute('aria-pressed') !== String(open)) {
        button.setAttribute('aria-pressed', String(open));
      }
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      if (button.title !== label) button.title = label;
    }
  };

  const onDocumentClick = event => {
    if (!open) return;
    const target = event.target;
    if (button?.contains?.(target) || popover?.contains?.(target)) return;
    setOpen(false);
  };

  const onKeyDown = event => {
    if (open && event.key === 'Escape') setOpen(false);
  };

  const toggleOpen = event => {
    event?.stopPropagation?.();
    setOpen(!open);
  };

  const createButton = () => {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.testid = 'doc-viewer-titlebar-trigger';
    el.setAttribute('data-testid', 'doc-viewer-titlebar-trigger');
    el.setAttribute('aria-label', '打开文档与图片预览弹窗');
    el.setAttribute('aria-expanded', 'false');
    el.setAttribute('aria-pressed', 'false');
    el.title = '打开文档与图片预览弹窗';
    el.style.cssText = [
      'width:28px',
      'height:28px',
      'min-width:28px',
      'padding:0',
      'margin:0',
      'border:0',
      'border-radius:8px',
      'display:inline-flex',
      'align-items:center',
      'justify-content:center',
      'color:var(--foreground, currentColor)',
      'background:transparent',
      'cursor:default',
      '-webkit-app-region:no-drag',
      '-webkit-user-select:none',
      'user-select:none',
    ].join(';');
    el.addEventListener('click', toggleOpen);
    el.addEventListener('mouseenter', () => {
      el.style.background = 'var(--secondary, color-mix(in srgb, currentColor 10%, transparent))';
    });
    el.addEventListener('mouseleave', () => {
      el.style.background = 'transparent';
    });

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const paths = [
      'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z',
      'M14 2v6h6',
      'M8 13h8',
      'M8 17h5',
    ];
    for (const d of paths) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    }
    el.appendChild(svg);
    return el;
  };

  function sync() {
    if (disposed) return;
    const slot = getSlot();
    if (!slot) {
      button?.remove();
      return;
    }
    if (!button) button = createButton();
    if (button.parentElement !== slot.parent || button.nextElementSibling !== slot.before) {
      slot.parent.insertBefore(button, slot.before);
    }
    if (open && !popover && document.body) popover = createPopover();
    if (open && popover) positionPopover();
    const label = open ? '关闭文档与图片预览弹窗' : '打开文档与图片预览弹窗';
    if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    if (button.title !== label) button.title = label;
  }

  function scheduleSync() {
    if (disposed || scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      sync();
    }, 60);
  }

  const onPopState = () => { if (open) syncFrameSrc(); };
  const frameSyncTimer = setInterval(() => { if (open) syncFrameSrc(); }, 2000);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    observer?.disconnect();
    clearInterval(frameSyncTimer);
    window.removeEventListener?.('popstate', onPopState);
    document.removeEventListener?.('click', onDocumentClick, true);
    document.removeEventListener?.('keydown', onKeyDown, true);
    window.removeEventListener?.('resize', positionPopover);
    popover?.remove();
    button?.remove();
    popover = null;
    frame = null;
    button = null;
    if (globalThis.__docViewerTitlebar?.dispose === dispose) {
      delete globalThis.__docViewerTitlebar;
    }
  };

  globalThis.__docViewerTitlebar = { version: VERSION, sync, dispose, setOpen, setSidecarUrl, popoverUrl };
  document.addEventListener?.('click', onDocumentClick, true);
  document.addEventListener?.('keydown', onKeyDown, true);
  window.addEventListener?.('resize', positionPopover);
  window.addEventListener?.('popstate', onPopState);
  if (document.documentElement) {
    observer = new MutationObserver(scheduleSync);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'aria-selected', 'data-state', 'data-active'],
    });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      if (disposed || observer || !document.documentElement) return;
      observer = new MutationObserver(scheduleSync);
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-expanded', 'aria-selected', 'data-state', 'data-active'],
      });
      sync();
    }, { once: true });
  }
  sync();
}

function buildSidecarBaseUrl() {
  const port = process.env.ANTIGRAVITY_SIDECAR_WEB_PORT;
  if (!port) return '';
  const token = process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || '';
  return `plugin://doc-viewer--viewer-${port}/?token=${encodeURIComponent(token)}`;
}

// Only the host/token part is reused; the renderer always appends the *current*
// conversation id from the hub page URL, so switching conversations is tracked.
function findSidecarBaseUrl(targets) {
  const found = targets.find(target => target?.type === 'iframe'
    && /^plugin:\/\/doc-viewer--viewer-/i.test(target.url || ''));
  if (!found?.url) return '';
  try {
    const url = new URL(found.url);
    url.searchParams.delete('conversationId');
    return url.href;
  } catch { return found.url.split('?')[0]; }
}

function rendererSource(sidecarUrl) {
  return `(${titlebarRenderer.toString()})(${JSON.stringify({ sidecarUrl })});`;
}

function portFileCandidates() {
  return [
    process.env.ANTIGRAVITY_CDP_PORT_FILE,
    process.env.AGY_BROWSER_ACTIVE_PORT_FILE,
    process.env.APPDATA ? join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort') : '',
    join(homedir(), '.gemini', 'antigravity', 'DevToolsActivePort'),
  ].filter(Boolean);
}

function readDebugPort() {
  for (const path of portFileCandidates()) {
    let content;
    try { content = readFileSync(path, 'utf8'); } catch { continue; }
    const port = Number(content.split(/\r?\n/, 1)[0].trim());
    if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
  }
  throw new Error('未找到本机 Antigravity DevToolsActivePort');
}

async function listTargets(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`本机页面列表请求失败 (${response.status})`);
  const targets = await response.json();
  return Array.isArray(targets) ? targets : [];
}

function isAntigravityTarget(target) {
  if (target?.type !== 'page' || typeof target.url !== 'string') return false;
  let url;
  try { url = new URL(target.url); } catch { return false; }
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) return false;
  return /Antigravity/i.test(target.title || '') || /^\/(?:c\/|powertools(?:\/|$))/.test(url.pathname);
}

function connectCdp(rawUrl) {
  return new Promise((resolve, reject) => {
    let url;
    try { url = new URL(rawUrl); } catch { reject(new Error('无效的本机调试地址')); return; }
    if (url.protocol !== 'ws:' || !LOOPBACK_HOSTS.has(url.hostname)) {
      reject(new Error('拒绝连接非回环调试地址'));
      return;
    }
    if (typeof WebSocket !== 'function') {
      reject(new Error('当前 Node 运行时不支持 WebSocket'));
      return;
    }

    const socket = new WebSocket(url.href);
    const pending = new Map();
    const listeners = new Set();
    let sequence = 0;
    const connectTimer = setTimeout(() => {
      socket.close();
      reject(new Error('本机调试接口连接超时'));
    }, REQUEST_TIMEOUT_MS);

    socket.addEventListener('error', () => {
      clearTimeout(connectTimer);
      reject(new Error('本机调试接口不可用'));
    });
    socket.addEventListener('close', () => {
      for (const entry of pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('本机调试接口已断开'));
      }
      pending.clear();
      listeners.clear();
    });
    socket.addEventListener('message', event => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.id == null && message.method) {
        const params = message.params || {};
        for (const fn of [...listeners]) {
          try { fn(message.method, params); } catch {}
        }
        return;
      }
      const entry = pending.get(message.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
    socket.addEventListener('open', () => {
      clearTimeout(connectTimer);
      resolve({
        socket,
        onEvent(fn) {
          if (typeof fn !== 'function') return () => {};
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        send(method, params = {}) {
          if (socket.readyState !== WebSocket.OPEN) {
            return Promise.reject(new Error('本机调试接口已断开'));
          }
          return new Promise((resolveSend, rejectSend) => {
            const id = ++sequence;
            const timer = setTimeout(() => {
              pending.delete(id);
              rejectSend(new Error(`${method} 执行超时`));
            }, REQUEST_TIMEOUT_MS);
            pending.set(id, { resolve: resolveSend, reject: rejectSend, timer });
            socket.send(JSON.stringify({ id, method, params }));
          });
        },
      });
    });
  });
}

export function startTitlebarIntegration({ logger = console } = {}) {
  let stopped = false;
  let timer = null;
  let ticking = false;
  let lastError = '';
  let lastSidecarUrl = '';
  let currentSidecarUrl = '';
  const clients = new Map();
  const connecting = new Set();
  const reinjectTimers = new Map();

  const reportError = error => {
    const message = String(error?.message || error);
    if (!message || message === lastError) return;
    lastError = message;
    logger.error(`[doc-viewer titlebar] ${message}`);
  };

  const clearReinjectTimer = id => {
    const pendingTimer = reinjectTimers.get(id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      reinjectTimers.delete(id);
    }
  };

  const ensureInjected = async (client, sidecarUrl) => {
    if (stopped || !client || client.socket?.readyState !== WebSocket.OPEN) return;
    const urlLiteral = JSON.stringify(typeof sidecarUrl === 'string' ? sidecarUrl : '');
    try {
      const check = await client.send('Runtime.evaluate', {
        expression: `(() => { const api = globalThis.__docViewerTitlebar; if (!api || api.version !== '6') return false; const nextUrl = ${urlLiteral}; if (nextUrl) api.setSidecarUrl?.(nextUrl); api.sync?.(); return true; })()`,
        returnByValue: true,
      });
      if (stopped || check?.result?.value === true) return;
      if (check?.exceptionDetails) return;
      await client.send('Runtime.evaluate', {
        expression: rendererSource(sidecarUrl),
        returnByValue: true,
      });
    } catch {}
  };

  const scheduleEnsure = (id, client) => {
    if (stopped) return;
    clearReinjectTimer(id);
    const t = setTimeout(() => {
      reinjectTimers.delete(id);
      if (stopped || clients.get(id) !== client) return;
      void ensureInjected(client, currentSidecarUrl);
    }, 80);
    reinjectTimers.set(id, t);
  };

  const detach = async (id, dispose = true) => {
    clearReinjectTimer(id);
    const client = clients.get(id);
    if (!client) return;
    clients.delete(id);
    if (dispose) {
      try {
        await client.send('Runtime.evaluate', {
          expression: 'globalThis.__docViewerTitlebar?.dispose?.()',
          returnByValue: true,
        });
      } catch {}
    }
    try { client.socket.close(); } catch {}
  };

  const attach = async (target, sidecarUrl) => {
    if (connecting.has(target.id) || clients.has(target.id)) return;
    connecting.add(target.id);
    let client = null;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      if (stopped) {
        client.socket.close();
        return;
      }
      clients.set(target.id, client);
      client.socket.addEventListener('close', () => {
        clearReinjectTimer(target.id);
        if (clients.get(target.id) === client) clients.delete(target.id);
      });
      client.onEvent((method, params) => {
        if (method === 'Page.loadEventFired' || (method === 'Page.frameNavigated' && !params?.frame?.parentId)) {
          scheduleEnsure(target.id, client);
        }
      });
      await client.send('Page.enable').catch(() => {});
      const source = rendererSource(sidecarUrl);
      await client.send('Page.addScriptToEvaluateOnNewDocument', { source });
      const result = await client.send('Runtime.evaluate', {
        expression: source,
        returnByValue: true,
      });
      if (result?.exceptionDetails) throw new Error('标题栏脚本执行失败');
      lastError = '';
    } catch (error) {
      clearReinjectTimer(target.id);
      if (client) {
        clients.delete(target.id);
        try { client.socket.close(); } catch {}
      }
      reportError(error);
    } finally {
      connecting.delete(target.id);
    }
  };

  const syncTargets = async () => {
    const port = readDebugPort();
    const targets = await listTargets(port);
    const hubs = targets.filter(isAntigravityTarget);
    const sidecarUrl = findSidecarBaseUrl(targets) || buildSidecarBaseUrl();
    if (sidecarUrl) currentSidecarUrl = sidecarUrl;
    const activeIds = new Set(hubs.map(target => target.id));
    await Promise.all([...clients.keys()].map(id => (
      activeIds.has(id) ? Promise.resolve() : detach(id)
    )));
    const existingIds = new Set(clients.keys());
    await Promise.all(hubs.map(target => attach(target, currentSidecarUrl)));
    await Promise.all([...existingIds].map(id => {
      const client = clients.get(id);
      return client ? ensureInjected(client, currentSidecarUrl) : Promise.resolve();
    }));
    if (sidecarUrl && sidecarUrl !== lastSidecarUrl) {
      lastSidecarUrl = sidecarUrl;
      const expression = `globalThis.__docViewerTitlebar?.setSidecarUrl?.(${JSON.stringify(sidecarUrl)})`;
      await Promise.all([...clients.values()].map(client => (
        client.send('Runtime.evaluate', { expression, returnByValue: true }).catch(() => {})
      )));
    }
  };

  const tick = async () => {
    if (stopped || ticking) return;
    ticking = true;
    try {
      await syncTargets();
    } catch (error) {
      reportError(error);
    } finally {
      ticking = false;
      if (!stopped) timer = setTimeout(tick, POLL_INTERVAL_MS);
    }
  };

  void tick();

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    for (const t of reinjectTimers.values()) clearTimeout(t);
    reinjectTimers.clear();
    for (const id of [...clients.keys()]) void detach(id);
  };
}
