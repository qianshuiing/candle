type ApiEndpointFormat = 'auto' | 'openai' | 'anthropic' | 'gemini-native';
type ResolvedFormat = 'openai' | 'anthropic' | 'gemini-native';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface CustomProxyPayload {
  baseUrl?: string;
  authToken?: string;
  modelId?: string;
  apiFormat?: ApiEndpointFormat;
  antiBlankRetry?: boolean;
  enablePromptCache?: boolean;
  temperature?: number;
  maxTokens?: number;
  probeModelId?: string;
  stream?: boolean;
  systemInstruction?: string;
  messages?: IncomingMessage[];
  prompt?: string;
  negativePrompt?: string;
  aspectRatio?: string;
  text?: string;
  voiceId?: string;
  speed?: number;
}

interface NormalizedUsage {
  promptTokens?: number;
  completionTokens?: number;
  cachedTokens?: number;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function normalizeAuthTokenPool(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF\0]/g, '').replace(/\r\n?/g, '\n');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of cleaned.split(/[\n,;]+/)) {
    let token = part.trim();
    token = token.replace(/^['"“”‘’]+|['"“”‘’]+$/g, '').trim();
    token = token.replace(/^Bearer\s+/i, '').trim();
    token = token.replace(/[\r\n\0]/g, '');
    if (token && !seen.has(token)) {
      seen.add(token);
      out.push(token);
      if (out.length >= 8) break;
    }
  }
  return out;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && (b === 168 || b === 0)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !lower ||
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::' ||
    lower === '::1' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(lower)) {
    return isPrivateIpv4(lower);
  }
  const mappedDotted = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mappedDotted) return isPrivateIpv4(mappedDotted[1]);
  if (
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe8') ||
    lower.startsWith('fe9') ||
    lower.startsWith('fea') ||
    lower.startsWith('feb')
  ) {
    return true;
  }
  return false;
}

function normalizeAndValidateBaseUrl(
  raw: unknown
): { ok: true; url: string; hasExplicitPath: boolean } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: '请填写有效的 API 接口地址。' };
  }
  let cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/：/g, ':')
    .replace(/／/g, '/')
    .replace(/．/g, '.')
    .replace(/^[‘’“”'"]+|[‘’“”'"]+$/g, '')
    .replace(/[，。；、]+$/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned) {
    return { ok: false, error: '请填写有效的 API 接口地址。' };
  }
  const embedded = cleaned.match(/https?:\/\/[^\s"'<>，。；、）】]+/i);
  if (embedded && !/^https?:\/\//i.test(cleaned)) {
    cleaned = embedded[0];
  }
  if (!/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { ok: false, error: 'API 地址格式不正确，请输入类似 https://api.example.com/v1 的地址。' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: '仅支持 https:// 或 http:// 协议地址。' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'API 地址中请勿包含用户名或密码。' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: '出于安全限制，代理不允许请求本地或内网地址。' };
  }

  parsed.search = '';
  parsed.hash = '';
  let pathname = parsed.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  pathname = pathname
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/completions$/i, '')
    .replace(/\/responses$/i, '')
    .replace(/\/messages$/i, '')
    .replace(/\/models\/[^/]+:(?:stream)?generatecontent$/i, '')
    .replace(/\/images\/generations$/i, '')
    .replace(/\/images\/edits$/i, '')
    .replace(/\/audio\/speech$/i, '')
    .replace(/\/models$/i, '')
    .replace(/(\/v1){2,}$/i, '/v1')
    .replace(/\/+$/, '');
  parsed.pathname = pathname || '';
  return {
    ok: true,
    url: parsed.toString().replace(/\/+$/, ''),
    hasExplicitPath: Boolean(pathname && pathname !== '/'),
  };
}

async function safeFetch(
  initialUrl: string,
  init: RequestInit,
  maxRedirects = 3
): Promise<Response> {
  let currentUrl = initialUrl;
  let currentMethod = (init.method || 'GET').toUpperCase();
  let currentBody = init.body;
  const headers = new Headers(init.headers);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch {
      throw new Error('无效的目标地址。');
    }
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      isBlockedHostname(parsed.hostname)
    ) {
      throw new Error('出于安全限制，代理不允许请求本地或内网地址。');
    }

    const res = await fetch(currentUrl, {
      ...init,
      method: currentMethod,
      body: currentMethod === 'GET' || currentMethod === 'HEAD' ? undefined : currentBody,
      headers,
      redirect: 'manual',
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc || hop === maxRedirects) return res;
      await res.body?.cancel().catch(() => {});
      const nextUrl = new URL(loc, currentUrl).toString();
      if (new URL(currentUrl).host.toLowerCase() !== new URL(nextUrl).host.toLowerCase()) {
        headers.delete('Authorization');
        headers.delete('x-api-key');
        headers.delete('x-goog-api-key');
      }
      if (res.status === 303 && currentMethod !== 'GET' && currentMethod !== 'HEAD') {
        currentMethod = 'GET';
        currentBody = undefined;
        headers.delete('Content-Type');
      }
      currentUrl = nextUrl;
      continue;
    }
    return res;
  }
  throw new Error('中转站重定向次数过多。');
}

function resolveFormat(requested: unknown, baseUrl: string, modelId?: string): ResolvedFormat {
  if (requested === 'openai' || requested === 'anthropic' || requested === 'gemini-native') {
    return requested;
  }
  const lower = baseUrl.toLowerCase();
  if (lower.includes('api.anthropic.com') || /\/anthropic(?:\/|$)/.test(lower)) return 'anthropic';
  if (lower.includes('generativelanguage.googleapis.com') && !lower.includes('/openai')) {
    return 'gemini-native';
  }
  if (/\/v1beta\/?$/i.test(lower) && !lower.includes('/openai')) return 'gemini-native';
  if (modelId && /^models\/gemini/i.test(modelId.trim()) && lower.includes('googleapis')) {
    return 'gemini-native';
  }
  return 'openai';
}

function buildCandidates(baseUrl: string, hasExplicitPath: boolean, format: ResolvedFormat): string[] {
  const clean = baseUrl.replace(/\/+$/, '');
  if (format === 'gemini-native') {
    const noOpenai = clean.replace(/\/openai(?:\/v\d+)?$/i, '').replace(/\/+$/, '');
    return [/\/v\d+(?:beta)?$/i.test(noOpenai) ? noOpenai : `${noOpenai}/v1beta`];
  }
  const list: string[] = [];
  const add = (u: string) => {
    const norm = u.replace(/\/+$/, '').replace(/(\/v1){2,}$/i, '/v1');
    if (norm && !list.includes(norm)) list.push(norm);
  };
  let origin = '';
  try {
    origin = new URL(clean).origin;
  } catch {
    origin = '';
  }
  if (!hasExplicitPath) {
    add(`${clean}/v1`);
    add(clean);
    add(`${clean}/api/v1`);
    add(`${clean}/openai/v1`);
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
    if (/\/v1$/i.test(clean)) {
      add(clean.replace(/\/v1$/i, ''));
      if (origin && clean === `${origin}/v1`) add(`${origin}/api/v1`);
    }
  } else {
    add(clean);
    add(`${clean}/v1`);
  }
  return list;
}

function buildHeaders(format: ResolvedFormat, token: string, accept: string): Record<string, string> {
  const h: Record<string, string> = { Accept: accept };
  if (format === 'anthropic') {
    if (token) h['x-api-key'] = token;
    h['anthropic-version'] = '2023-06-01';
  } else if (format === 'gemini-native') {
    if (token) h['x-goog-api-key'] = token;
  } else {
    if (token) h.Authorization = `Bearer ${token}`;
  }
  return h;
}

function buildTargetUrl(base: string, format: ResolvedFormat, modelId: string, stream: boolean): string {
  const clean = base.replace(/\/+$/, '');
  if (format === 'anthropic') return `${clean}/messages`;
  if (format === 'gemini-native') {
    const safeModel = encodeURIComponent(modelId.replace(/^models\//i, ''));
    return `${clean}/models/${safeModel}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
  }
  return `${clean}/chat/completions`;
}

function isAuthErrText(text: string): boolean {
  const l = text.toLowerCase();
  return (
    l.includes('missing or invalid authorization') ||
    l.includes('invalid api key') ||
    l.includes('incorrect api key') ||
    l.includes('api_key_invalid') ||
    l.includes('authentication_error') ||
    l.includes('invalid x-api-key') ||
    l.includes('unauthenticated') ||
    l.includes('unauthorized')
  );
}

function isModelNotFound(text: string): boolean {
  const l = text.toLowerCase();
  return (
    l.includes('model_not_found') ||
    l.includes('does not exist') ||
    l.includes('no available channel') ||
    l.includes('model not found') ||
    l.includes('unknown model') ||
    l.includes('invalid model') ||
    text.includes('无可用渠道') ||
    text.includes('模型不存在')
  );
}

function extractModels(payload: unknown): string[] {
  let list: unknown[] = [];
  if (Array.isArray(payload)) list = payload;
  else if (payload && typeof payload === 'object') {
    const o = payload as { data?: unknown; models?: unknown; list?: unknown };
    if (Array.isArray(o.data)) list = o.data;
    else if (Array.isArray(o.models)) list = o.models;
    else if (Array.isArray(o.list)) list = o.list;
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    let id = '';
    if (typeof item === 'string') id = item.trim();
    else if (item && typeof item === 'object') {
      const m = item as { id?: unknown; name?: unknown; model?: unknown };
      id = String(m.id || m.name || m.model || '').trim();
    }
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
    if (out.length >= 200) break;
  }
  return out;
}

function extractText(val: unknown): string {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val
      .map((p) => (typeof p === 'string' ? p : (p as { text?: string })?.text || ''))
      .join('');
  }
  return '';
}

function mergeConversation(msgs: IncomingMessage[]): IncomingMessage[] {
  const out: IncomingMessage[] = [];
  for (const m of msgs) {
    const c = m.content.trim();
    if (!c) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === m.role) prev.content = `${prev.content}\n\n${c}`;
    else out.push({ role: m.role, content: c });
  }
  if (out.length > 0 && out[0].role === 'assistant') {
    out.unshift({ role: 'user', content: '请继续。' });
  }
  return out;
}

async function handleTest(body: CustomProxyPayload): Promise<Response> {
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) return jsonResponse({ ok: false, error: validated.error }, 400);

  const pool = normalizeAuthTokenPool(body.authToken);
  const tokens = pool.length > 0 ? pool : [''];
  const format = resolveFormat(body.apiFormat, validated.url, body.probeModelId);
  const probeModelId = clampString(body.probeModelId, 160).trim();
  const candidates = buildCandidates(validated.url, validated.hasExplicitPath, format);
  const startedAt = Date.now();
  const fmtLabel =
    format === 'anthropic'
      ? 'Anthropic 协议'
      : format === 'gemini-native'
      ? 'Gemini 原生协议'
      : 'OpenAI 兼容协议';

  let resolvedBaseUrl = '';
  let models: string[] = [];
  let lastError = '';

  for (const cand of candidates) {
    const modelsUrl = `${cand.replace(/\/+$/, '')}/models`;
    for (let k = 0; k < tokens.length; k += 1) {
      try {
        const res = await safeFetch(modelsUrl, {
          method: 'GET',
          headers: buildHeaders(format, tokens[k], 'application/json'),
          signal: AbortSignal.timeout(12000),
        });
        const text = await res.text().catch(() => '');
        const trimmed = text.trim();
        const isHtml = /^<!doctype html|^<html[\s>]/i.test(trimmed);
        if (res.ok && !isHtml && (trimmed.startsWith('{') || trimmed.startsWith('['))) {
          models = extractModels(JSON.parse(trimmed));
          resolvedBaseUrl = cand;
          break;
        }
        if (res.status === 401 || isAuthErrText(trimmed)) {
          if (k < tokens.length - 1) continue;
          return jsonResponse(
            {
              ok: false,
              latencyMs: Date.now() - startedAt,
              detectedFormat: format,
              error: '令牌无效或未授权（401），请确认 API Key 是否完整。',
            },
            401
          );
        }
        lastError = isHtml
          ? `中转站返回了网页而非 API 数据（${modelsUrl}）`
          : `状态码 ${res.status}`;
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : '连接超时或被拒绝';
        break;
      }
    }
    if (resolvedBaseUrl) break;
  }

  if (!resolvedBaseUrl) {
    const probeModel = probeModelId || '__ping__';
    for (const cand of candidates) {
      const url = buildTargetUrl(cand, format, probeModel, false);
      const payload =
        format === 'anthropic'
          ? { model: probeModel, max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] }
          : format === 'gemini-native'
          ? { contents: [{ role: 'user', parts: [{ text: 'hi' }] }], generationConfig: { maxOutputTokens: 8 } }
          : { model: probeModel, max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] };
      for (let k = 0; k < tokens.length; k += 1) {
        try {
          const res = await safeFetch(url, {
            method: 'POST',
            headers: {
              ...buildHeaders(format, tokens[k], 'application/json'),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(10000),
          });
          const text = await res.text().catch(() => '');
          const trimmed = text.trim();
          const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
          if (isJson && (res.status === 401 || isAuthErrText(trimmed))) {
            if (k < tokens.length - 1) continue;
            return jsonResponse(
              {
                ok: false,
                latencyMs: Date.now() - startedAt,
                detectedFormat: format,
                error: '令牌无效或未授权（401），请检查 API Key。',
              },
              401
            );
          }
          if (isJson && ([200, 400, 422].includes(res.status) || (res.status === 404 && isModelNotFound(trimmed)))) {
            const latencyMs = Date.now() - startedAt;
            return jsonResponse({
              ok: true,
              latencyMs,
              models: [],
              resolvedBaseUrl: cand,
              detectedFormat: format,
              keyCount: pool.length,
              message: `对话接口在线（${fmtLabel} · ${latencyMs}ms），未开放模型列表，请手动添加模型名。`,
            });
          }
          break;
        } catch {
          break;
        }
      }
    }
    return jsonResponse(
      { ok: false, latencyMs: Date.now() - startedAt, detectedFormat: format, error: lastError || '连接失败，请核对地址与协议类型。' },
      502
    );
  }

  let probeNote = '';
  if (probeModelId) {
    const url = buildTargetUrl(resolvedBaseUrl, format, probeModelId, false);
    const payload =
      format === 'anthropic'
        ? { model: probeModelId, max_tokens: 12, messages: [{ role: 'user', content: '回复 OK' }] }
        : format === 'gemini-native'
        ? { contents: [{ role: 'user', parts: [{ text: '回复 OK' }] }], generationConfig: { maxOutputTokens: 12 } }
        : { model: probeModelId, max_tokens: 12, messages: [{ role: 'user', content: '回复 OK' }] };
    try {
      const pRes = await safeFetch(url, {
        method: 'POST',
        headers: {
          ...buildHeaders(format, tokens[0], 'application/json'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      probeNote = pRes.ok
        ? ` · 对话探针「${probeModelId}」通过`
        : ` · 对话探针返回 ${pRes.status}`;
    } catch {
      probeNote = ' · 对话探针异常';
    }
  }

  const latencyMs = Date.now() - startedAt;
  return jsonResponse({
    ok: true,
    latencyMs,
    models,
    resolvedBaseUrl,
    detectedFormat: format,
    keyCount: pool.length,
    message:
      models.length > 0
        ? `连接成功（${fmtLabel} · ${latencyMs}ms），获取到 ${models.length} 个模型${probeNote}。`
        : `连接成功（${fmtLabel} · ${latencyMs}ms）${probeNote}。`,
  });
}

async function handleChat(body: CustomProxyPayload): Promise<Response> {
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) return jsonResponse({ error: validated.error }, 400);
  const modelId = clampString(body.modelId, 160).trim();
  if (!modelId) return jsonResponse({ error: '请先选择要使用的模型。' }, 400);

  const pool = normalizeAuthTokenPool(body.authToken);
  const tokens = pool.length > 0 ? pool : [''];
  const format = resolveFormat(body.apiFormat, validated.url, modelId);
  const antiBlankRetry = body.antiBlankRetry !== false;
  const enablePromptCache = body.enablePromptCache !== false;
  const temperature =
    typeof body.temperature === 'number' && Number.isFinite(body.temperature)
      ? Math.min(2, Math.max(0, body.temperature))
      : undefined;
  const maxTokens =
    typeof body.maxTokens === 'number' && Number.isFinite(body.maxTokens) && body.maxTokens > 0
      ? Math.min(32768, Math.round(body.maxTokens))
      : undefined;
  const systemInstruction = clampString(body.systemInstruction, 32000).trim();
  const rawMsgs = Array.isArray(body.messages) ? body.messages : [];
  const filtered = rawMsgs
    .filter(
      (m): m is IncomingMessage =>
        Boolean(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim().length > 0
    )
    .slice(-40)
    .map((m) => ({ role: m.role, content: clampString(m.content, 8000) }));

  if (!filtered.length) return jsonResponse({ error: '消息内容不能为空。' }, 400);

  const conv = format === 'anthropic' || format === 'gemini-native' ? mergeConversation(filtered) : filtered;
  const stream = body.stream !== false;
  const candidates = buildCandidates(validated.url, validated.hasExplicitPath, format);
  const startedAt = Date.now();

  const buildPayload = (isStream: boolean, useCache = true) => {
    if (format === 'anthropic') {
      const cache = useCache && enablePromptCache && systemInstruction.length >= 256;
      return {
        model: modelId,
        max_tokens: maxTokens ?? 4096,
        stream: isStream,
        ...(temperature !== undefined ? { temperature } : {}),
        ...(systemInstruction
          ? {
              system: cache
                ? [{ type: 'text', text: systemInstruction, cache_control: { type: 'ephemeral' } }]
                : systemInstruction,
            }
          : {}),
        messages: conv,
      };
    }
    if (format === 'gemini-native') {
      const gc: Record<string, unknown> = {};
      if (temperature !== undefined) gc.temperature = temperature;
      if (maxTokens !== undefined) gc.maxOutputTokens = maxTokens;
      return {
        ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
        contents: conv.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        ...(Object.keys(gc).length > 0 ? { generationConfig: gc } : {}),
      };
    }
    return {
      model: modelId,
      stream: isStream,
      ...(temperature !== undefined ? { temperature } : {}),
      ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
      messages: [...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []), ...conv],
    };
  };

  let upstream: Response | null = null;
  let chosenBase = candidates[0];
  let chosenToken = tokens[0];
  let lastStatus = 502;
  let lastError = '无法连接上游接口。';

  for (const cand of candidates) {
    const url = buildTargetUrl(cand, format, modelId, stream);
    for (let k = 0; k < tokens.length; k += 1) {
      let attempt = await safeFetch(url, {
        method: 'POST',
        headers: {
          ...buildHeaders(format, tokens[k], stream ? 'text/event-stream, application/json' : 'application/json'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildPayload(stream, true)),
      });
      if (attempt.status === 400 && format === 'anthropic') {
        const err400 = await attempt.text().catch(() => '');
        if (err400.toLowerCase().includes('cache_control')) {
          attempt = await safeFetch(url, {
            method: 'POST',
            headers: {
              ...buildHeaders(format, tokens[k], stream ? 'text/event-stream, application/json' : 'application/json'),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(buildPayload(stream, false)),
          });
        } else {
          return jsonResponse({ error: `上游参数错误（400）：${err400.slice(0, 140)}` }, 400);
        }
      }
      if (attempt.ok) {
        upstream = attempt;
        chosenBase = cand;
        chosenToken = tokens[k];
        break;
      }
      const errText = await attempt.text().catch(() => '');
      lastStatus = attempt.status;
      if ((attempt.status === 401 || attempt.status === 429) && k < tokens.length - 1) continue;
      lastError = `上游返回 ${attempt.status}：${errText.replace(/<[^>]+>/g, ' ').slice(0, 140)}`;
      if (attempt.status === 404 && !isModelNotFound(errText)) break;
      return jsonResponse({ error: lastError }, attempt.status);
    }
    if (upstream) break;
  }

  if (!upstream) return jsonResponse({ error: lastError }, lastStatus);

  const parseJson = (raw: string): { text: string; thought: string; usage?: NormalizedUsage; error?: string } => {
    let data: Record<string, unknown> = {};
    try {
      data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    } catch {
      return { text: '', thought: '', error: '上游返回格式异常。' };
    }
    const errObj = data.error as { message?: string } | undefined;
    if (errObj?.message) return { text: '', thought: '', error: `上游报错：${errObj.message.slice(0, 180)}` };
    if (format === 'anthropic') {
      const blocks = Array.isArray(data.content) ? data.content : [];
      let text = '';
      let thought = '';
      for (const b of blocks) {
        const item = b as { type?: string; text?: string; thinking?: string };
        if (item?.type === 'thinking' && item.thinking) thought += item.thinking;
        else if (item?.text) text += item.text;
      }
      return { text, thought };
    }
    if (format === 'gemini-native') {
      const cands = Array.isArray(data.candidates) ? data.candidates : [];
      const parts = Array.isArray((cands[0] as { content?: { parts?: unknown[] } } | undefined)?.content?.parts)
        ? (cands[0] as { content: { parts: unknown[] } }).content.parts
        : [];
      let text = '';
      let thought = '';
      for (const p of parts) {
        const part = p as { thought?: boolean; text?: string };
        if (!part?.text) continue;
        if (part.thought) thought += part.text;
        else text += part.text;
      }
      return { text, thought };
    }
    const choices = Array.isArray(data.choices) ? data.choices : [];
    const msg = (choices[0] as { message?: { content?: unknown; reasoning_content?: string; reasoning?: string } } | undefined)?.message;
    return {
      text: extractText(msg?.content),
      thought: msg?.reasoning_content || msg?.reasoning || '',
    };
  };

  const retryNonStream = async () => {
    try {
      const r = await safeFetch(buildTargetUrl(chosenBase, format, modelId, false), {
        method: 'POST',
        headers: {
          ...buildHeaders(format, chosenToken, 'application/json'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildPayload(false, false)),
      });
      if (!r.ok) return null;
      const p = parseJson(await r.text().catch(() => ''));
      if (p.error || !p.text.trim()) return null;
      return p;
    } catch {
      return null;
    }
  };

  const ct = (upstream.headers.get('content-type') || '').toLowerCase();
  if (!stream || ct.includes('application/json')) {
    let parsed = parseJson(await upstream.text().catch(() => ''));
    let antiBlankRetried = false;
    if (!parsed.error && !parsed.text.trim() && antiBlankRetry) {
      const retried = await retryNonStream();
      if (retried) {
        parsed = retried;
        antiBlankRetried = true;
      }
    }
    if (parsed.error) return jsonResponse({ error: parsed.error }, 502);
    if (!stream) {
      return jsonResponse({ text: parsed.text, thought: parsed.thought, antiBlankRetried, durationMs: Date.now() - startedAt });
    }
    const out: string[] = [];
    if (parsed.thought) out.push(`data: ${JSON.stringify({ type: 'thought', text: parsed.thought })}\n\n`);
    if (parsed.text) out.push(`data: ${JSON.stringify({ type: 'delta', text: parsed.text })}\n\n`);
    out.push(`data: ${JSON.stringify({ type: 'done', durationMs: Date.now() - startedAt, antiBlankRetried })}\n\n`);
    return new Response(out.join(''), {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
    });
  }

  const reader = upstream.body?.getReader();
  if (!reader) return jsonResponse({ error: '无法读取流式响应。' }, 502);

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const sse = new ReadableStream({
    async start(controller) {
      let buffer = '';
      let hasText = false;
      const emit = (obj: Record<string, unknown>) =>
        controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      const handleLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) return;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') return;
        try {
          const p = JSON.parse(payload) as Record<string, unknown>;
          if (format === 'anthropic') {
            const d = p.delta as { type?: string; text?: string; thinking?: string } | undefined;
            if (d?.type === 'thinking_delta' && d.thinking) emit({ type: 'thought', text: d.thinking });
            else if (d?.type === 'text_delta' && d.text) {
              if (d.text.trim()) hasText = true;
              emit({ type: 'delta', text: d.text });
            }
            return;
          }
          if (format === 'gemini-native') {
            const cands = Array.isArray(p.candidates) ? p.candidates : [];
            const parts = Array.isArray((cands[0] as { content?: { parts?: unknown[] } } | undefined)?.content?.parts)
              ? (cands[0] as { content: { parts: unknown[] } }).content.parts
              : [];
            for (const item of parts) {
              const part = item as { thought?: boolean; text?: string };
              if (!part?.text) continue;
              if (part.thought) emit({ type: 'thought', text: part.text });
              else {
                if (part.text.trim()) hasText = true;
                emit({ type: 'delta', text: part.text });
              }
            }
            return;
          }
          const choices = Array.isArray(p.choices) ? p.choices : [];
          const d = (choices[0] as { delta?: { content?: unknown; reasoning_content?: string; reasoning?: string } } | undefined)?.delta;
          if (d?.reasoning_content || d?.reasoning) emit({ type: 'thought', text: d.reasoning_content || d.reasoning });
          const t = extractText(d?.content);
          if (t) {
            if (t.trim()) hasText = true;
            emit({ type: 'delta', text: t });
          }
        } catch {
          // ignore
        }
      };
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) handleLine(line);
        }
        if (buffer.trim()) handleLine(buffer);
        let antiBlankRetried = false;
        if (!hasText && antiBlankRetry) {
          const retried = await retryNonStream();
          if (retried) {
            antiBlankRetried = true;
            if (retried.thought) emit({ type: 'thought', text: retried.thought });
            emit({ type: 'delta', text: retried.text });
          }
        }
        emit({ type: 'done', durationMs: Date.now() - startedAt, antiBlankRetried });
      } catch (err) {
        emit({ type: 'error', message: err instanceof Error ? err.message : '流式中断' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(sse, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
  });
}

async function handleImage(body: CustomProxyPayload): Promise<Response> {
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) return jsonResponse({ error: validated.error }, 400);
  const prompt = clampString(body.prompt, 2500).trim();
  if (!prompt) return jsonResponse({ error: '生图提示词不能为空。' }, 400);
  const token = normalizeAuthTokenPool(body.authToken)[0] || '';
  const sizeMap: Record<string, string> = {
    '1:1': '1024x1024',
    '3:4': '768x1024',
    '4:3': '1024x768',
    '9:16': '768x1344',
    '16:9': '1344x768',
  };
  const candidates = buildCandidates(validated.url, validated.hasExplicitPath, 'openai');
  for (const cand of candidates) {
    const res = await safeFetch(`${cand.replace(/\/+$/, '')}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        model: clampString(body.modelId, 160).trim() || 'dall-e-3',
        prompt,
        ...(body.negativePrompt ? { negative_prompt: clampString(body.negativePrompt, 1000) } : {}),
        n: 1,
        size: sizeMap[String(body.aspectRatio || '3:4')] || '1024x1024',
      }),
      signal: AbortSignal.timeout(90000),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        data?: Array<{ b64_json?: string; url?: string }>;
        url?: string;
      };
      const first = data.data?.[0];
      if (first?.b64_json) {
        const b64 = first.b64_json.trim();
        return jsonResponse({ url: b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`, mimeType: 'image/png' });
      }
      if (first?.url || data.url) return jsonResponse({ url: first?.url || data.url, mimeType: 'image/png' });
      return jsonResponse({ error: '生图接口未返回有效图片。' }, 502);
    }
    if (res.status !== 404 && res.status !== 405) {
      return jsonResponse({ error: `生图接口返回 ${res.status}` }, res.status);
    }
  }
  return jsonResponse({ error: '未找到可用的生图接口路径。' }, 404);
}

async function handleTts(body: CustomProxyPayload): Promise<Response> {
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) return jsonResponse({ error: validated.error }, 400);
  const text = clampString(body.text, 2200).trim();
  if (!text) return jsonResponse({ error: '没有可供朗读的文本内容。' }, 400);
  const token = normalizeAuthTokenPool(body.authToken)[0] || '';
  const speed = Number.isFinite(Number(body.speed)) ? Math.max(0.5, Math.min(2, Number(body.speed))) : 1;
  const candidates = buildCandidates(validated.url, validated.hasExplicitPath, 'openai');
  for (const cand of candidates) {
    const res = await safeFetch(`${cand.replace(/\/+$/, '')}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg, audio/*, application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        model: clampString(body.modelId, 160).trim() || 'tts-1',
        input: text,
        voice: clampString(body.voiceId, 80).trim() || 'alloy',
        speed,
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (res.ok) {
      const ct = (res.headers.get('content-type') || 'audio/mpeg').split(';')[0];
      const bytes = new Uint8Array(await res.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return jsonResponse({ audioUrl: `data:${ct};base64,${btoa(bin)}` });
    }
    if (res.status !== 404 && res.status !== 405) {
      return jsonResponse({ error: `语音接口返回 ${res.status}` }, res.status);
    }
  }
  return jsonResponse({ error: '未找到可用的语音接口路径。' }, 404);
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: '仅支持 POST 请求。' }, 405);
  }
  let body: CustomProxyPayload = {};
  try {
    body = (await req.json()) as CustomProxyPayload;
  } catch {
    return jsonResponse({ error: '请求体不是有效的 JSON。' }, 400);
  }
  const pathname = new URL(req.url).pathname.toLowerCase();
  if (pathname.endsWith('/test')) return handleTest(body);
  if (pathname.endsWith('/chat')) return handleChat(body);
  if (pathname.endsWith('/image')) return handleImage(body);
  if (pathname.endsWith('/tts')) return handleTts(body);
  return jsonResponse({ code: 'APP_ROUTE_NOT_FOUND', error: `未找到路由 ${pathname}` }, 404);
}
