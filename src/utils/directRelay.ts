import type { ApiConnectionMode, ApiEndpointFormat, ApiEndpointProfile } from '../types/nocturne';
import {
  buildApiUrl,
  formatClientFetchError,
  readApiErrorMessage,
  sanitizeAuthToken,
  sanitizeRelayBaseUrl,
} from './apiClient';

export type ResolvedRelayFormat = 'openai' | 'anthropic' | 'gemini-native';

export interface RelayUsage {
  promptTokens?: number;
  completionTokens?: number;
  cachedTokens?: number;
}

export interface RelayTestResult {
  ok: boolean;
  models: string[];
  resolvedBaseUrl?: string;
  detectedFormat?: ResolvedRelayFormat;
  channelUsed?: 'proxy' | 'direct';
  latencyMs?: number;
  keyCount?: number;
  usage?: RelayUsage;
  message?: string;
  error?: string;
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface CustomChatRelayParams {
  endpoint: ApiEndpointProfile;
  modelId: string;
  systemInstruction?: string;
  messages: ChatMessageInput[];
  stream: boolean;
  signal?: AbortSignal;
}

export function extractAuthTokenPool(raw: string): string[] {
  const normalized = sanitizeAuthToken(raw);
  if (!normalized) return [];
  return normalized.split('\n').filter(Boolean).slice(0, 8);
}

export function resolveClientApiFormat(
  requested: ApiEndpointFormat | undefined,
  baseUrl: string,
  modelId?: string
): ResolvedRelayFormat {
  if (requested === 'openai' || requested === 'anthropic' || requested === 'gemini-native') {
    return requested;
  }
  const lowerUrl = baseUrl.toLowerCase();
  if (lowerUrl.includes('api.anthropic.com') || /\/anthropic(?:\/|$)/.test(lowerUrl)) {
    return 'anthropic';
  }
  if (lowerUrl.includes('generativelanguage.googleapis.com') && !lowerUrl.includes('/openai')) {
    return 'gemini-native';
  }
  if (/\/v1beta\/?$/i.test(lowerUrl) && !lowerUrl.includes('/openai')) {
    return 'gemini-native';
  }
  if (modelId && /^models\/gemini/i.test(modelId.trim()) && lowerUrl.includes('googleapis')) {
    return 'gemini-native';
  }
  return 'openai';
}

function buildDirectCandidateBaseUrls(baseUrl: string, format: ResolvedRelayFormat): string[] {
  const clean = sanitizeRelayBaseUrl(baseUrl);
  if (!clean) return [];
  if (format === 'gemini-native') {
    const noOpenai = clean.replace(/\/openai(?:\/v\d+)?$/i, '').replace(/\/+$/, '');
    return [/\/v\d+(?:beta)?$/i.test(noOpenai) ? noOpenai : `${noOpenai}/v1beta`];
  }
  const list: string[] = [];
  const add = (u: string) => {
    const norm = u.replace(/\/+$/, '').replace(/(\/v1){2,}$/i, '/v1');
    if (norm && !list.includes(norm)) list.push(norm);
  };
  let hasPath = false;
  try {
    const p = new URL(clean).pathname.replace(/\/+$/, '');
    hasPath = Boolean(p && p !== '/');
  } catch {
    hasPath = false;
  }
  if (!hasPath) {
    add(`${clean}/v1`);
    add(clean);
    add(`${clean}/api/v1`);
  } else if (/\/v\d+(?:beta)?\/openai$/i.test(clean)) {
    add(clean);
  } else if (/\/v1beta$/i.test(clean)) {
    add(`${clean}/openai`);
    add(clean);
  } else if (/\/openai$/i.test(clean)) {
    add(clean);
    add(`${clean}/v1`);
  } else if (/\/v\d+(?:beta)?$/i.test(clean)) {
    add(clean);
    if (/\/v1$/i.test(clean)) add(clean.replace(/\/v1$/i, ''));
  } else {
    add(clean);
    add(`${clean}/v1`);
  }
  return list;
}

function buildDirectHeaders(
  format: ResolvedRelayFormat,
  token: string,
  accept: string
): Record<string, string> {
  const headers: Record<string, string> = { Accept: accept };
  if (format === 'anthropic') {
    if (token) headers['x-api-key'] = token;
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
  } else if (format === 'gemini-native') {
    if (token) headers['x-goog-api-key'] = token;
  } else {
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function buildDirectTargetUrl(
  base: string,
  format: ResolvedRelayFormat,
  modelId: string,
  stream: boolean
): string {
  const cleanBase = base.replace(/\/+$/, '');
  if (format === 'anthropic') return `${cleanBase}/messages`;
  if (format === 'gemini-native') {
    const safeModel = encodeURIComponent(modelId.replace(/^models\//i, ''));
    return `${cleanBase}/models/${safeModel}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
  }
  return `${cleanBase}/chat/completions`;
}

function extractModels(payload: unknown): string[] {
  let list: unknown[] = [];
  if (Array.isArray(payload)) {
    list = payload;
  } else if (payload && typeof payload === 'object') {
    const obj = payload as { data?: unknown; models?: unknown; list?: unknown };
    if (Array.isArray(obj.data)) list = obj.data;
    else if (Array.isArray(obj.models)) list = obj.models;
    else if (Array.isArray(obj.list)) list = obj.list;
    else if (obj.data && typeof obj.data === 'object' && Array.isArray((obj.data as { models?: unknown }).models)) {
      list = (obj.data as { models: unknown[] }).models;
    }
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    let id = '';
    if (typeof item === 'string') id = item.trim();
    else if (item && typeof item === 'object') {
      const m = item as { id?: unknown; name?: unknown; model?: unknown };
      if (typeof m.id === 'string') id = m.id.trim();
      else if (typeof m.name === 'string') id = m.name.trim();
      else if (typeof m.model === 'string') id = m.model.trim();
    }
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
    if (out.length >= 200) break;
  }
  return out;
}

function isAuthErrorText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('missing or invalid authorization') ||
    lower.includes('invalid api key') ||
    lower.includes('incorrect api key') ||
    lower.includes('api_key_invalid') ||
    lower.includes('authentication_error') ||
    lower.includes('invalid x-api-key') ||
    lower.includes('unauthenticated') ||
    lower.includes('unauthorized')
  );
}

function isModelNotFoundText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('model_not_found') ||
    lower.includes('does not exist') ||
    lower.includes('no available channel') ||
    lower.includes('model not found') ||
    lower.includes('unknown model') ||
    lower.includes('invalid model') ||
    text.includes('无可用渠道') ||
    text.includes('模型不存在')
  );
}

let cachedProxyStatus: boolean | null = null;
let inflightProxyCheck: Promise<boolean> | null = null;

function isHtmlLikeResponse(res: Response, bodyPreview?: string): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return true;
  if (bodyPreview && /^<!doctype html|^<html[\s>]/i.test(bodyPreview.trim())) return true;
  return false;
}

/**
 * 探测当前部署环境是否提供了可用的服务端 /api/health（Netlify 纯静态托管会返回 HTML 或 404）。
 * 若不可用则缓存为 false，后续自定义 API 请求将零延迟直接走手机/浏览器端直连。
 */
export async function checkBackendProxyAvailable(): Promise<boolean> {
  if (cachedProxyStatus !== null) return cachedProxyStatus;
  if (inflightProxyCheck) return inflightProxyCheck;
  inflightProxyCheck = (async () => {
    const { signal, cleanup } = createTimeoutSignal(4500);
    try {
      const res = await fetch(buildApiUrl('/api/health'), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        cachedProxyStatus = false;
        return false;
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        cachedProxyStatus = false;
        return false;
      }
      const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      cachedProxyStatus = Boolean(data?.ok);
      return cachedProxyStatus;
    } catch {
      cachedProxyStatus = false;
      return false;
    } finally {
      cleanup();
      inflightProxyCheck = null;
    }
  })();
  return inflightProxyCheck;
}

function shouldFallbackToDirect(status: number, message: string): boolean {
  if (status === 0 || status === 502 || status === 503 || status === 504 || status === 403) {
    return true;
  }
  const lower = message.toLowerCase();
  return (
    lower.includes('cloudflare') ||
    lower.includes('人机验证') ||
    lower.includes('防火墙') ||
    lower.includes('timeout') ||
    lower.includes('超时') ||
    lower.includes('无法连接') ||
    lower.includes('无法解析') ||
    lower.includes('app_route_not_found') ||
    lower.includes('未找到对应的服务端 api 路由') ||
    lower.includes('网页 404') ||
    lower.includes('返回了网页') ||
    lower.includes('非 json') ||
    lower.includes('静态') ||
    lower.includes('load failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('rejected') ||
    lower.includes('socket hang up') ||
    lower.includes('中途断开')
  );
}

function mergeConversation(messages: ChatMessageInput[]): ChatMessageInput[] {
  const merged: ChatMessageInput[] = [];
  for (const m of messages) {
    const content = m.content.trim();
    if (!content) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.role === m.role) {
      prev.content = `${prev.content}\n\n${content}`;
    } else {
      merged.push({ role: m.role, content });
    }
  }
  if (merged.length > 0 && merged[0].role === 'assistant') {
    merged.unshift({ role: 'user', content: '请继续。' });
  }
  return merged;
}

function formatLabelOf(format: ResolvedRelayFormat): string {
  if (format === 'anthropic') return 'Anthropic 协议';
  if (format === 'gemini-native') return 'Gemini 原生协议';
  return 'OpenAI 兼容协议';
}

function extractTextFromContent(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('');
  }
  return '';
}

function createTimeoutSignal(ms: number, parent?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  const onParentAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener('abort', onParentAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      if (parent) parent.removeEventListener('abort', onParentAbort);
    },
  };
}

/**
 * 手机/浏览器端直连测试（用于云端代理被中转站盾拦截或网络不通时的直连通道）
 */
async function testEndpointDirect(
  baseUrl: string,
  authToken: string,
  apiFormat: ApiEndpointFormat | undefined,
  probeModelId?: string
): Promise<RelayTestResult> {
  const format = resolveClientApiFormat(apiFormat, baseUrl, probeModelId);
  const tokenPool = extractAuthTokenPool(authToken);
  const activeTokens = tokenPool.length > 0 ? tokenPool : [''];
  const candidates = buildDirectCandidateBaseUrls(baseUrl, format);
  const startedAt = Date.now();
  const fmtLabel = formatLabelOf(format);

  if (!candidates.length) {
    return { ok: false, models: [], channelUsed: 'direct', error: '请填写有效的 API 接口地址。' };
  }

  let lastError = '';
  let resolvedBaseUrl = '';
  let discoveredModels: string[] = [];

  for (const candidateBase of candidates) {
    const modelsUrl = `${candidateBase.replace(/\/+$/, '')}/models`;
    for (let k = 0; k < activeTokens.length; k += 1) {
      const { signal, cleanup } = createTimeoutSignal(12000);
      try {
        const res = await fetch(modelsUrl, {
          method: 'GET',
          headers: buildDirectHeaders(format, activeTokens[k], 'application/json'),
          signal,
        });
        const text = await res.text().catch(() => '');
        const trimmed = text.trim();
        const isHtml = /^<!doctype html|^<html[\s>]/i.test(trimmed);

        if (res.ok && !isHtml && (trimmed.startsWith('{') || trimmed.startsWith('['))) {
          discoveredModels = extractModels(JSON.parse(trimmed));
          resolvedBaseUrl = candidateBase;
          break;
        }
        if (res.status === 401 || isAuthErrorText(text)) {
          if (k < activeTokens.length - 1) continue;
          return {
            ok: false,
            models: [],
            channelUsed: 'direct',
            detectedFormat: format,
            latencyMs: Date.now() - startedAt,
            error: '令牌无效或未授权（401），请核对 API Key（直连检测）。',
          };
        }
        lastError = isHtml
          ? `返回了网页而非 API 数据（${modelsUrl}）`
          : `状态码 ${res.status}`;
        break;
      } catch (err) {
        lastError = formatClientFetchError(err, '手机端直连');
        return {
          ok: false,
          models: [],
          channelUsed: 'direct',
          detectedFormat: format,
          latencyMs: Date.now() - startedAt,
          error: lastError,
        };
      } finally {
        cleanup();
      }
    }
    if (resolvedBaseUrl) break;
  }

  // 若 /models 未开放但填了探测模型，或进行轻量探针确认
  if (!resolvedBaseUrl) {
    const probeModel = probeModelId || '__ping__';
    for (const candidateBase of candidates) {
      const probeUrl = buildDirectTargetUrl(candidateBase, format, probeModel, false);
      const payload =
        format === 'anthropic'
          ? { model: probeModel, max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] }
          : format === 'gemini-native'
          ? { contents: [{ role: 'user', parts: [{ text: 'hi' }] }], generationConfig: { maxOutputTokens: 8 } }
          : { model: probeModel, max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] };
      const { signal, cleanup } = createTimeoutSignal(12000);
      try {
        const res = await fetch(probeUrl, {
          method: 'POST',
          headers: {
            ...buildDirectHeaders(format, activeTokens[0], 'application/json'),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal,
        });
        const text = await res.text().catch(() => '');
        const isJson = text.trim().startsWith('{') || text.trim().startsWith('[');
        if (isJson && (res.status === 401 || isAuthErrorText(text))) {
          return {
            ok: false,
            models: [],
            channelUsed: 'direct',
            detectedFormat: format,
            latencyMs: Date.now() - startedAt,
            error: '令牌无效或未授权（401），请检查 API Key（直连检测）。',
          };
        }
        if (
          isJson &&
          ([200, 400, 422].includes(res.status) ||
            (res.status === 404 && isModelNotFoundText(text)))
        ) {
          const latencyMs = Date.now() - startedAt;
          return {
            ok: true,
            models: [],
            resolvedBaseUrl: candidateBase,
            detectedFormat: format,
            channelUsed: 'direct',
            latencyMs,
            keyCount: tokenPool.length,
            message: `已通过手机端直连连通（${fmtLabel} · ${latencyMs}ms），未开放模型列表，请手动添加模型名。`,
          };
        }
      } catch (err) {
        return {
          ok: false,
          models: [],
          channelUsed: 'direct',
          detectedFormat: format,
          latencyMs: Date.now() - startedAt,
          error: formatClientFetchError(err, '手机端直连'),
        };
      } finally {
        cleanup();
      }
    }
    return {
      ok: false,
      models: [],
      channelUsed: 'direct',
      detectedFormat: format,
      latencyMs: Date.now() - startedAt,
      error: lastError || '手机端直连未能连通该地址，请检查 URL 与协议类型。',
    };
  }

  let probeNote = '';
  if (probeModelId) {
    const probeUrl = buildDirectTargetUrl(resolvedBaseUrl, format, probeModelId, false);
    const payload =
      format === 'anthropic'
        ? { model: probeModelId, max_tokens: 12, messages: [{ role: 'user', content: '回复 OK' }] }
        : format === 'gemini-native'
        ? { contents: [{ role: 'user', parts: [{ text: '回复 OK' }] }], generationConfig: { maxOutputTokens: 12 } }
        : { model: probeModelId, max_tokens: 12, messages: [{ role: 'user', content: '回复 OK' }] };
    const { signal, cleanup } = createTimeoutSignal(15000);
    try {
      const pRes = await fetch(probeUrl, {
        method: 'POST',
        headers: {
          ...buildDirectHeaders(format, activeTokens[0], 'application/json'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal,
      });
      if (pRes.ok) probeNote = ` · 对话探针「${probeModelId}」通过`;
      else probeNote = ` · 但对话探针「${probeModelId}」返回 ${pRes.status}`;
    } catch {
      probeNote = ` · 对话探针异常`;
    } finally {
      cleanup();
    }
  }

  const latencyMs = Date.now() - startedAt;
  return {
    ok: true,
    models: discoveredModels,
    resolvedBaseUrl,
    detectedFormat: format,
    channelUsed: 'direct',
    latencyMs,
    keyCount: tokenPool.length,
    message:
      discoveredModels.length > 0
        ? `已通过手机端直连成功（${fmtLabel} · ${latencyMs}ms），获取到 ${discoveredModels.length} 个模型${probeNote}。`
        : `已通过手机端直连成功（${fmtLabel} · ${latencyMs}ms）${probeNote}。`,
  };
}

/**
 * 双通道测试：支持 auto（代理优先，失败自动回退直连）/ proxy / direct
 */
export async function testCustomEndpoint(
  endpoint: ApiEndpointProfile,
  probeModelId?: string
): Promise<RelayTestResult> {
  const mode: ApiConnectionMode = endpoint.connectionMode || 'auto';
  const cleanedUrl = sanitizeRelayBaseUrl(endpoint.baseUrl) || endpoint.baseUrl;
  const cleanedToken = sanitizeAuthToken(endpoint.authToken);

  if (mode === 'direct') {
    return testEndpointDirect(cleanedUrl, cleanedToken, endpoint.apiFormat, probeModelId);
  }

  // 在 Netlify 纯静态等无后端环境中，auto 模式直接跳过无效代理请求
  if (mode === 'auto') {
    const proxyOk = await checkBackendProxyAvailable();
    if (!proxyOk) {
      const directRes = await testEndpointDirect(
        cleanedUrl,
        cleanedToken,
        endpoint.apiFormat,
        probeModelId
      );
      if (directRes.ok) {
        return {
          ...directRes,
          message: `${directRes.message || '直连成功'}（当前为纯静态部署，已自动直连）`,
        };
      }
      return directRes;
    }
  }

  const testPath = '/api/custom-proxy/test';
  let proxyStatus = 0;
  let proxyError = '';

  try {
    const res = await fetch(buildApiUrl(testPath), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseUrl: cleanedUrl,
        authToken: cleanedToken,
        apiFormat: endpoint.apiFormat || 'auto',
        ...(probeModelId ? { probeModelId } : {}),
      }),
    });
    proxyStatus = res.status;
    const rawPreview = await res.clone().text().catch(() => '');

    if (isHtmlLikeResponse(res, rawPreview)) {
      cachedProxyStatus = false;
      proxyError = '当前部署环境未开启服务端代理（返回了网页 HTML），将自动尝试直连。';
    } else if (res.ok) {
      try {
        const data = JSON.parse(rawPreview || '{}') as RelayTestResult;
        if (data.ok) {
          return { ...data, channelUsed: 'proxy' };
        }
        proxyError = data.error || `测试失败（${res.status}）`;
      } catch {
        cachedProxyStatus = false;
        proxyError = '服务端代理返回非 JSON 内容，将自动尝试直连。';
      }
    } else {
      proxyError = await readApiErrorMessage(res, `测试失败（${res.status}）`, testPath);
    }
  } catch (err) {
    proxyError = formatClientFetchError(err, '服务端代理');
  }

  if (mode === 'auto' && shouldFallbackToDirect(proxyStatus, proxyError)) {
    const directRes = await testEndpointDirect(
      cleanedUrl,
      cleanedToken,
      endpoint.apiFormat,
      probeModelId
    );
    if (directRes.ok) {
      return {
        ...directRes,
        message: `${directRes.message || '直连成功'}（代理受限已自动切换手机端直连）`,
      };
    }
    return {
      ok: false,
      models: [],
      error: `服务端代理：${proxyError}\n自动尝试手机端直连也未成功：${directRes.error || '连接失败'}`,
    };
  }

  return {
    ok: false,
    models: [],
    channelUsed: 'proxy',
    error: proxyError || '测试失败，请检查地址与密钥。',
  };
}

function buildDirectChatPayload(
  format: ResolvedRelayFormat,
  modelId: string,
  systemInstruction: string,
  messages: ChatMessageInput[],
  stream: boolean,
  endpoint: ApiEndpointProfile
): Record<string, unknown> {
  const conv =
    format === 'anthropic' || format === 'gemini-native' ? mergeConversation(messages) : messages;
  const temp =
    typeof endpoint.temperature === 'number' && Number.isFinite(endpoint.temperature)
      ? Math.min(2, Math.max(0, endpoint.temperature))
      : undefined;
  const maxTok =
    typeof endpoint.maxTokens === 'number' && Number.isFinite(endpoint.maxTokens) && endpoint.maxTokens > 0
      ? Math.min(32768, Math.round(endpoint.maxTokens))
      : undefined;

  if (format === 'anthropic') {
    const useCache = endpoint.enablePromptCache !== false && systemInstruction.length >= 256;
    return {
      model: modelId,
      max_tokens: maxTok ?? 4096,
      stream,
      ...(temp !== undefined ? { temperature: temp } : {}),
      ...(systemInstruction
        ? {
            system: useCache
              ? [{ type: 'text', text: systemInstruction, cache_control: { type: 'ephemeral' } }]
              : systemInstruction,
          }
        : {}),
      messages: conv,
    };
  }
  if (format === 'gemini-native') {
    const genCfg: Record<string, unknown> = {};
    if (temp !== undefined) genCfg.temperature = temp;
    if (maxTok !== undefined) genCfg.maxOutputTokens = maxTok;
    return {
      ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
      contents: conv.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      ...(Object.keys(genCfg).length > 0 ? { generationConfig: genCfg } : {}),
    };
  }
  return {
    model: modelId,
    stream,
    ...(temp !== undefined ? { temperature: temp } : {}),
    ...(maxTok !== undefined ? { max_tokens: maxTok } : {}),
    messages: [
      ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
      ...conv,
    ],
  };
}

function parseDirectJson(
  format: ResolvedRelayFormat,
  raw: string
): { text: string; thought: string; error?: string } {
  let data: Record<string, unknown> = {};
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return { text: '', thought: '', error: '直连响应不是有效的 JSON 格式。' };
  }
  const errObj = data.error as { message?: string } | undefined;
  if (errObj?.message) {
    return { text: '', thought: '', error: `上游报错：${errObj.message.slice(0, 180)}` };
  }
  if (format === 'anthropic') {
    const blocks = Array.isArray(data.content) ? data.content : [];
    let text = '';
    let thought = '';
    for (const b of blocks) {
      if (!b || typeof b !== 'object') continue;
      const item = b as { type?: string; text?: string; thinking?: string };
      if (item.type === 'thinking' && item.thinking) thought += item.thinking;
      else if (item.text) text += item.text;
    }
    return { text, thought };
  }
  if (format === 'gemini-native') {
    const cands = Array.isArray(data.candidates) ? data.candidates : [];
    const parts = Array.isArray((cands[0] as { content?: { parts?: unknown[] } } | undefined)?.content?.parts)
      ? ((cands[0] as { content: { parts: unknown[] } }).content.parts)
      : [];
    let text = '';
    let thought = '';
    for (const p of parts) {
      if (!p || typeof p !== 'object') continue;
      const part = p as { thought?: boolean; text?: string };
      if (part.text) {
        if (part.thought) thought += part.text;
        else text += part.text;
      }
    }
    return { text, thought };
  }
  const choices = Array.isArray(data.choices) ? data.choices : [];
  const msg = (choices[0] as { message?: { content?: unknown; reasoning_content?: string; reasoning?: string } } | undefined)?.message;
  return {
    text: extractTextFromContent(msg?.content),
    thought: msg?.reasoning_content || msg?.reasoning || '',
  };
}

/**
 * 将手机端直连响应统一封装为与应用服务端完全一致的 SSE Response / JSON Response
 */
async function callChatDirect(params: CustomChatRelayParams): Promise<Response> {
  const { endpoint, modelId, systemInstruction = '', messages, stream, signal } = params;
  const cleanedBase = sanitizeRelayBaseUrl(endpoint.baseUrl);
  const format = resolveClientApiFormat(endpoint.apiFormat, cleanedBase, modelId);
  const tokenPool = extractAuthTokenPool(endpoint.authToken);
  const activeTokens = tokenPool.length > 0 ? tokenPool : [''];
  const candidates = buildDirectCandidateBaseUrls(cleanedBase, format);
  const startedAt = Date.now();
  const antiBlankRetry = endpoint.antiBlankRetry !== false;

  let chosenBase = candidates[0] || cleanedBase;
  let chosenToken = activeTokens[0];
  let upstream: Response | null = null;
  let lastError = '无法直连上游接口。';
  let lastStatus = 502;

  for (const candBase of candidates) {
    const url = buildDirectTargetUrl(candBase, format, modelId, stream);
    for (let k = 0; k < activeTokens.length; k += 1) {
      const payload = buildDirectChatPayload(
        format,
        modelId,
        systemInstruction,
        messages,
        stream,
        endpoint
      );
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildDirectHeaders(
            format,
            activeTokens[k],
            stream ? 'text/event-stream, application/json' : 'application/json'
          ),
        },
        body: JSON.stringify(payload),
        signal,
      });
      if (res.ok) {
        upstream = res;
        chosenBase = candBase;
        chosenToken = activeTokens[k];
        break;
      }
      const errText = await res.text().catch(() => '');
      lastStatus = res.status;
      if ((res.status === 401 || res.status === 429) && k < activeTokens.length - 1) {
        continue;
      }
      lastError =
        res.status === 401 || isAuthErrorText(errText)
          ? 'API Key 无效或未授权（401）。'
          : `上游返回 ${res.status}：${errText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 140)}`;
      if (res.status === 404 && !isModelNotFoundText(errText)) {
        break; // 换下一个候选路径
      }
      return new Response(JSON.stringify({ error: lastError }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (upstream) break;
  }

  if (!upstream) {
    return new Response(JSON.stringify({ error: lastError }), {
      status: lastStatus,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const runNonStreamRetry = async (): Promise<{ text: string; thought: string } | null> => {
    try {
      const retryUrl = buildDirectTargetUrl(chosenBase, format, modelId, false);
      const retryPayload = buildDirectChatPayload(
        format,
        modelId,
        systemInstruction,
        messages,
        false,
        { ...endpoint, enablePromptCache: false }
      );
      const r = await fetch(retryUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildDirectHeaders(format, chosenToken, 'application/json'),
        },
        body: JSON.stringify(retryPayload),
        signal,
      });
      if (!r.ok) return null;
      const parsed = parseDirectJson(format, await r.text().catch(() => ''));
      if (parsed.error || !parsed.text.trim()) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  const ct = (upstream.headers.get('content-type') || '').toLowerCase();
  if (!stream || ct.includes('application/json')) {
    const raw = await upstream.text().catch(() => '');
    let parsed = parseDirectJson(format, raw);
    let antiBlankRetried = false;
    if (!parsed.error && !parsed.text.trim() && antiBlankRetry) {
      const retried = await runNonStreamRetry();
      if (retried) {
        parsed = retried;
        antiBlankRetried = true;
      }
    }
    if (parsed.error) {
      return new Response(JSON.stringify({ error: parsed.error }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (!stream) {
      return new Response(
        JSON.stringify({
          text: parsed.text,
          thought: parsed.thought,
          antiBlankRetried,
          durationMs: Date.now() - startedAt,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const events: string[] = [];
    if (parsed.thought) events.push(`data: ${JSON.stringify({ type: 'thought', text: parsed.thought })}\n\n`);
    if (parsed.text) events.push(`data: ${JSON.stringify({ type: 'delta', text: parsed.text })}\n\n`);
    events.push(
      `data: ${JSON.stringify({ type: 'done', durationMs: Date.now() - startedAt, antiBlankRetried })}\n\n`
    );
    return new Response(events.join(''), {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  }

  const upstreamReader = upstream.body?.getReader();
  if (!upstreamReader) {
    return new Response(JSON.stringify({ error: '无法读取直连流式响应。' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const sseStream = new ReadableStream({
    async start(controller) {
      let buffer = '';
      let hasText = false;
      let curEvent = '';
      const emit = (obj: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      };
      const handleLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) {
          curEvent = '';
          return;
        }
        if (line.startsWith('event:')) {
          curEvent = line.slice(6).trim();
          return;
        }
        if (!line.startsWith('data:')) return;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') return;
        try {
          const parsed = JSON.parse(payload) as Record<string, unknown>;
          const errObj = parsed.error as { message?: string } | undefined;
          if (errObj?.message) {
            emit({ type: 'error', message: errObj.message.slice(0, 180) });
            return;
          }
          if (format === 'anthropic') {
            const delta = parsed.delta as { type?: string; text?: string; thinking?: string } | undefined;
            if (curEvent === 'content_block_delta' || delta) {
              if (delta?.type === 'thinking_delta' && delta.thinking) {
                emit({ type: 'thought', text: delta.thinking });
              } else if (delta?.type === 'text_delta' && delta.text) {
                if (delta.text.trim()) hasText = true;
                emit({ type: 'delta', text: delta.text });
              }
            }
            return;
          }
          if (format === 'gemini-native') {
            const cands = Array.isArray(parsed.candidates) ? parsed.candidates : [];
            const parts = Array.isArray((cands[0] as { content?: { parts?: unknown[] } } | undefined)?.content?.parts)
              ? ((cands[0] as { content: { parts: unknown[] } }).content.parts)
              : [];
            for (const p of parts) {
              if (!p || typeof p !== 'object') continue;
              const part = p as { thought?: boolean; text?: string };
              if (!part.text) continue;
              if (part.thought) emit({ type: 'thought', text: part.text });
              else {
                if (part.text.trim()) hasText = true;
                emit({ type: 'delta', text: part.text });
              }
            }
            return;
          }
          const choices = Array.isArray(parsed.choices) ? parsed.choices : [];
          const d = (choices[0] as { delta?: { content?: unknown; reasoning_content?: string; reasoning?: string } } | undefined)?.delta;
          if (d?.reasoning_content || d?.reasoning) {
            emit({ type: 'thought', text: d.reasoning_content || d.reasoning });
          }
          const t = extractTextFromContent(d?.content);
          if (t) {
            if (t.trim()) hasText = true;
            emit({ type: 'delta', text: t });
          }
        } catch {
          // ignore heartbeat
        }
      };

      try {
        while (true) {
          const { value, done } = await upstreamReader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) handleLine(line);
        }
        if (buffer.trim()) handleLine(buffer);

        let antiBlankRetried = false;
        if (!hasText && antiBlankRetry) {
          const retried = await runNonStreamRetry();
          if (retried) {
            antiBlankRetried = true;
            if (retried.thought) emit({ type: 'thought', text: retried.thought });
            emit({ type: 'delta', text: retried.text });
          }
        }
        emit({ type: 'done', durationMs: Date.now() - startedAt, antiBlankRetried });
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          emit({ type: 'error', message: formatClientFetchError(err, '手机端直连流式对话') });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(sseStream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
  });
}

/**
 * 统一的双通道自定义聊天请求：默认先走服务端代理，遇拦截/断网/404 自动切换手机端直连
 */
export async function fetchCustomChatWithFallback(
  params: CustomChatRelayParams
): Promise<Response> {
  const { endpoint, modelId, systemInstruction = '', messages, stream, signal } = params;
  const mode: ApiConnectionMode = endpoint.connectionMode || 'auto';

  if (mode === 'direct') {
    return callChatDirect(params);
  }

  if (mode === 'auto') {
    const proxyOk = await checkBackendProxyAvailable();
    if (!proxyOk) {
      return callChatDirect(params);
    }
  }

  const proxyPath = '/api/custom-proxy/chat';
  let proxyRes: Response | null = null;
  let proxyErrMsg = '';

  try {
    proxyRes = await fetch(buildApiUrl(proxyPath), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        baseUrl: sanitizeRelayBaseUrl(endpoint.baseUrl),
        authToken: sanitizeAuthToken(endpoint.authToken),
        apiFormat: endpoint.apiFormat || 'auto',
        antiBlankRetry: endpoint.antiBlankRetry !== false,
        enablePromptCache: endpoint.enablePromptCache !== false,
        ...(typeof endpoint.temperature === 'number' ? { temperature: endpoint.temperature } : {}),
        ...(typeof endpoint.maxTokens === 'number' ? { maxTokens: endpoint.maxTokens } : {}),
        modelId,
        stream,
        systemInstruction,
        messages,
      }),
    });
    if (proxyRes.ok) {
      const ct = (proxyRes.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html')) {
        return proxyRes;
      }
      // Netlify 等纯静态托管对 /api/* 会返回 200 OK 的 index.html，立即转直连
      cachedProxyStatus = false;
      proxyErrMsg = '当前部署环境返回了网页 HTML（未启用服务端代理）。';
    } else {
      const cloned = proxyRes.clone();
      proxyErrMsg = await readApiErrorMessage(cloned, `请求失败（${proxyRes.status}）`, proxyPath);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    proxyErrMsg = formatClientFetchError(err, '服务端代理');
  }

  if (mode === 'auto' && shouldFallbackToDirect(proxyRes?.status || 0, proxyErrMsg)) {
    try {
      const directRes = await callChatDirect(params);
      if (
        directRes.ok ||
        [400, 401, 404, 422, 429].includes(directRes.status)
      ) {
        return directRes;
      }
    } catch (directErr) {
      if (directErr instanceof DOMException && directErr.name === 'AbortError') throw directErr;
      if (proxyRes && !isHtmlLikeResponse(proxyRes)) return proxyRes;
      throw new Error(
        `服务端代理：${proxyErrMsg}；手机端直连：${formatClientFetchError(directErr, '直连')}`
      );
    }
  }

  if (proxyRes && !isHtmlLikeResponse(proxyRes)) return proxyRes;
  throw new Error(proxyErrMsg || '网络请求失败，请检查地址与网络。');
}

/**
 * 双通道自定义生图（兼容 Netlify 纯静态直连）
 */
export async function fetchCustomImageWithFallback(params: {
  endpoint: ApiEndpointProfile;
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio: string;
}): Promise<Response> {
  const { endpoint, modelId, prompt, negativePrompt, aspectRatio } = params;
  const mode: ApiConnectionMode = endpoint.connectionMode || 'auto';
  const cleanedBase = sanitizeRelayBaseUrl(endpoint.baseUrl);
  const token = extractAuthTokenPool(endpoint.authToken)[0] || '';
  const sizeMap: Record<string, string> = {
    '1:1': '1024x1024',
    '3:4': '768x1024',
    '4:3': '1024x768',
    '9:16': '768x1344',
    '16:9': '1344x768',
  };
  const size = sizeMap[aspectRatio] || '1024x1024';

  const runDirect = async (): Promise<Response> => {
    const candidates = buildDirectCandidateBaseUrls(cleanedBase, 'openai');
    for (const cand of candidates) {
      const res = await fetch(`${cand.replace(/\/+$/, '')}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          model: modelId || 'dall-e-3',
          prompt,
          ...(negativePrompt ? { negative_prompt: negativePrompt } : {}),
          n: 1,
          size,
        }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          data?: Array<{ b64_json?: string; url?: string }>;
          url?: string;
        };
        const first = data.data?.[0];
        if (first?.b64_json) {
          const b64 = first.b64_json.trim();
          return new Response(
            JSON.stringify({ url: b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`, mimeType: 'image/png' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (first?.url || data.url) {
          return new Response(JSON.stringify({ url: first?.url || data.url, mimeType: 'image/png' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: '生图接口未返回有效图片。' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (res.status !== 404 && res.status !== 405) return res;
    }
    return new Response(JSON.stringify({ error: '未找到可用的生图接口路径。' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  if (mode === 'direct') return runDirect();
  if (mode === 'auto' && !(await checkBackendProxyAvailable())) return runDirect();

  const proxyRes = await fetch(buildApiUrl('/api/custom-proxy/image'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl: cleanedBase,
      authToken: token,
      modelId: modelId || 'dall-e-3',
      prompt,
      negativePrompt,
      aspectRatio,
    }),
  });
  if (proxyRes.ok && !isHtmlLikeResponse(proxyRes)) return proxyRes;
  if (mode === 'auto') return runDirect();
  return proxyRes;
}

/**
 * 双通道自定义语音合成（兼容 Netlify 纯静态直连）
 */
export async function fetchCustomTtsWithFallback(params: {
  endpoint: ApiEndpointProfile;
  modelId: string;
  text: string;
  voiceId: string;
  speed: number;
}): Promise<Response> {
  const { endpoint, modelId, text, voiceId, speed } = params;
  const mode: ApiConnectionMode = endpoint.connectionMode || 'auto';
  const cleanedBase = sanitizeRelayBaseUrl(endpoint.baseUrl);
  const token = extractAuthTokenPool(endpoint.authToken)[0] || '';
  const safeSpeed = Number.isFinite(speed) ? Math.max(0.5, Math.min(2, speed)) : 1;

  const runDirect = async (): Promise<Response> => {
    const candidates = buildDirectCandidateBaseUrls(cleanedBase, 'openai');
    for (const cand of candidates) {
      const res = await fetch(`${cand.replace(/\/+$/, '')}/audio/speech`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg, audio/*, application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          model: modelId || 'tts-1',
          input: text,
          voice: voiceId || 'alloy',
          speed: safeSpeed,
        }),
      });
      if (res.ok) {
        const ct = (res.headers.get('content-type') || 'audio/mpeg').split(';')[0];
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        }
        return new Response(JSON.stringify({ audioUrl: `data:${ct};base64,${btoa(bin)}` }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (res.status !== 404 && res.status !== 405) return res;
    }
    return new Response(JSON.stringify({ error: '未找到可用的语音接口路径。' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  if (mode === 'direct') return runDirect();
  if (mode === 'auto' && !(await checkBackendProxyAvailable())) return runDirect();

  const proxyRes = await fetch(buildApiUrl('/api/custom-proxy/tts'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl: cleanedBase,
      authToken: token,
      modelId: modelId || 'tts-1',
      text,
      voiceId,
      speed: safeSpeed,
    }),
  });
  if (proxyRes.ok && !isHtmlLikeResponse(proxyRes)) return proxyRes;
  if (mode === 'auto') return runDirect();
  return proxyRes;
}

