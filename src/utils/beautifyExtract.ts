export interface ExtractedThemeScheme {
  id: string;
  name: string;
  css: string;
}

/**
 * 从 AI 回复文本中提取可直接实时预览与保存至主题的 NOCTURNE 全局美化 CSS 方案。
 * 仅提取已闭合的 Markdown 代码块，避免流式输出中途出现半截 CSS 闪烁。
 */
export function extractThemeCssBlocks(
  content: string,
  allowGenericCssFallback: boolean
): ExtractedThemeScheme[] {
  if (!content || !content.includes('```')) return [];

  const results: ExtractedThemeScheme[] = [];
  const seenCss = new Set<string>();

  const pushIfValid = (rawName: string, rawCss: string) => {
    const css = rawCss.trim();
    if (!css || !css.includes('{') || !css.includes('}')) return;
    if (seenCss.has(css)) return;
    seenCss.add(css);

    const inferredName = inferSchemeName(rawName, css, results.length + 1);
    results.push({
      id: `lei-scheme-${results.length}`,
      name: inferredName,
      css,
    });
  };

  // 1. 优先识别显式标记的方案代码块：```css:nocturne-theme:方案名 或 ```nocturne-theme:方案名
  const taggedRe = /```(?:css:)?nocturne-theme(?::([^\n`]*))?\r?\n([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = taggedRe.exec(content)) !== null) {
    pushIfValid(match[1] || '', match[2] || '');
  }

  // 2. 若在「泪」的对话中未带显式标记，也兼容识别普通 ```css ... ``` 完整规则块
  if (results.length === 0 && allowGenericCssFallback) {
    const genericCssRe = /```css[ \t]*(?:([^\n`]*))?\r?\n([\s\S]*?)```/gi;
    while ((match = genericCssRe.exec(content)) !== null) {
      const hint = (match[1] || '').trim();
      const css = (match[2] || '').trim();
      // 跳过明显只是单行演示变量且不含选择器的短片段
      if (!css.includes('{') || !css.includes('}')) continue;
      pushIfValid(hint, css);
    }
  }

  return results;
}

function inferSchemeName(rawName: string, css: string, index: number): string {
  const cleanedTag = rawName
    .replace(/^[:\s·\-—]+/, '')
    .replace(/[\s·\-—]+$/, '')
    .trim();
  if (cleanedTag) return cleanedTag.slice(0, 32);

  // 尝试从首条 CSS 注释提取方案名
  const commentMatch = css.match(/\/\*\s*([^*]+?)\s*\*\//);
  if (commentMatch && commentMatch[1]) {
    const c = commentMatch[1]
      .replace(/^(?:泪的占卜美化方案|泪的美化方案|美化方案|主题方案|方案名?|theme)\s*[:：\-—·]?\s*/i, '')
      .trim();
    if (c && c.length <= 28 && !c.includes('\n')) {
      return c;
    }
  }

  return index === 1 ? '泪的星冕美化方案' : `泪的星冕美化方案 ${index}`;
}
