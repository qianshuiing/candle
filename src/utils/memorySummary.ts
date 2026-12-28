import type { ApiEndpointProfile, ChatMessage, ModelConfig } from '../types/nocturne';
import {
  buildApiUrl,
  readApiErrorMessage,
  sanitizeAuthToken,
  sanitizeRelayBaseUrl,
} from './apiClient';
import { splitThinkTags } from './context';

export interface ResolvedApiBinding {
  endpoint: ApiEndpointProfile | undefined;
  modelId: string;
}

export function resolvePurposeBinding(
  modelConfig: ModelConfig,
  endpoints: ApiEndpointProfile[],
  purpose: 'chat' | 'image' | 'voice' | 'memory'
): ResolvedApiBinding {
  const binding = modelConfig.apiBindings?.[purpose];
  const fallbackEndpoint =
    endpoints.find((e) => e.id === modelConfig.activeEndpointId) ||
    endpoints.find((e) => e.providerType === 'builtin-gemini') ||
    endpoints[0];

  const endpoint =
    (binding?.endpointId ? endpoints.find((e) => e.id === binding.endpointId) : undefined) ||
    fallbackEndpoint;

  const modelId =
    binding?.modelId?.trim() ||
    (purpose === 'chat' || purpose === 'memory'
      ? modelConfig.activeModelId || endpoint?.favoriteModels[0] || endpoint?.models[0] || modelConfig.model
      : '');

  return { endpoint, modelId };
}

async function callSummaryApi(params: {
  endpoint: ApiEndpointProfile | undefined;
  modelId: string;
  systemInstruction: string;
  userContent: string;
}): Promise<string> {
  const { endpoint, modelId, systemInstruction, userContent } = params;
  const isCustom = endpoint?.providerType === 'openai-compatible';
  const url = isCustom ? '/api/custom-proxy/chat' : '/api/chat';

  const body = isCustom
    ? {
        baseUrl: sanitizeRelayBaseUrl(endpoint.baseUrl),
        authToken: sanitizeAuthToken(endpoint.authToken),
        apiFormat: endpoint.apiFormat || 'auto',
        antiBlankRetry: endpoint.antiBlankRetry !== false,
        enablePromptCache: endpoint.enablePromptCache !== false,
        modelId: modelId.trim() || endpoint.favoriteModels[0] || endpoint.models[0] || '',
        stream: false,
        systemInstruction,
        messages: [{ role: 'user' as const, content: userContent }],
      }
    : {
        model:
          modelId === 'gemini-3.5-flash-lite' || modelId === 'gemini-helium'
            ? modelId
            : 'gemini-3.5-flash-lite',
        thinkingLevel: 'minimal',
        stream: false,
        systemInstruction,
        messages: [{ role: 'user' as const, content: userContent }],
      };

  const res = await fetch(buildApiUrl(url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errMsg = await readApiErrorMessage(res, `记忆总结接口返回错误（${res.status}）`, url);
    throw new Error(errMsg);
  }
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (data.error) {
    throw new Error(data.error);
  }
  const { body: cleanBody } = splitThinkTags(data.text || '');
  const result = cleanBody.trim();
  if (!result) {
    throw new Error('记忆总结接口返回了空内容，请重试或检查模型配置。');
  }
  return result;
}

/**
 * 将现有多条长期记忆（可选合并短期记忆）继续压缩总结为一条紧凑存档
 */
export async function compressLongTermMemory(params: {
  longTermMemory: string;
  shortTermMemory?: string;
  charName: string;
  userName: string;
  modelConfig: ModelConfig;
  endpoints: ApiEndpointProfile[];
}): Promise<string> {
  const { endpoint, modelId } = resolvePurposeBinding(
    params.modelConfig,
    params.endpoints,
    'memory'
  );
  const sources: string[] = [];
  if (params.longTermMemory.trim()) {
    sources.push(`【现有长期记忆】\n${params.longTermMemory.trim()}`);
  }
  if (params.shortTermMemory?.trim()) {
    sources.push(`【待并入的短期记忆】\n${params.shortTermMemory.trim()}`);
  }
  if (sources.length === 0) {
    throw new Error('当前没有可供总结的记忆内容。');
  }

  return callSummaryApi({
    endpoint,
    modelId,
    systemInstruction:
      '你是一名严谨的剧情档案整理员。请将给定的角色扮演记忆压缩合并为「唯一一条」高信息密度、连贯自然的中文存档摘要。保留关键事实、关系进展、已确认设定、约定与重要道具/地点，剔除重复表述、寒暄与无意义修辞。直接输出最终那一条摘要正文，不要添加标题、序号或解释性客套话，长度控制在 120～260 字。',
    userContent: `角色：${params.charName}\n用户：${params.userName}\n\n${sources.join('\n\n')}`,
  });
}

/**
 * 提炼当前分支的近期对话与短期记忆为一条可追加到长期记忆的摘要
 */
export async function summarizeRecentDialogue(params: {
  messages: ChatMessage[];
  shortTermMemory?: string;
  charName: string;
  userName: string;
  modelConfig: ModelConfig;
  endpoints: ApiEndpointProfile[];
}): Promise<string> {
  const { endpoint, modelId } = resolvePurposeBinding(
    params.modelConfig,
    params.endpoints,
    'memory'
  );

  const lines = params.messages.slice(-24).map((m) => {
    const speaker = m.role === 'user' ? params.userName : params.charName;
    const text = m.content.replace(/```[\s\S]*?```/g, '').replace(/<[^>]+>/g, '').trim();
    return `${speaker}：${text.slice(0, 260)}`;
  });

  if (lines.length === 0 && !params.shortTermMemory?.trim()) {
    throw new Error('当前暂无足够的对话内容可供总结。');
  }

  const userContent = [
    `角色：${params.charName}；用户：${params.userName}`,
    params.shortTermMemory?.trim() ? `【当前短期记忆】\n${params.shortTermMemory.trim()}` : '',
    lines.length > 0 ? `【近期对话片段】\n${lines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return callSummaryApi({
    endpoint,
    modelId,
    systemInstruction:
      '你是剧情记忆提炼助手。请根据提供的近期对话与短期记忆，总结出 1 条简洁客观的中文剧情摘要（约 80～180 字），聚焦发生的关键事件、情绪转折、新约定与新事实。直接输出摘要正文，不要输出任何前言、标题或多余标签。',
    userContent,
  });
}
