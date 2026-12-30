/**
 * 参考 JS-Slash-Runner (TavernHelper / 酒馆助手) 的公开 API 规范构建的轻量沙盒兼容层：
 * https://gitlab.com/novi028/JS-Slash-Runner
 *
 * 运行在严格隔离的 `sandbox="allow-scripts"` iframe 内部（无同源权限、无 `connect-src`），
 * 让绝大多数基于 JS-Slash-Runner / 酒馆助手开发的角色卡自带独立小手机插件
 * （如「龙族小手机」以及其他卡内独立小手机）都能正常初始化、读写自己的变量、响应按钮与事件。
 */

export interface TavernHelperBridgeButton {
  name: string;
  visible: boolean;
}

export interface TavernHelperBridgeMessage {
  message_id: number;
  name: string;
  role: 'user' | 'assistant' | 'system';
  message: string;
  is_hidden: boolean;
  swipe_id: number;
  swipes: string[];
}

export interface TavernHelperBridgeVariables {
  global?: Record<string, unknown>;
  chat?: Record<string, unknown>;
  script?: Record<string, unknown>;
  character?: Record<string, unknown>;
  message?: Record<string, unknown>;
}

export interface TavernHelperBridgePayload {
  scriptId: string;
  scriptName: string;
  characterName: string;
  characterAvatar?: string;
  userName: string;
  buttons: TavernHelperBridgeButton[];
  messages: TavernHelperBridgeMessage[];
  initialVariables: TavernHelperBridgeVariables;
}

/** 生成注入沙盒 iframe <head> 的 JS-Slash-Runner / TavernHelper 兼容层脚本源码 */
export function buildTavernHelperShimJs(options: {
  token: string;
  autoOpenPhone: boolean;
  bridgeJsonEscaped: string;
}): string {
  const { token, autoOpenPhone, bridgeJsonEscaped } = options;

  return `(function installNocturneTavernHelperShim() {
    var TOKEN = ${JSON.stringify(token)};
    var AUTO_OPEN = ${JSON.stringify(autoOpenPhone)};
    var BRIDGE = ${bridgeJsonEscaped};

    function showError(msg) {
      try {
        var el = document.getElementById('nocturne-script-error');
        if (el) {
          el.textContent = '角色卡小手机运行提示：' + String(msg || '未知错误');
          el.style.display = 'block';
        }
        parent.postMessage({ type: 'nocturne-phone-error', token: TOKEN, message: String(msg || '') }, '*');
      } catch (_) {}
    }

    window.addEventListener('error', function (e) {
      if (e && e.message) showError(e.message);
    });
    window.addEventListener('unhandledrejection', function (e) {
      var reason = e && e.reason;
      if (reason) showError(reason.message || String(reason));
    });

    // 安全内存态 storage（不透明 origin 下访问 localStorage 会抛 SecurityError）
    function makeMemStorage() {
      var store = Object.create(null);
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
        setItem: function (k, v) { store[String(k)] = String(v); },
        removeItem: function (k) { delete store[String(k)]; },
        clear: function () { store = Object.create(null); },
        key: function (i) { var keys = Object.keys(store); return keys[i] || null; },
        get length() { return Object.keys(store).length; }
      };
    }
    try { void window.localStorage; } catch (_) {
      try { Object.defineProperty(window, 'localStorage', { value: makeMemStorage(), configurable: true }); } catch (__) {}
    }
    try { void window.sessionStorage; } catch (_) {
      try { Object.defineProperty(window, 'sessionStorage', { value: makeMemStorage(), configurable: true }); } catch (__) {}
    }
    // 屏蔽隔离环境中不可用的 indexedDB，让插件立即走内存存储回退路径
    try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (_) {}

    function clone(val) {
      if (val === undefined) return undefined;
      try { return JSON.parse(JSON.stringify(val)); } catch (_) { return val; }
    }
    function isPlainObj(v) {
      return v !== null && typeof v === 'object' && !Array.isArray(v);
    }
    function deepMerge(target, source) {
      var out = isPlainObj(target) ? clone(target) : {};
      if (!isPlainObj(source)) return out;
      var keys = Object.keys(source);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        if (isPlainObj(source[k]) && isPlainObj(out[k])) {
          out[k] = deepMerge(out[k], source[k]);
        } else {
          out[k] = clone(source[k]);
        }
      }
      return out;
    }
    function getByPath(obj, pathStr) {
      if (!obj || !pathStr) return undefined;
      var parts = String(pathStr).split('.');
      var cur = obj;
      for (var i = 0; i < parts.length; i++) {
        if (cur == null || typeof cur !== 'object') return undefined;
        cur = cur[parts[i]];
      }
      return cur;
    }
    function setByPath(obj, pathStr, val) {
      if (!isPlainObj(obj) || !pathStr) return;
      var parts = String(pathStr).split('.');
      var cur = obj;
      for (var i = 0; i < parts.length - 1; i++) {
        var p = parts[i];
        if (p === '__proto__' || p === 'constructor' || p === 'prototype') return;
        if (!isPlainObj(cur[p])) cur[p] = {};
        cur = cur[p];
      }
      var leaf = parts[parts.length - 1];
      if (leaf === '__proto__' || leaf === 'constructor' || leaf === 'prototype') return;
      cur[leaf] = clone(val);
    }
    function deleteByPath(obj, pathStr) {
      if (!isPlainObj(obj) || !pathStr) return false;
      var parts = String(pathStr).split('.');
      var cur = obj;
      for (var i = 0; i < parts.length - 1; i++) {
        cur = cur[parts[i]];
        if (!isPlainObj(cur)) return false;
      }
      var leaf = parts[parts.length - 1];
      if (Object.prototype.hasOwnProperty.call(cur, leaf)) {
        delete cur[leaf];
        return true;
      }
      return false;
    }

    // ---------- 轻量提示 toast（对应酒馆内置 toastr） ----------
    var toastTimer = null;
    function showToast(kind, message, title) {
      try {
        var text = title ? (String(title) + '：' + String(message || '')) : String(message || '');
        if (!text) return;
        var host = document.getElementById('nocturne-toast');
        if (!host) {
          host = document.createElement('div');
          host.id = 'nocturne-toast';
          host.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483646;max-width:min(360px,calc(100vw - 24px));padding:8px 14px;border-radius:999px;font:12px/1.4 sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.22);pointer-events:none;transition:opacity .2s ease;';
          (document.body || document.documentElement).appendChild(host);
        }
        var palette = {
          success: ['rgba(30,78,65,.94)', '#e8faf3'],
          error: ['rgba(128,36,48,.94)', '#ffeef0'],
          warning: ['rgba(122,84,26,.94)', '#fff7e0'],
          info: ['rgba(28,44,58,.92)', '#eef5fb']
        };
        var pair = palette[kind] || palette.info;
        host.style.background = pair[0];
        host.style.color = pair[1];
        host.style.opacity = '1';
        host.textContent = text;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { if (host) host.style.opacity = '0'; }, 2800);
      } catch (_) {}
    }
    if (!window.toastr) {
      window.toastr = Object.freeze({
        info: function (m, t) { showToast('info', m, t); },
        success: function (m, t) { showToast('success', m, t); },
        warning: function (m, t) { showToast('warning', m, t); },
        error: function (m, t) { showToast('error', m, t); },
        clear: function () { var h = document.getElementById('nocturne-toast'); if (h) h.style.opacity = '0'; },
        options: {}
      });
    }

    // ---------- 状态容器（变量 / 消息 / 按钮 / 提示词注入 / 宏） ----------
    var initVars = BRIDGE.initialVariables || {};
    var variableStores = {
      global: isPlainObj(initVars.global) ? clone(initVars.global) : {},
      chat: isPlainObj(initVars.chat) ? clone(initVars.chat) : {},
      script: isPlainObj(initVars.script) ? clone(initVars.script) : {},
      character: isPlainObj(initVars.character) ? clone(initVars.character) : {},
      message: isPlainObj(initVars.message) ? clone(initVars.message) : {},
      preset: {},
      extension: {}
    };
    var messages = Array.isArray(BRIDGE.messages) ? clone(BRIDGE.messages) : [];
    var scriptInfo = '';
    var scriptButtons = Array.isArray(BRIDGE.buttons) ? clone(BRIDGE.buttons) : [];
    var prompts = Object.create(null);
    var macroRegs = [];
    var globalsRegistry = Object.create(null);
    var audioSettings = { bgm: { muted: false, volume: 0.7 }, ambient: { muted: false, volume: 0.5 } };
    var syncVarsTimer = null;

    function scheduleSyncVariables() {
      if (syncVarsTimer) clearTimeout(syncVarsTimer);
      syncVarsTimer = setTimeout(function () {
        try {
          parent.postMessage({
            type: 'nocturne-th-vars',
            token: TOKEN,
            vars: {
              global: variableStores.global,
              chat: variableStores.chat,
              script: variableStores.script,
              character: variableStores.character,
              message: variableStores.message
            }
          }, '*');
        } catch (_) {}
      }, 280);
    }

    function resolveVarBucket(option) {
      var type = (option && option.type) ? String(option.type).toLowerCase() : 'chat';
      if (type === 'global') return 'global';
      if (type === 'script') return 'script';
      if (type === 'character') return 'character';
      if (type === 'message') return 'message';
      if (type === 'preset') return 'preset';
      if (type === 'extension') return 'extension';
      return 'chat';
    }

    // ---------- 事件系统（tavern_events / iframe_events） ----------
    var TAVERN_EVENTS = Object.freeze({
      APP_READY: 'app_ready',
      EXTRAS_CONNECTED: 'extras_connected',
      MESSAGE_SENT: 'message_sent',
      MESSAGE_RECEIVED: 'message_received',
      MESSAGE_EDITED: 'message_edited',
      MESSAGE_DELETED: 'message_deleted',
      MESSAGE_UPDATED: 'message_updated',
      MESSAGE_SWIPED: 'message_swiped',
      MESSAGE_FILE_EMBEDDED: 'message_file_embedded',
      CHARACTER_MESSAGE_RENDERED: 'character_message_rendered',
      USER_MESSAGE_RENDERED: 'user_message_rendered',
      CHAT_CHANGED: 'chat_changed',
      CHAT_CREATED: 'chat_created',
      CHARACTER_EDITED: 'character_edited',
      CHARACTER_DELETED: 'character_deleted',
      GENERATION_STARTED: 'generation_started',
      GENERATION_AFTER_COMMANDS: 'generation_after_commands',
      GENERATE_BEFORE_COMBINE_PROMPTS: 'generate_before_combine_prompts',
      CHAT_COMPLETION_PROMPT_READY: 'chat_completion_prompt_ready',
      GENERATION_STOPPED: 'generation_stopped',
      GENERATION_ENDED: 'generation_ended',
      STREAM_TOKEN_RECEIVED: 'stream_token_received',
      WORLDINFO_UPDATED: 'worldinfo_updated',
      SETTINGS_UPDATED: 'settings_updated',
      PRESET_CHANGED: 'preset_changed'
    });

    var IFRAME_EVENTS = Object.freeze({
      MESSAGE_IFRAME_RENDER_STARTED: 'message_iframe_render_started',
      MESSAGE_IFRAME_RENDER_ENDED: 'message_iframe_render_ended',
      GENERATION_STARTED: 'js_generation_started',
      GENERATION_ENDED: 'js_generation_ended',
      STREAM_TOKEN_RECEIVED_FULLY: 'js_stream_token_received_fully',
      STREAM_TOKEN_RECEIVED_INCREMENTALLY: 'js_stream_token_received_incrementally',
      STREAM_TOKEN_RECEIVED: 'js_stream_token_received'
    });

    var listeners = Object.create(null);

    function makeDisposer(name, handler) {
      var stop = function () { eventRemoveListener(name, handler); };
      return { stop: stop, unsubscribe: stop };
    }
    function eventOn(name, handler) {
      if (!name || typeof handler !== 'function') return makeDisposer('', null);
      if (!listeners[name]) listeners[name] = [];
      listeners[name].push(handler);
      return makeDisposer(name, handler);
    }
    function eventMakeFirst(name, handler) {
      if (!name || typeof handler !== 'function') return makeDisposer('', null);
      if (!listeners[name]) listeners[name] = [];
      listeners[name].unshift(handler);
      return makeDisposer(name, handler);
    }
    function eventMakeLast(name, handler) {
      return eventOn(name, handler);
    }
    function eventOnce(name, handler) {
      if (!name || typeof handler !== 'function') return makeDisposer('', null);
      var wrapped = function () {
        eventRemoveListener(name, wrapped);
        return handler.apply(null, arguments);
      };
      return eventOn(name, wrapped);
    }
    function eventRemoveListener(name, handler) {
      if (!name || !listeners[name]) return;
      if (!handler) { delete listeners[name]; return; }
      listeners[name] = listeners[name].filter(function (fn) { return fn !== handler; });
    }
    function eventClearEvent(name) {
      if (name && listeners[name]) delete listeners[name];
    }
    function eventClearAll() {
      listeners = Object.create(null);
    }
    function eventEmit(name) {
      var args = Array.prototype.slice.call(arguments, 1);
      var list = (listeners[name] || []).slice();
      for (var i = 0; i < list.length; i++) {
        try { list[i].apply(null, args); } catch (_) {}
      }
    }
    async function eventEmitAndWait(name) {
      var args = Array.prototype.slice.call(arguments, 1);
      var list = (listeners[name] || []).slice();
      for (var i = 0; i < list.length; i++) {
        try { await list[i].apply(null, args); } catch (_) {}
      }
    }
    function getButtonEvent(name) {
      return 'button:' + String(name || '');
    }
    function eventOnButton(name, handler) {
      return eventOn(getButtonEvent(name), handler);
    }

    // ---------- 变量系统（完整对齐 JS-Slash-Runner 常用接口） ----------
    function getVariables(option) {
      return clone(variableStores[resolveVarBucket(option)] || {});
    }
    function getAllVariables() {
      return deepMerge(
        deepMerge(variableStores.global, variableStores.character),
        deepMerge(variableStores.chat, variableStores.message)
      );
    }
    function replaceVariables(vars, option) {
      var bucket = resolveVarBucket(option);
      variableStores[bucket] = isPlainObj(vars) ? clone(vars) : {};
      scheduleSyncVariables();
      return clone(variableStores[bucket]);
    }
    function updateVariablesWith(updater, option) {
      var bucket = resolveVarBucket(option);
      if (typeof updater !== 'function') return clone(variableStores[bucket]);
      var draft = clone(variableStores[bucket]);
      var result = updater(draft);
      if (isPlainObj(result)) variableStores[bucket] = clone(result);
      else if (isPlainObj(draft)) variableStores[bucket] = draft;
      scheduleSyncVariables();
      return clone(variableStores[bucket]);
    }
    function insertOrAssignVariables(vars, option) {
      var bucket = resolveVarBucket(option);
      variableStores[bucket] = deepMerge(variableStores[bucket], vars);
      scheduleSyncVariables();
      return clone(variableStores[bucket]);
    }
    function insertVariables(vars, option) {
      var bucket = resolveVarBucket(option);
      var cur = clone(variableStores[bucket]);
      if (isPlainObj(vars)) {
        var keys = Object.keys(vars);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (!Object.prototype.hasOwnProperty.call(cur, k)) cur[k] = clone(vars[k]);
        }
      }
      variableStores[bucket] = cur;
      scheduleSyncVariables();
      return clone(cur);
    }
    function deleteVariable(pathStr, option) {
      var bucket = resolveVarBucket(option);
      var deleted = deleteByPath(variableStores[bucket], pathStr);
      if (deleted) scheduleSyncVariables();
      return { variables: clone(variableStores[bucket]), delete_occurred: deleted };
    }
    function registerVariableSchema() { return true; }

    // ---------- 聊天消息（支持 range / -1 / 过滤 / 写入） ----------
    function resolveRangeBounds(range, total) {
      if (total <= 0) return [0, -1];
      var last = total - 1;
      if (range === undefined || range === null || range === '') return [0, last];
      if (typeof range === 'number') {
        var idx = range < 0 ? Math.max(0, total + range) : Math.min(last, range);
        return [idx, idx];
      }
      var text = String(range).replace(/\\{\\{lastMessageId\\}\\}/gi, String(last)).trim();
      var parts = text.split('-');
      if (parts.length === 1) {
        var single = Number(parts[0]);
        if (isNaN(single)) return [0, last];
        var sIdx = single < 0 ? Math.max(0, total + single) : Math.min(last, single);
        return [sIdx, sIdx];
      }
      var start = Number(parts[0]);
      var end = Number(parts[1]);
      if (isNaN(start)) start = 0;
      if (isNaN(end)) end = last;
      start = Math.max(0, Math.min(last, start));
      end = Math.max(start, Math.min(last, end));
      return [start, end];
    }

    function getChatMessages(range, option) {
      var bounds = resolveRangeBounds(range, messages.length);
      var roleFilter = (option && option.role && option.role !== 'all') ? String(option.role) : '';
      var includeSwipes = !option || option.include_swipes !== false;
      var out = [];
      for (var i = bounds[0]; i <= bounds[1]; i++) {
        var m = messages[i];
        if (!m) continue;
        if (roleFilter && m.role !== roleFilter) continue;
        var item = clone(m);
        if (!includeSwipes) { delete item.swipes; delete item.swipe_id; }
        out.push(item);
      }
      return out;
    }
    function getLastMessageId() { return messages.length > 0 ? messages.length - 1 : 0; }
    function getCurrentMessageId() { return getLastMessageId(); }
    async function setChatMessages(updates) {
      if (!Array.isArray(updates)) return;
      for (var i = 0; i < updates.length; i++) {
        var u = updates[i];
        if (!u || typeof u.message_id !== 'number') continue;
        var target = messages[u.message_id];
        if (!target) continue;
        if (typeof u.message === 'string') target.message = u.message;
        if (typeof u.is_hidden === 'boolean') target.is_hidden = u.is_hidden;
        if (typeof u.name === 'string') target.name = u.name;
        eventEmit(TAVERN_EVENTS.MESSAGE_UPDATED, u.message_id);
      }
    }
    async function createChatMessages(newMsgs) {
      if (!Array.isArray(newMsgs)) return;
      for (var i = 0; i < newMsgs.length; i++) {
        var m = newMsgs[i];
        if (!m) continue;
        var msgId = messages.length;
        var text = String(m.message || '');
        messages.push({
          message_id: msgId,
          name: String(m.name || (m.role === 'user' ? BRIDGE.userName : BRIDGE.characterName)),
          role: m.role === 'user' || m.role === 'system' ? m.role : 'assistant',
          message: text,
          is_hidden: Boolean(m.is_hidden),
          swipe_id: 0,
          swipes: [text]
        });
        eventEmit(TAVERN_EVENTS.MESSAGE_RECEIVED, msgId, 'normal');
      }
    }
    async function deleteChatMessages(ids) {
      if (!Array.isArray(ids)) return;
      var removeSet = Object.create(null);
      for (var i = 0; i < ids.length; i++) removeSet[ids[i]] = true;
      messages = messages.filter(function (m) { return !removeSet[m.message_id]; });
      for (var j = 0; j < messages.length; j++) messages[j].message_id = j;
      eventEmit(TAVERN_EVENTS.MESSAGE_DELETED);
    }

    // ---------- 脚本信息与按钮管理 ----------
    function getScriptId() { return String(BRIDGE.scriptId || 'card-phone-script'); }
    function getScriptName() { return String(BRIDGE.scriptName || '角色卡小手机'); }
    function getScriptInfo() { return scriptInfo; }
    function replaceScriptInfo(info) { scriptInfo = String(info || ''); }
    function syncButtonsToHost() {
      try {
        parent.postMessage({
          type: 'nocturne-th-buttons',
          token: TOKEN,
          buttons: clone(scriptButtons)
        }, '*');
      } catch (_) {}
    }
    function getScriptButtons() { return clone(scriptButtons); }
    function replaceScriptButtons(list) {
      if (!Array.isArray(list)) return;
      scriptButtons = list.slice(0, 12).map(function (b) {
        return { name: String((b && b.name) || ''), visible: !(b && b.visible === false) };
      }).filter(function (b) { return b.name; });
      syncButtonsToHost();
    }
    function appendInexistentScriptButtons(list) {
      if (!Array.isArray(list)) return;
      var changed = false;
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (!b || !b.name) continue;
        var exists = scriptButtons.some(function (x) { return x.name === b.name; });
        if (!exists) {
          scriptButtons.push({ name: String(b.name), visible: b.visible !== false });
          changed = true;
        }
      }
      if (changed) syncButtonsToHost();
    }

    // ---------- 宏 / 正则 / 提示词注入 / Slash 命令 ----------
    function substituteMacros(text) {
      var out = String(text || '')
        .replace(/\\{\\{char\\}\\}/gi, BRIDGE.characterName || '角色')
        .replace(/\\{\\{user\\}\\}/gi, BRIDGE.userName || '你')
        .replace(/\\{\\{lastMessageId\\}\\}/gi, String(getLastMessageId()));
      for (var i = 0; i < macroRegs.length; i++) {
        var entry = macroRegs[i];
        try { out = out.replace(entry.regex, entry.replace); } catch (_) {}
      }
      return out;
    }
    function registerMacroLike(regex, replace) {
      var id = 'macro_' + Math.random().toString(36).slice(2, 9);
      macroRegs.push({ id: id, regex: regex, replace: replace });
      return id;
    }
    function unregisterMacroLike(id) {
      macroRegs = macroRegs.filter(function (m) { return m.id !== id; });
    }
    function formatAsTavernRegexedString(text) { return String(text || ''); }
    function injectPrompts(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (item && item.id) prompts[item.id] = clone(item);
      }
    }
    function uninjectPrompts(ids) {
      if (!Array.isArray(ids)) return;
      for (var i = 0; i < ids.length; i++) delete prompts[ids[i]];
    }
    async function triggerSlash(command) {
      var cmd = String(command || '').trim();
      if (!cmd) return '';
      var echoMatch = cmd.match(/^\\/echo\\s+([\\s\\S]+)$/i);
      if (echoMatch) { showToast('info', echoMatch[1]); return echoMatch[1]; }
      var getVarMatch = cmd.match(/^\\/getvar\\s+([^\\s]+)$/i);
      if (getVarMatch) {
        var v = getByPath(variableStores.chat, getVarMatch[1]);
        return v === undefined ? '' : (typeof v === 'string' ? v : JSON.stringify(v));
      }
      var setVarMatch = cmd.match(/^\\/setvar\\s+key=([^\\s]+)\\s+([\\s\\S]+)$/i);
      if (setVarMatch) {
        setByPath(variableStores.chat, setVarMatch[1], setVarMatch[2]);
        scheduleSyncVariables();
        return setVarMatch[2];
      }
      return '';
    }

    // ---------- 角色 / 世界书 / 音频 / 全局注册 ----------
    function getCurrentCharacterName() { return BRIDGE.characterName || '角色'; }
    function getCharData(name) {
      return {
        name: name || BRIDGE.characterName || '角色',
        avatar: BRIDGE.characterAvatar || '',
        description: '',
        personality: '',
        scenario: '',
        first_mes: messages[0] ? messages[0].message : ''
      };
    }
    function getCharAvatarPath() { return BRIDGE.characterAvatar || ''; }
    async function getWorldbook() { return []; }
    function getWorldbookNames() { return []; }
    function getCharWorldbookNames() { return { primary: null, additional: [] }; }
    function getAudioList() { return []; }
    function getAudioSettings(type) { return clone(audioSettings[type] || { muted: false, volume: 0.7 }); }
    function setAudioSettings(type, patch) {
      audioSettings[type] = deepMerge(audioSettings[type] || {}, patch || {});
      return clone(audioSettings[type]);
    }
    function playAudio() { return undefined; }
    function initializeGlobal(name, val) { globalsRegistry[name] = val; return val; }
    function getGlobalVariable(name) { return globalsRegistry[name]; }
    async function waitGlobalInitialized(name) {
      if (name === 'Mvu') return window.Mvu;
      if (name === 'TavernHelper') return window.TavernHelper;
      return globalsRegistry[name] || true;
    }

    // 轻量 MVU 兼容对象（避免依赖 MVU 的小手机脚本启动时报错）
    if (!window.Mvu) {
      window.Mvu = Object.freeze({
        events: Object.freeze({
          VARIABLE_INITIALIZED: 'mag_variable_initialized',
          VARIABLE_UPDATE_STARTED: 'mag_variable_update_started',
          VARIABLE_UPDATE_ENDED: 'mag_variable_update_ended',
          BEFORE_MESSAGE_UPDATE: 'mag_before_message_update'
        }),
        getMvuData: function (opt) { return getVariables(opt); },
        replaceMvuData: function (data, opt) { return replaceVariables(data, opt); },
        parseMessage: function () { return null; }
      });
    }

    var api = Object.freeze({
      getVariables: getVariables,
      getAllVariables: getAllVariables,
      replaceVariables: replaceVariables,
      updateVariablesWith: updateVariablesWith,
      insertOrAssignVariables: insertOrAssignVariables,
      insertVariables: insertVariables,
      deleteVariable: deleteVariable,
      registerVariableSchema: registerVariableSchema,
      eventOn: eventOn,
      eventOnce: eventOnce,
      eventMakeFirst: eventMakeFirst,
      eventMakeLast: eventMakeLast,
      eventEmit: eventEmit,
      eventEmitAndWait: eventEmitAndWait,
      eventRemoveListener: eventRemoveListener,
      eventClearEvent: eventClearEvent,
      eventClearAll: eventClearAll,
      eventOnButton: eventOnButton,
      getButtonEvent: getButtonEvent,
      getChatMessages: getChatMessages,
      getLastMessageId: getLastMessageId,
      getCurrentMessageId: getCurrentMessageId,
      setChatMessages: setChatMessages,
      createChatMessages: createChatMessages,
      deleteChatMessages: deleteChatMessages,
      formatAsTavernRegexedString: formatAsTavernRegexedString,
      getScriptId: getScriptId,
      getScriptName: getScriptName,
      getScriptInfo: getScriptInfo,
      replaceScriptInfo: replaceScriptInfo,
      getScriptButtons: getScriptButtons,
      replaceScriptButtons: replaceScriptButtons,
      appendInexistentScriptButtons: appendInexistentScriptButtons,
      getTavernVersion: function () { return '1.17.0-nocturne-compat'; },
      getTavernHelperVersion: function () { return '4.8.13-nocturne-compat'; },
      getExtensionType: function () { return 'local'; },
      isAdmin: function () { return true; },
      getCurrentCharacterName: getCurrentCharacterName,
      getCharData: getCharData,
      getCharAvatarPath: getCharAvatarPath,
      getWorldbook: getWorldbook,
      getWorldbookNames: getWorldbookNames,
      getCharWorldbookNames: getCharWorldbookNames,
      injectPrompts: injectPrompts,
      uninjectPrompts: uninjectPrompts,
      substituteMacros: substituteMacros,
      substitudeMacros: substituteMacros,
      substituteParams: substituteMacros,
      registerMacroLike: registerMacroLike,
      unregisterMacroLike: unregisterMacroLike,
      triggerSlash: triggerSlash,
      triggerSlashWithResult: triggerSlash,
      getAudioList: getAudioList,
      getAudioSettings: getAudioSettings,
      setAudioSettings: setAudioSettings,
      playAudio: playAudio,
      initializeGlobal: initializeGlobal,
      getGlobalVariable: getGlobalVariable,
      waitGlobalInitialized: waitGlobalInitialized
    });

    window.tavern_events = TAVERN_EVENTS;
    window.iframe_events = IFRAME_EVENTS;
    window.TavernHelper = api;
    var apiKeys = Object.keys(api);
    for (var kIdx = 0; kIdx < apiKeys.length; kIdx++) {
      var fnName = apiKeys[kIdx];
      if (window[fnName] === undefined) window[fnName] = api[fnName];
    }

    window.SillyTavern = window.SillyTavern || Object.freeze({
      getContext: function () {
        return {
          name1: BRIDGE.userName || '你',
          name2: BRIDGE.characterName || '角色',
          chat: messages,
          characters: [getCharData()],
          characterId: 0,
          event_types: TAVERN_EVENTS,
          eventSource: {
            on: eventOn,
            once: eventOnce,
            emit: eventEmit,
            makeFirst: eventMakeFirst,
            removeListener: eventRemoveListener
          },
          chatMetadata: variableStores.chat,
          extensionSettings: variableStores.extension,
          substituteParams: substituteMacros
        };
      }
    });

    // 接收宿主按钮点击事件与实时对话更新（严格校验 token）
    window.addEventListener('message', function (event) {
      var data = event && event.data;
      if (!data || data.token !== TOKEN) return;
      if (data.type === 'nocturne-th-button-click' && data.name) {
        eventEmit(getButtonEvent(data.name));
      } else if (data.type === 'nocturne-th-messages-sync' && Array.isArray(data.messages)) {
        messages = clone(data.messages);
        eventEmit(TAVERN_EVENTS.MESSAGE_UPDATED, getLastMessageId());
      }
    });

    // 独立小手机脚本挂载完成后自动展开主界面（兼容白瓷龙族手机及通用悬浮球）
    function tryAutoOpen() {
      if (!AUTO_OPEN) return true;
      if (window.LongzuWhitePhone && typeof window.LongzuWhitePhone.open === 'function') {
        try { window.LongzuWhitePhone.open(); return true; } catch (_) {}
      }
      var hosts = [document.getElementById('longzu-white-phone-host')];
      var all = document.querySelectorAll('div, section, aside');
      for (var i = 0; i < all.length; i++) {
        if (all[i].shadowRoot) hosts.push(all[i]);
      }
      for (var j = 0; j < hosts.length; j++) {
        var h = hosts[j];
        if (!h || !h.shadowRoot) continue;
        var phone = h.shadowRoot.querySelector('[data-phone], .dp-phone');
        if (phone && !phone.hidden) return true;
        var orb = h.shadowRoot.querySelector('[data-orb], .dp-orb, .phone-fab, .mini-phone-toggle');
        if (orb && typeof orb.click === 'function') {
          try { orb.click(); return true; } catch (_) {}
        }
      }
      var lightOrb = document.querySelector('[data-orb], .dp-orb, .phone-fab, .mini-phone-toggle');
      if (lightOrb && typeof lightOrb.click === 'function') {
        try { lightOrb.click(); return true; } catch (_) {}
      }
      return false;
    }

    if (AUTO_OPEN) {
      var attempts = 0;
      var timer = setInterval(function () {
        attempts += 1;
        if (tryAutoOpen() || attempts >= 24) clearInterval(timer);
      }, 150);
      window.addEventListener('load', function () {
        setTimeout(tryAutoOpen, 80);
        setTimeout(tryAutoOpen, 320);
      });
    }
  })();`;
}
