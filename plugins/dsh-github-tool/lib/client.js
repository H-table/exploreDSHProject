window.__ModuleLoader__.load({ id: "@local/dsh-github-tool", factory: (require) => {
var __modules = Object.create(null); var __cache = Object.create(null);
__modules["./index.js"] = function(module, exports, require, __load_) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inject = exports.apply = void 0;
const React = require("react");

exports.inject = ['slots'];

const ROUTE = '/_dsh/github-tool/settings';
const DEFAULTS = {
  apiBase: 'https://api.github.com',
  username: '',
  defaultRepo: '',
  defaultBranch: 'main',
  proxy: '',
  credential: 'GITHUB_TOKEN',
  defaultCommitMessage: 'chore: update via DSH',
};

const CSS = '.gh-settings{display:grid;gap:14px;max-width:900px;padding:8px 2px 32px;color:var(--dsw-alias-label-primary)}' +
  '.gh-panel{display:grid;gap:12px;padding:15px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-shadow-lv1)}' +
  '.gh-panel-title{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}' +
  '.gh-panel-title h3{font-size:14px;margin:0}' +
  '.gh-panel-title p{font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary);margin:4px 0 0;max-width:620px}' +
  '.gh-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}' +
  '.gh-field{display:grid;gap:5px;font-size:12px}' +
  '.gh-field>span{color:var(--dsw-alias-label-secondary)}' +
  '.gh-field input[type=text],.gh-field input[type=password],.gh-field select{padding:7px 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px;min-width:0}' +
  '.gh-badge{font-size:11px;padding:3px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1)}' +
  '.gh-badge.ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-label)}' +
  '.gh-badge.missing{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-label)}' +
  '.gh-alert{padding:9px 12px;border-radius:10px;font-size:12px;line-height:1.5}' +
  '.gh-alert.error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-label)}' +
  '.gh-alert.success{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-label)}' +
  '.gh-settings-footer{display:flex;justify-content:flex-end;gap:10px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1)}' +
  '.gh-save{padding:8px 18px;border:none;border-radius:9px;background:var(--dsw-alias-state-business-primary);color:#fff;font-size:13px;font-weight:600;cursor:pointer}' +
  '.gh-save:disabled{opacity:.55;cursor:wait}' +
  '.gh-save:not(:disabled):hover{filter:brightness(1.08)}';

function installStyles() {
  const style = document.createElement('style');
  style.dataset.pluginCss = 'dsh-github-tool';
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
  return React.createElement('label', { className: 'gh-field' },
    React.createElement('span', null, label),
    children);
}

function SettingsSection() {
  const [status, setStatus] = React.useState('loading');
  const [draft, setDraft] = React.useState(null);
  const [revision, setRevision] = React.useState(0);
  const [writable, setWritable] = React.useState(false);
  const [cred, setCred] = React.useState({ configured: false });
  const [token, setToken] = React.useState('');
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
        setCred(snapshot.credential ?? { configured: false });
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

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      let snapshot = await api({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', expectedRevision: revision, value: draft }),
      });
      if (token.trim().length > 0) {
        snapshot = await api({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'credential', ref: draft.credential || 'GITHUB_TOKEN', value: token.trim() }),
        });
        setToken('');
      }
      setRevision(snapshot.settings.revision);
      setCred(snapshot.credential ?? { configured: false });
      setSaved(true);
    } catch (err) {
      setError(String(err?.message ?? err));
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading') {
    return React.createElement('p', { className: 'gh-alert' }, '加载中…');
  }
  if (status === 'error') {
    return React.createElement('div', { className: 'gh-settings' },
      React.createElement('div', { className: 'gh-alert error' }, String(error)),
      React.createElement('button', { className: 'gh-save', onClick: () => window.location.reload() }, '重试'));
  }

  return React.createElement('div', { className: 'gh-settings' },
    React.createElement('section', { className: 'gh-panel' },
      React.createElement('div', { className: 'gh-panel-title' },
        React.createElement('div', null,
          React.createElement('h3', null, 'GitHub 接入'),
          React.createElement('p', null, '配置 GitHub API 连接与默认仓库。Token 通过凭据系统加密存储（凭据引用 ' + (draft.credential || 'GITHUB_TOKEN') + '），不会出现在配置文件中。代理格式如 127.0.0.1:7897。')),
        React.createElement('span', { className: 'gh-badge ' + (cred.configured ? 'ok' : 'missing') },
          cred.configured ? 'Token 已配置' : 'Token 未配置')),
      error === null ? null : React.createElement('div', { className: 'gh-alert error' }, String(error)),
      saved ? React.createElement('div', { className: 'gh-alert success' }, '已保存。') : null,
      React.createElement('div', { className: 'gh-form-grid' },
        React.createElement(Field, { label: 'API 地址 (apiBase)' },
          React.createElement('input', { type: 'text', value: draft.apiBase, onChange: update('apiBase'), disabled: !writable || busy })),
        React.createElement(Field, { label: '用户名 (username)' },
          React.createElement('input', { type: 'text', value: draft.username, onChange: update('username'), disabled: !writable || busy })),
        React.createElement(Field, { label: '默认仓库 (defaultRepo)' },
          React.createElement('input', { type: 'text', value: draft.defaultRepo, onChange: update('defaultRepo'), disabled: !writable || busy })),
        React.createElement(Field, { label: '默认分支 (defaultBranch)' },
          React.createElement('input', { type: 'text', value: draft.defaultBranch, onChange: update('defaultBranch'), disabled: !writable || busy })),
        React.createElement(Field, { label: '代理 (proxy，可选)' },
          React.createElement('input', { type: 'text', value: draft.proxy, onChange: update('proxy'), placeholder: '127.0.0.1:7897', disabled: !writable || busy })),
        React.createElement(Field, { label: '凭据引用 (credential)' },
          React.createElement('input', { type: 'text', value: draft.credential, onChange: update('credential'), disabled: !writable || busy })),
        React.createElement(Field, { label: '默认提交信息 (defaultCommitMessage)' },
          React.createElement('input', { type: 'text', value: draft.defaultCommitMessage, onChange: update('defaultCommitMessage'), disabled: !writable || busy })),
        React.createElement(Field, { label: 'GitHub Token（留空则不修改）' },
          React.createElement('input', { type: 'password', value: token, onChange: (e) => setToken(e.target.value), placeholder: 'ghp_...', disabled: !writable || busy }))),
      React.createElement('div', { className: 'gh-settings-footer' },
        React.createElement('button', { className: 'gh-save', onClick: save, disabled: !writable || busy },
          busy ? '保存中…' : '保存配置'))));
}

exports.apply = function(ctx) {
  ctx.effect(installStyles, 'dsh-github-tool: styles');
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'github-tool',
    order: 50,
    label: () => 'GitHub',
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
