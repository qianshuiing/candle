/**
 * 统一的客户端 API 地址解析、移动端粘贴清理与错误提示工具
 */

/**
 * 将站内 /api/... 路径解析为基于当前页面 origin 的完整绝对 URL，
 * 避免部分手机浏览器/内嵌 WebView 因路径上下文或 base 标签出现相对路径 404。
 */
export function buildApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    try {
      return new URL(normalizedPath, window.location.origin).toString();
    } catch {
      return normalizedPath;
    }
  }
  return normalizedPath;
}

/**
 * 清理手机输入法/剪贴板粘贴自定义中转站地址时常见的问题：
 * - 零宽字符、首尾引号
 * - 全角冒号/斜杠/点号（：／．）
 * - URL 内部夹杂的空格或换行
 * - 忘记输入 https:// 协议头
 * - 末尾多余的 /chat/completions、/models 等接口后缀
 */
export function sanitizeRelayBaseUrl(raw: string): string {
  if (!raw) return '';
  let cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/：/g, ':')
    .replace(/／/g, '/')
    .replace(/．/g, '.')
    .replace(/^[‘’“”'"]+|[‘’“”'"]+$/g, '')
    .replace(/[，。；、]+$/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned) return '';

  if (!/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  try {
    const parsed = new URL(cleaned);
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
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return cleaned.replace(/\/+$/, '');
  }
}

/**
 * 清理手机端粘贴的单条或多条 API Key（支持换行/逗号分隔多 Key 轮询，
 * 自动去除零宽字符、引号、重复 Bearer 前缀与空项）
 */
export function sanitizeAuthToken(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF\0]/g, '').replace(/\r\n?/g, '\n');
  const parts = cleaned
    .split(/[\n,;]+/)
    .map((part) =>
      part
        .trim()
        .replace(/^[‘’“”'"]+|[‘’“”'"]+$/g, '')
        .replace(/^Bearer\s+/i, '')
        .trim()
    )
    .filter(Boolean);
  return Array.from(new Set(parts)).join('\n');
}

export function countAuthTokens(raw: string): number {
  const normalized = sanitizeAuthToken(raw);
  if (!normalized) return 0;
  return normalized.split('\n').filter(Boolean).length;
}

/**
 * 读取 API 错误响应，明确区分「应用自身路由 404」与「上游中转站 404」，
 * 防止非 JSON 的 HTML 404 被吞成模糊的「请求失败（404）」。
 */
export async function readApiErrorMessage(
  res: Response,
  fallback: string,
  requestPath?: string
): Promise<string> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();

  if (trimmed.startsWith('{') || contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: string; message?: string; code?: string };
      if (parsed.code === 'APP_ROUTE_NOT_FOUND') {
        return `当前应用服务端未找到接口 ${requestPath || ''}（404），请刷新页面或重新打开应用后重试。`;
      }
      if (parsed.error && typeof parsed.error === 'string') {
        return parsed.error;
      }
      if (parsed.message && typeof parsed.message === 'string') {
        return parsed.message;
      }
    } catch {
      // fall through
    }
  }

  if (res.status === 404) {
    const looksLikeHtml =
      contentType.includes('text/html') || /^<!doctype html|^<html[\s>]/i.test(trimmed);
    if (looksLikeHtml) {
      return `手机端访问接口 ${requestPath || ''} 时返回了网页 404（服务端代理未就绪或链接不是最新预览地址）。请确认从完整应用链接打开并刷新重试。`;
    }
    return `接口返回 404（${requestPath || '请求地址'}），请检查接口地址是否完整或重新刷新页面。`;
  }

  return trimmed ? `${fallback}：${trimmed.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120)}` : fallback;
}
