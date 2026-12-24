import 'dotenv/config';
import express from 'express';
import fs from 'fs';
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

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function normalizeAndValidateBaseUrl(raw: unknown): { ok: true; url: string } | { ok: false; error: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: '请填写有效的 API 接口地址。' };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, error: 'API 地址格式不正确，请输入完整的 https:// 地址。' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: '仅支持 https:// 或 http:// 协议地址。' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: '出于安全限制，服务端代理不允许请求本地或内网地址。' };
  }
  return { ok: true, url: parsed.toString().replace(/\/+$/, '') };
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

// 自定义 OpenAI 兼容地址：测试连通性并拉取可选模型清单
app.post('/api/custom-proxy/test', async (req, res) => {
  const body = (req.body ?? {}) as CustomProxyBody;
  const validated = normalizeAndValidateBaseUrl(body.baseUrl);
  if (!validated.ok) {
    res.status(400).json({ ok: false, error: validated.error });
    return;
  }

  const baseUrl = validated.url.replace(/\/chat\/completions$/i, '');
  const modelsUrl = baseUrl.endsWith('/models') ? baseUrl : `${baseUrl}/models`;
  const token = typeof body.authToken === 'string' ? body.authToken.trim() : '';

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const startedAt = Date.now();
  try {
    const upstream = await fetch(modelsUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(10000),
    });

    const latencyMs = Date.now() - startedAt;
    if (!upstream.ok) {
      res.status(upstream.status).json({
        ok: false,
        latencyMs,
        error: `连接返回状态码 ${upstream.status}，请检查接口地址或访问令牌。`,
      });
      return;
    }

    const data = (await upstream.json().catch(() => ({}))) as {
      data?: Array<{ id?: string }>;
    };
    const models = Array.isArray(data.data)
      ? data.data
          .map((m) => (typeof m?.id === 'string' ? m.id.trim() : ''))
          .filter(Boolean)
          .slice(0, 120)
      : [];

    res.json({
      ok: true,
      latencyMs,
      models,
      message: models.length > 0 ? `连接成功（${latencyMs}ms），获取到 ${models.length} 个模型。` : `连接成功（${latencyMs}ms）。`,
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: `无法连接该地址：${err instanceof Error ? err.message : '网络超时或被拒绝'}`,
    });
  }
});

// 自定义 OpenAI 兼容地址：安全代理聊天请求（支持思考链 reasoning_content 分离）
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

  const baseUrl = validated.url.replace(/\/models$/i, '');
  const endpointUrl = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const token = typeof body.authToken === 'string' ? body.authToken.trim() : '';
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
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const startedAt = Date.now();

  try {
    const upstream = await fetch(endpointUrl, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model: modelId,
        messages,
        stream: shouldStream,
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(upstream.status).json({
        error: `上游返回 ${upstream.status}：${errText.slice(0, 180) || '请检查地址、模型名或访问令牌'}`,
      });
      return;
    }

    if (!shouldStream) {
      const data = (await upstream.json()) as {
        choices?: Array<{
          message?: { content?: string; reasoning_content?: string };
        }>;
      };
      const msg = data.choices?.[0]?.message;
      res.json({
        text: msg?.content ?? '',
        thought: msg?.reasoning_content ?? '',
        durationMs: Date.now() - startedAt,
      });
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
              delta?: { content?: string; reasoning_content?: string; reasoning?: string };
            }>;
          };
          const d = parsed.choices?.[0]?.delta;
          const thoughtChunk = d?.reasoning_content || d?.reasoning;
          if (thoughtChunk) {
            res.write(`data: ${JSON.stringify({ type: 'thought', text: thoughtChunk })}\n\n`);
          }
          if (d?.content) {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: d.content })}\n\n`);
          }
        } catch {
          // 忽略非 JSON 心跳行
        }
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'done', durationMs: Date.now() - startedAt })}\n\n`);
    res.end();
  } catch (err) {
    const message = `代理请求失败：${err instanceof Error ? err.message : '网络中断'}`;
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
      res.end();
    }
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
  if (typeof body.authToken === 'string' && body.authToken.trim()) {
    headers.Authorization = `Bearer ${body.authToken.trim()}`;
  }

  try {
    const upstream = await fetch(endpointUrl, {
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
        error: `生图接口返回 ${upstream.status}：${errText.slice(0, 180) || '请检查地址或模型名'}`,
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
      error: `生图请求失败：${err instanceof Error ? err.message : '网络中断'}`,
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
  if (typeof body.authToken === 'string' && body.authToken.trim()) {
    headers.Authorization = `Bearer ${body.authToken.trim()}`;
  }

  try {
    const upstream = await fetch(endpointUrl, {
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
        error: `语音接口返回 ${upstream.status}：${errText.slice(0, 180) || '请检查地址或音色'}`,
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
      error: `语音请求失败：${err instanceof Error ? err.message : '网络中断'}`,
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
