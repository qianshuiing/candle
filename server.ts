import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium', 'high']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// 语音 TTS 需要 v1beta 端点
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  model?: string;
  thinkingLevel?: string;
  stream?: boolean;
  systemInstruction?: string;
  messages?: IncomingMessage[];
}

interface CustomProxyBody extends ChatRequestBody {
  baseUrl?: string;
  authToken?: string;
  modelId?: string;
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function cleanInvisibleChars(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

function normalizeAuthToken(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let token = cleanInvisibleChars(raw);
  // 去掉误粘的首尾引号或重复的 Bearer 前缀，并剔除控制字符
  token = token.replace(/^['"]+|['"]+$/g, '').trim();
  token = token.replace(/^Bearer\s+/i, '').trim();
  return token.replace(/[\r\n\0]/g, '');
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(clean);
  if (version === 4) {
    return isPrivateIpv4(clean);
  }
  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;
    // IPv4-mapped IPv6（点分十进制形式，如 ::ffff:127.0.0.1）
    const mappedDotted = clean.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mappedDotted) return isPrivateIpv4(mappedDotted[1]);
    // IPv4-mapped IPv6（十六进制形式，如 ::ffff:7f00:1）
    const mappedHex = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIpv4(ipv4);
    }
    // 唯一本地地址 fc00::/7 与链路本地地址 fe80::/10
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !lower ||
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIP(lower)) {
    return isBlockedIpAddress(lower);
  }
  return false;
}

function normalizeAndValidateBaseUrl(raw: unknown): { ok: true; url: string; hasExplicitPath: boolean } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: '请填写有效的 API 接口地址。' };
  }
  let cleaned = cleanInvisibleChars(raw);
  if (!cleaned) {
    return { ok: false, error: '请填写有效的 API 接口地址。' };
  }
  // 去掉首尾引号和误粘的中文逗号/句号
  cleaned = cleaned.replace(/^['"]+|['"]+$/g, '').replace(/[，。；、]+$/g, '').trim();
  // 如果用户忘记输入协议头（例如 api.example.com/v1），自动补全 https://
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
    return { ok: false, error: '出于安全限制，服务端代理不允许请求本地或内网地址。' };
  }

  // 清除查询参数、哈希和结尾多余的接口后缀，保留干净的基础前缀
  parsed.search = '';
  parsed.hash = '';
  let pathname = parsed.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  pathname = pathname
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/images\/generations$/i, '')
    .replace(/\/audio\/speech$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/v1\/v1$/i, '/v1')
    .replace(/\/+$/, '');
  parsed.pathname = pathname || '';

  return {
    ok: true,
    url: parsed.toString().replace(/\/+$/, ''),
    hasExplicitPath: Boolean(pathname && pathname !== '/'),
  };
}

async function assertPublicHost(targetUrl: string): Promise<{ ok: true } | { ok: false; error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { ok: false, error: '无效的目标地址。' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: '仅支持 https:// 或 http:// 协议地址。' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: '出于安全限制，服务端代理不允许请求本地或内网地址。' };
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!net.isIP(host)) {
    try {
      const records = await dns.lookup(host, { all: true, verbatim: true });
      if (!records.length) {
        return { ok: false, error: '无法解析中转站域名，请检查拼写是否正确。' };
      }
      for (const rec of records) {
        if (isBlockedIpAddress(rec.address)) {
          return { ok: false, error: '出于安全限制，目标域名指向了内网或保留地址，已拦截。' };
        }
      }
    } catch {
      return { ok: false, error: '无法解析中转站域名，请检查地址拼写或确认该域名可从外网访问。' };
    }
  }
  return { ok: true };
}

const RELAY_USER_AGENT =
  'Mozilla/5.0 (compatible; NocturneRelayClient/1.0; +https://nocturne.local)';

async function safeFetchRelay(
  initialUrl: string,
  init: RequestInit,
  maxRedirects = 3
): Promise<Response> {
  let currentUrl = initialUrl;
  const baseHeaders = new Headers(init.headers);
  if (!baseHeaders.has('User-Agent')) {
    baseHeaders.set('User-Agent', RELAY_USER_AGENT);
  }

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await assertPublicHost(currentUrl);
    if (!check.ok) {
      throw new Error(check.error);
    }

    const res = await fetch(currentUrl, {
      ...init,
      headers: baseHeaders,
      redirect: 'manual',
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc || hop === maxRedirects) {
        return res;
      }
      const nextUrl = new URL(loc, currentUrl).toString();
      // 跨主机重定向时不泄露 Authorization 头
      const prevHost = new URL(currentUrl).host.toLowerCase();
      const nextHost = new URL(nextUrl).host.toLowerCase();
      if (prevHost !== nextHost) {
        baseHeaders.delete('Authorization');
      }
      currentUrl = nextUrl;
      continue;
    }

    return res;
  }

  throw new Error('中转站重定向次数过多，请直接使用最终接口地址。');
}

function formatRelayNetworkError(err: unknown): string {
  const e = err as { message?: string; name?: string; cause?: { code?: string; message?: string } };
  const msg = `${e?.message || ''} ${e?.cause?.code || ''} ${e?.cause?.message || ''}`;
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError' || msg.includes('timeout')) {
    return '连接超时，中转站响应过慢或当前服务器无法访问该网络。';
  }
  if (msg.includes('出于安全限制') || msg.includes('无法解析中转站域名')) {
    return e?.message || '目标地址未通过安全或域名校验。';
  }
  if (msg.includes('ENOTFOUND') || msg.includes('EAI_AGAIN')) {
    return '无法解析中转站域名，请检查地址拼写是否有误。';
  }
  if (msg.includes('ECONNREFUSED')) {
    return '中转站拒绝连接，请确认地址与端口是否正常运行。';
  }
  if (msg.includes('CERT_') || msg.includes('certificate') || msg.includes('UNABLE_TO_VERIFY')) {
    return '中转站 HTTPS 证书校验失败，请联系中转站检查 SSL 证书。';
  }
  if (msg.includes('ECONNRESET') || msg.includes('socket hang up')) {
    return '连接被中转站中途断开，请稍后重试或检查防火墙限制。';
  }
  return `无法连接该地址：${e?.message || '网络超时或被拒绝'}`;
}

function extractModelsFromPayload(payload: unknown): string[] {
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

function extractTextContent(value: unknown): string {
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

function formatFriendlyError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '未知错误');
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('401') || raw.includes('403')) {
    return {
      status: 403,
      message: '当前服务的 Gemini API 密钥无效或未配置，请在 Settings > Secrets 中检查配置。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: '请求过于频繁或当前配额已用尽，请稍后再试，或在 Settings > Secrets 中切换付费密钥。',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: '所选模型暂不可用，请在「设置 → 模型与连接」中切换至默认模型后重试。',
    };
  }
  return { status: 500, message: `烛火暂歇，连接中断：${raw.slice(0, 180)}` };
}

function extractThoughtTextFromStep(step: unknown): string {
  if (!step || typeof step !== 'object') return '';
  const obj = step as { type?: string; summary?: unknown; text?: unknown };
  if (Array.isArray(obj.summary)) {
    return obj.summary
      .filter((item): item is { type?: string; text?: string } => Boolean(item) && typeof item === 'object')
      .filter((item) => item.type === 'text' && typeof item.text === 'string')
      .map((item) => item.text || '')
      .join('');
  }
  if (typeof obj.text === 'string') return obj.text;
  return '';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    models: Array.from(ALLOWED_MODELS),
  });
});

app.post('/api/chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    res.status(503).json({
      error: '服务端尚未检测到 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再发起对话。',
    });
    return;
  }

  const body = (req.body ?? {}) as ChatRequestBody;
  const requestedModel = typeof body.model === 'string' ? body.model.trim() : 'gemini-helium';
  const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-helium';

  const rawThinking = typeof body.thinkingLevel === 'string' ? body.thinkingLevel.trim() : 'low';
  const thinkingLevel = ALLOWED_THINKING.has(rawThinking) ? rawThinking : 'low';

  const systemInstruction = clampString(body.systemInstruction, 32000).trim();
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const validMessages = rawMessages
    .filter(
      (m): m is IncomingMessage =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .slice(-40)
    .map((m) => ({
      role: m.role,
      content: clampString(m.content, 8000),
    }));

  if (validMessages.length === 0) {
    res.status(400).json({ error: '消息内容不能为空。' });
    return;
  }

  const interactionInput = validMessages.map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
  );

  const shouldStream = body.stream !== false;
  const startedAt = Date.now();

  if (!shouldStream) {
    try {
      const interaction = await ai.interactions.create({
        model,
        input: interactionInput,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        generation_config: {
          thinking_level: thinkingLevel as 'minimal' | 'low' | 'medium' | 'high',
        },
        store: false,
      });

      const thoughtText = (interaction.steps ?? [])
        .filter((s) => s.type === 'thought')
        .map((s) => extractThoughtTextFromStep(s))
        .filter(Boolean)
        .join('\n\n');

      res.json({
        text: interaction.output_text ?? '',
        thought: thoughtText,
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      const { status, message } = formatFriendlyError(err);
      res.status(status).json({ error: message });
    }
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const stream = await ai.interactions.create({
      model,
      input: interactionInput,
      ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
      generation_config: {
        thinking_level: thinkingLevel as 'minimal' | 'low' | 'medium' | 'high',
      },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (clientClosed) break;

      if (event.event_type === 'step.delta' && event.delta) {
        const delta = event.delta as {
          type?: string;
          text?: string;
          content?: { type?: string; text?: string };
        };
        if (delta.type === 'text' && delta.text) {
          sendEvent({ type: 'delta', text: delta.text });
        } else if (delta.type === 'thought_summary') {
          const tText = delta.content?.type === 'text' ? delta.content.text : delta.text;
          if (tText) sendEvent({ type: 'thought', text: tText });
        } else if (delta.type === 'thought' && delta.text) {
          sendEvent({ type: 'thought', text: delta.text });
        }
      } else if (event.event_type === 'step.stop') {
        const stopEvt = event as { step?: { type?: string; summary?: unknown; text?: unknown } };
        if (stopEvt.step?.type === 'thought') {
          const tText = extractThoughtTextFromStep(stopEvt.step);
          if (tText) sendEvent({ type: 'thought_replace', text: tText });
        }
      }
    }

    sendEvent({ type: 'done', durationMs: Date.now() - startedAt });
  } catch (err) {
    const { message } = formatFriendlyError(err);
    sendEvent({ type: 'error', message });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

function buildCandidateBaseUrls(baseUrl: string, hasExplicitPath: boolean): string[] {
  const clean = baseUrl.replace(/\/+$/, '');
  const list = [clean];
  // 中转站最常见的漏写 /v1 或多写 /v1 情况自动兼容探测
  if (!hasExplicitPath) {
    list.unshift(`${clean}/v1`);
  } else if (!/\/v\d+(?:beta)?(?:\/openai)?$/i.test(clean) && !clean.endsWith('/openai')) {
    list.push(`${clean}/v1`);
  }
  return Array.from(new Set(list));
}

function buildModelsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/models`;
}

function buildChatCompletionsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
}

function buildFriendlyStatusHint(status: number, bodyText: string): string {
  const lower = bodyText.toLowerCase();
  if (lower.includes('cloudflare') || lower.includes('cf-chl') || lower.includes('just a moment')) {
    return '中转站开启了 Cloudflare 人机验证/防火墙，拦截了服务器请求，请尝试更换直连 API 地址或关闭该线路的盾。';
  }
  if (status === 401) {
    return '令牌无效或未授权（401），请确认密钥是否复制完整（无需手动加 Bearer）。';
  }
  if (status === 403) {
    return '访问被拒绝（403），可能是密钥无权限、IP 受限或中转站防火墙拦截。';
  }
  if (status === 404) {
    return '未找到对应接口（404），请确认中转站地址末尾是否需要加上 /v1。';
  }
  if (status === 429) {
    return '中转站提示额度不足或请求过于频繁（429），请稍后再试或检查账户余额。';
  }
  if (status >= 500) {
    return `中转站服务端异常（${status}），请稍后重试或联系站点管理员。`;
  }
  const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 140);
  return snippet ? `连接返回状态码 ${status}：${snippet}` : `连接返回状态码 ${status}，请检查接口地址或访问令牌。`;
}

// 自定义 OpenAI 兼容地址：测试连通性并拉取可选模型清单（兼容省略 /v1、未开放 /models 等中转站）
app.post('/api/custom-proxy/test', async (req, res) => {
  const body = (req.body ?? {}) as CustomProxyBody;
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) {
    res.status(400).json({ ok: false, error: validated.error });
    return;
  }

  const token = normalizeAuthToken(body.authToken);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const candidates = buildCandidateBaseUrls(validated.url, validated.hasExplicitPath);
  const startedAt = Date.now();
  let lastStatus = 0;
  let lastError = '';
  let sawHtmlTrap = false;

  try {
    for (const candidateBase of candidates) {
      const modelsUrl = buildModelsUrl(candidateBase);
      const upstream = await safeFetchRelay(modelsUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(15000),
      });

      const latencyMs = Date.now() - startedAt;
      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const rawText = await upstream.text().catch(() => '');
      const trimmed = rawText.trim();
      const looksLikeHtml =
        contentType.includes('text/html') || /^<!doctype html|^<html[\s>]/i.test(trimmed);

      if (upstream.ok) {
        if (looksLikeHtml) {
          sawHtmlTrap = true;
          lastStatus = upstream.status;
          lastError = '该地址返回了网页而不是 API 数据，请确认地址末尾是否需要加上 /v1。';
          continue;
        }
        let parsed: unknown = null;
        try {
          parsed = trimmed ? JSON.parse(trimmed) : {};
        } catch {
          sawHtmlTrap = true;
          lastStatus = upstream.status;
          lastError = '中转站返回的内容不是标准 JSON，请检查接口地址是否填写正确。';
          continue;
        }
        const models = extractModelsFromPayload(parsed);
        const autoFixedNote =
          candidateBase !== validated.url ? `，已自动适配为 ${candidateBase}` : '';
        res.json({
          ok: true,
          latencyMs,
          models,
          resolvedBaseUrl: candidateBase,
          message:
            models.length > 0
              ? `连接成功（${latencyMs}ms），获取到 ${models.length} 个模型${autoFixedNote}。`
              : `连接成功（${latencyMs}ms）${autoFixedNote}。如未列出模型，可在下方手动添加。`,
        });
        return;
      }

      lastStatus = upstream.status;
      if (looksLikeHtml) {
        sawHtmlTrap = true;
        lastError = buildFriendlyStatusHint(upstream.status, rawText);
        // 404 HTML 页可能是漏了 /v1，继续尝试下一个候选地址
        if (upstream.status === 404) continue;
      } else {
        lastError = buildFriendlyStatusHint(upstream.status, rawText);
      }

      // 401 说明路径通了但密钥错误，直接返回明确提示
      if (upstream.status === 401) {
        res.status(401).json({ ok: false, latencyMs, error: lastError });
        return;
      }

      // 404/405/501 时先尝试下一个候选 /v1 地址
      if (upstream.status === 404 || upstream.status === 405 || upstream.status === 501) {
        continue;
      }

      // 其他非 HTML 错误（例如 403 禁止拉取模型列表），稍后做轻量 chat 探测
      break;
    }

    // 兜底：部分中转站禁用了 GET /models（返回 403/404/405/501），改用最小空参数探测 POST /chat/completions 是否真实存在
    if (!sawHtmlTrap && [403, 404, 405, 501].includes(lastStatus)) {
      for (const candidateBase of candidates) {
        try {
          const probeRes = await safeFetchRelay(buildChatCompletionsUrl(candidateBase), {
            method: 'POST',
            headers: {
              ...headers,
              'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(10000),
            body: JSON.stringify({ model: '__ping__', messages: [] }),
          });
          const probeType = (probeRes.headers.get('content-type') || '').toLowerCase();
          const probeText = await probeRes.text().catch(() => '');
          const isJson = probeType.includes('application/json') || probeText.trim().startsWith('{');
          if (isJson && probeRes.status === 401) {
            res.status(401).json({
              ok: false,
              latencyMs: Date.now() - startedAt,
              error: buildFriendlyStatusHint(401, probeText),
            });
            return;
          }
          // 返回 JSON 且状态为 400/404/422/200（说明对话接口确实在线，只是未提供有效模型名）
          if (isJson && [200, 400, 422].includes(probeRes.status)) {
            const autoFixedNote =
              candidateBase !== validated.url ? `，已自动适配为 ${candidateBase}` : '';
            res.json({
              ok: true,
              latencyMs: Date.now() - startedAt,
              models: [],
              resolvedBaseUrl: candidateBase,
              message: `中转站对话接口已连通（未开放模型列表${autoFixedNote}），请在下方手动添加模型名。`,
            });
            return;
          }
        } catch {
          // 忽略探测异常，继续回落到原始报错
        }
      }
    }

    res.status(lastStatus || 502).json({
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: lastError || '未能连接该中转站，请检查地址（建议带 /v1）与密钥。',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: formatRelayNetworkError(err),
    });
  }
});

// 自定义 OpenAI 兼容地址：安全代理聊天请求（支持思考链分离与非流式 JSON 自动回退）
app.post('/api/custom-proxy/chat', async (req, res) => {
  const body = (req.body ?? {}) as CustomProxyBody;
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  const modelId = clampString(body.modelId, 160).trim();
  if (!modelId) {
    res.status(400).json({ error: '请先选择要使用的模型。' });
    return;
  }

  const token = normalizeAuthToken(body.authToken);
  const systemInstruction = clampString(body.systemInstruction, 32000).trim();
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages = [
    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
    ...rawMessages
      .filter(
        (m): m is IncomingMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-40)
      .map((m) => ({ role: m.role, content: clampString(m.content, 8000) })),
  ];

  const shouldStream = body.stream !== false;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: shouldStream ? 'text/event-stream, application/json' : 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const endpointUrl = buildChatCompletionsUrl(validated.url);
  const startedAt = Date.now();
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => abortController.abort(), 120000);
  req.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const upstream = await safeFetchRelay(endpointUrl, {
      method: 'POST',
      headers,
      signal: abortController.signal,
      body: JSON.stringify({
        model: modelId,
        messages,
        stream: shouldStream,
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(upstream.status).json({
        error: buildFriendlyStatusHint(upstream.status, errText),
      });
      return;
    }

    const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
    const isJsonResponse = upstreamType.includes('application/json');

    if (!shouldStream || isJsonResponse) {
      const rawText = await upstream.text().catch(() => '');
      let data: {
        choices?: Array<{
          message?: { content?: unknown; reasoning_content?: string; reasoning?: string };
        }>;
        error?: { message?: string };
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        const errHint = upstreamType.includes('text/html')
          ? '中转站返回了网页而非接口数据，请检查地址末尾是否需要加上 /v1。'
          : '中转站返回的数据格式异常，请检查地址或模型名。';
        if (!shouldStream) {
          res.status(502).json({ error: errHint });
          return;
        }
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.write(`data: ${JSON.stringify({ type: 'error', message: errHint })}\n\n`);
        res.end();
        return;
      }

      if (data.error?.message) {
        const errHint = `上游报错：${data.error.message.slice(0, 180)}`;
        if (!shouldStream) {
          res.status(502).json({ error: errHint });
          return;
        }
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.write(`data: ${JSON.stringify({ type: 'error', message: errHint })}\n\n`);
        res.end();
        return;
      }

      const msg = data.choices?.[0]?.message;
      const text = extractTextContent(msg?.content);
      const thought = msg?.reasoning_content || msg?.reasoning || '';

      if (!shouldStream) {
        res.json({
          text,
          thought,
          durationMs: Date.now() - startedAt,
        });
        return;
      }

      // 有些中转站即使传了 stream:true 仍返回整段 JSON，这里自动转换为前端 SSE 事件
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      if (thought) {
        res.write(`data: ${JSON.stringify({ type: 'thought', text: thought })}\n\n`);
      }
      if (text) {
        res.write(`data: ${JSON.stringify({ type: 'delta', text })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: 'done', durationMs: Date.now() - startedAt })}\n\n`);
      res.end();
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const reader = upstream.body?.getReader();
    if (!reader) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: '无法读取上游流式响应' })}\n\n`);
      res.end();
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{
              delta?: { content?: unknown; reasoning_content?: string; reasoning?: string };
            }>;
            error?: { message?: string };
          };
          if (parsed.error?.message) {
            res.write(`data: ${JSON.stringify({ type: 'error', message: parsed.error.message.slice(0, 180) })}\n\n`);
            continue;
          }
          const d = parsed.choices?.[0]?.delta;
          const thoughtChunk = d?.reasoning_content || d?.reasoning;
          if (thoughtChunk) {
            res.write(`data: ${JSON.stringify({ type: 'thought', text: thoughtChunk })}\n\n`);
          }
          const textChunk = extractTextContent(d?.content);
          if (textChunk) {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: textChunk })}\n\n`);
          }
        } catch {
          // 忽略非 JSON 心跳行
        }
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'done', durationMs: Date.now() - startedAt })}\n\n`);
    res.end();
  } catch (err) {
    const message = formatRelayNetworkError(err);
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    } else if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
      res.end();
    }
  } finally {
    clearTimeout(timeoutTimer);
  }
});

// ==================== 生图代理（官方 Gemini / 自定义 OpenAI 兼容） ====================

const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);

app.post('/api/image', async (req, res) => {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    res.status(503).json({ error: '服务端尚未检测到 GEMINI_API_KEY。' });
    return;
  }
  const body = (req.body ?? {}) as {
    prompt?: string;
    negativePrompt?: string;
    aspectRatio?: string;
    model?: string;
  };
  const positive = clampString(body.prompt, 2500).trim();
  if (!positive) {
    res.status(400).json({ error: '生图提示词不能为空。' });
    return;
  }
  const negative = clampString(body.negativePrompt, 1000).trim();
  const aspectRatio = ALLOWED_ASPECT_RATIOS.has(String(body.aspectRatio || ''))
    ? String(body.aspectRatio)
    : '3:4';

  const fullPrompt = negative
    ? `${positive}\n\nAvoid including: ${negative}`
    : positive;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.1-flash-lite-image',
      input: fullPrompt,
      response_format: {
        type: 'image',
        aspect_ratio: aspectRatio as '1:1' | '3:4' | '4:3' | '9:16' | '16:9',
      },
      store: false,
    });
    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({ error: '模型未能生成有效图片，请尝试调整描述后重试。' });
      return;
    }
    const mimeType = img.mime_type || 'image/png';
    res.json({
      url: `data:${mimeType};base64,${img.data}`,
      mimeType,
    });
  } catch (err) {
    const { status, message } = formatFriendlyError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/custom-proxy/image', async (req, res) => {
  const body = (req.body ?? {}) as {
    baseUrl?: string;
    authToken?: string;
    modelId?: string;
    prompt?: string;
    negativePrompt?: string;
    aspectRatio?: string;
  };
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const prompt = clampString(body.prompt, 2500).trim();
  if (!prompt) {
    res.status(400).json({ error: '生图提示词不能为空。' });
    return;
  }
  const negativePrompt = clampString(body.negativePrompt, 1000).trim();
  const baseUrl = validated.url.replace(/\/models$/i, '');
  const endpointUrl = baseUrl.endsWith('/images/generations')
    ? baseUrl
    : `${baseUrl}/images/generations`;
  const modelId = clampString(body.modelId, 160).trim() || 'dall-e-3';
  const sizeMap: Record<string, string> = {
    '1:1': '1024x1024',
    '3:4': '768x1024',
    '4:3': '1024x768',
    '9:16': '768x1344',
    '16:9': '1344x768',
  };
  const size = sizeMap[String(body.aspectRatio || '3:4')] || '1024x1024';

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const imageToken = normalizeAuthToken(body.authToken);
  if (imageToken) {
    headers.Authorization = `Bearer ${imageToken}`;
  }

  try {
    const upstream = await safeFetchRelay(endpointUrl, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model: modelId,
        prompt,
        ...(negativePrompt ? { negative_prompt: negativePrompt } : {}),
        n: 1,
        size,
      }),
    });
    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(upstream.status).json({
        error: buildFriendlyStatusHint(upstream.status, errText),
      });
      return;
    }
    const data = (await upstream.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };
    const first = data.data?.[0];
    if (first?.b64_json) {
      res.json({ url: `data:image/png;base64,${first.b64_json}`, mimeType: 'image/png' });
      return;
    }
    if (first?.url) {
      res.json({ url: first.url, mimeType: 'image/png' });
      return;
    }
    res.status(502).json({ error: '生图接口未返回图片 URL 或 base64 数据。' });
  } catch (err) {
    res.status(502).json({
      error: formatRelayNetworkError(err),
    });
  }
});

// ==================== 语音朗读代理（官方 Gemini TTS / 自定义 OpenAI 兼容） ====================

const ALLOWED_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

app.post('/api/tts', async (req, res) => {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    res.status(503).json({ error: '服务端尚未检测到 GEMINI_API_KEY。' });
    return;
  }
  const body = (req.body ?? {}) as {
    text?: string;
    voiceId?: string;
    styleHint?: string;
  };
  const text = clampString(body.text, 2200).trim();
  if (!text) {
    res.status(400).json({ error: '没有可供朗读的文本内容。' });
    return;
  }
  const voice = ALLOWED_GEMINI_VOICES.has(String(body.voiceId || ''))
    ? String(body.voiceId)
    : 'Kore';
  const styleHint = clampString(body.styleHint, 240).trim();

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          ...(styleHint
            ? {
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: styleHint,
                  },
                ],
              }
            : {}),
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'zh-CN',
            voice,
          },
        ],
      },
      store: false,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: '语音模型未能生成音频，请稍后重试。' });
      return;
    }
    res.json({
      audioUrl: `data:${audio.mime_type || 'audio/wav'};base64,${audio.data}`,
    });
  } catch (err) {
    const { status, message } = formatFriendlyError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/custom-proxy/tts', async (req, res) => {
  const body = (req.body ?? {}) as {
    baseUrl?: string;
    authToken?: string;
    modelId?: string;
    text?: string;
    voiceId?: string;
    speed?: number;
  };
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const text = clampString(body.text, 2200).trim();
  if (!text) {
    res.status(400).json({ error: '没有可供朗读的文本内容。' });
    return;
  }
  const baseUrl = validated.url.replace(/\/models$/i, '');
  const endpointUrl = baseUrl.endsWith('/audio/speech')
    ? baseUrl
    : `${baseUrl}/audio/speech`;
  const modelId = clampString(body.modelId, 160).trim() || 'tts-1';
  const voice = clampString(body.voiceId, 80).trim() || 'alloy';
  const speed = Number.isFinite(Number(body.speed))
    ? Math.max(0.5, Math.min(2, Number(body.speed)))
    : 1;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const ttsToken = normalizeAuthToken(body.authToken);
  if (ttsToken) {
    headers.Authorization = `Bearer ${ttsToken}`;
  }

  try {
    const upstream = await safeFetchRelay(endpointUrl, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: modelId,
        input: text,
        voice,
        speed,
      }),
    });
    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(upstream.status).json({
        error: buildFriendlyStatusHint(upstream.status, errText),
      });
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.json({
      audioUrl: `data:${contentType.split(';')[0]};base64,${buffer.toString('base64')}`,
    });
  } catch (err) {
    res.status(502).json({
      error: formatRelayNetworkError(err),
    });
  }
});

async function startServer() {
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOCTURNE server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
