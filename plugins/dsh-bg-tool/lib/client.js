window.__ModuleLoader__.load({ id: "@local/dsh-bg-tool", factory: (require) => {
var __modules = Object.create(null); var __cache = Object.create(null);
__modules["./index.js"] = function(module, exports, require, __load_) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inject = exports.apply = void 0;
const React = require("react");

exports.inject = ['slots'];

const ROUTE = '/_dsh/bg-tool/settings';
const MODELS = [
  'birefnet-general',
  'birefnet-portrait',
  'isnet-general-use',
  'u2net_human_seg',
  'u2net',
  'u2netp',
];
const DEFAULTS = {
  generalModel: 'birefnet-general',
  portraitModel: 'birefnet-portrait',
  fastModel: 'u2netp',
  outputDir: 'E:\\ProjectCode\\DeepSeekHarnessWorkbook\\.bg-tools\\output',
  autoStartServer: true,
};

const CSS = '.bg-settings{display:grid;gap:14px;max-width:900px;padding:8px 2px 32px;color:var(--dsw-alias-label-primary)}' +
  '.bg-panel{display:grid;gap:12px;padding:15px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-shadow-lv1)}' +
  '.bg-panel-title{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}' +
  '.bg-panel-title h3{font-size:14px;margin:0}' +
  '.bg-panel-title p{font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary);margin:4px 0 0;max-width:620px}' +
  '.bg-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}' +
  '.bg-field{display:grid;gap:5px;font-size:12px}' +
  '.bg-field>span{color:var(--dsw-alias-label-secondary)}' +
  '.bg-field select,.bg-field input[type=text]{padding:7px 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px;min-width:0}' +
  '.bg-field input[type=checkbox]{width:16px;height:16px;accent-color:var(--dsw-alias-state-business-primary);justify-self:start}' +
  '.bg-alert{padding:9px 12px;border-radius:10px;font-size:12px;line-height:1.5}' +
  '.bg-alert.error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-label)}' +
  '.bg-alert.success{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-label)}' +
  '.bg-settings-footer{display:flex;justify-content:flex-end;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1)}' +
  '.bg-save{padding:8px 18px;border:none;border-radius:9px;background:var(--dsw-alias-state-business-primary);color:#fff;font-size:13px;font-weight:600;cursor:pointer}' +
  '.bg-save:disabled{opacity:.55;cursor:wait}' +
  '.bg-save:not(:disabled):hover{filter:brightness(1.08)}';

function installStyles() {
  const style = document.createElement('style');
  style.dataset.pluginCss = 'dsh-bg-tool';
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => { style.remove(); };
}

async function api(init) {
  const response = await fetch(ROUTE, { credentials: 'same-origin', ...init });
  const body = await response.json();
  if (!response.ok || !body.ok) {
    throw new Error(body?.error?.message ?? `request failed with HTTP ${response.status}`);
  }
  return body.value;
}

function Field({ label, children }) {
  return React.createElement('label', { className: 'bg-field' },
    React.createElement('span', null, label),
    children);
}

function SettingsSection() {
  const [status, setStatus] = React.useState('loading');
  const [draft, setDraft] = React.useState(null);
  const [revision, setRevision] = React.useState(0);
  const [writable, setWritable] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    api()
      .then((snapshot) => {
        if (!alive) return;
        setDraft({ ...DEFAULTS, ...(snapshot.settings?.value ?? {}) });
        setRevision(snapshot.settings?.revision ?? 0);
        setWritable(snapshot.writable === true);
        setStatus('ready');
      })
      .catch((err) => {
        if (!alive) return;
        setError(String(err?.message ?? err));
        setStatus('error');
      });
    return () => { alive = false; };
  }, []);

  const update = (key) => (event) => {
    setDraft((d) => ({ ...d, [key]: event.target.value }));
    setSaved(false);
  };
  const toggleAutoStart = (event) => {
    setDraft((d) => ({ ...d, autoStartServer: event.target.checked }));
    setSaved(false);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const snapshot = await api({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', expectedRevision: revision, value: draft }),
      });
      setRevision(snapshot.settings.revision);
      setSaved(true);
    } catch (err) {
      setError(String(err?.message ?? err));
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading') {
    return React.createElement('p', { className: 'bg-alert' }, '加载中…');
  }
  if (status === 'error') {
    return React.createElement('div', { className: 'bg-settings' },
      React.createElement('div', { className: 'bg-alert error' }, String(error)),
      React.createElement('button', { className: 'bg-save', onClick: () => window.location.reload() }, '重试'));
  }

  const select = (key, label) => React.createElement(Field, { label },
    React.createElement('select', { value: draft[key], onChange: update(key), disabled: !writable || busy },
      MODELS.map((m) => React.createElement('option', { key: m, value: m }, m))));

  return React.createElement('div', { className: 'bg-settings' },
    React.createElement('section', { className: 'bg-panel' },
      React.createElement('div', { className: 'bg-panel-title' },
        React.createElement('div', null,
          React.createElement('h3', null, '抠图服务'),
          React.createElement('p', null, '本地 rembg GPU 抠图服务配置。模型切换即时生效（下一次调用加载新模型，约 7 秒）；GPU 服务器随 DSH 一起启动与停止。'))),
      error === null ? null : React.createElement('div', { className: 'bg-alert error' }, String(error)),
      saved ? React.createElement('div', { className: 'bg-alert success' }, '已保存，下一次抠图生效。') : null,
      React.createElement('div', { className: 'bg-form-grid' },
        select('generalModel', '通用模型 (general)'),
        select('portraitModel', '人像模型 (portrait)'),
        select('fastModel', '快速模型 (fast)'),
        React.createElement(Field, { label: '输出目录 (outputDir)' },
          React.createElement('input', {
            type: 'text',
            value: draft.outputDir,
            onChange: update('outputDir'),
            disabled: !writable || busy,
          })),
        React.createElement(Field, { label: '自动启动 GPU 服务 (autoStartServer)' },
          React.createElement('input', {
            type: 'checkbox',
            checked: draft.autoStartServer === true,
            onChange: toggleAutoStart,
            disabled: !writable || busy,
          }))),
      React.createElement('div', { className: 'bg-settings-footer' },
        React.createElement('button', { className: 'bg-save', onClick: save, disabled: !writable || busy },
          busy ? '保存中…' : '保存配置'))));
}

exports.apply = function(ctx) {
  ctx.effect(installStyles, 'dsh-bg-tool: styles');
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'bg-tool',
    order: 40,
    label: () => '背景抠图',
  }, SettingsSection));
};
};
function __resolve(from, request) {
  if (!request.startsWith(".")) return request;
  var parts = from.slice(2).split("/"); parts.pop();
  for (var part of request.split("/")) { if (part === "." || part === "") continue; if (part === "..") parts.pop(); else parts.push(part); }
  return "./" + parts.join("/");
}
function __load(id) {
  if (__modules[id] === undefined) return require(id);
  if (__cache[id] !== undefined) return __cache[id].exports;
  var module = __cache[id] = { exports: {} };
  __modules[id](module, module.exports, require, function(request) { var resolved = __resolve(id, request); return __modules[resolved] === undefined ? require(request) : __load(resolved); });
  return module.exports;
}
return __load("./index.js"); } });
