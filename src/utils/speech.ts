/**
 * 从 AI 回复中提取用于语音朗读的文本：
 * - fullText === false（默认）：仅提取角色说出的话（<message> / 引号对白）与心理活动（括号内念头），跳过环境/动作描写与面板代码
 * - fullText === true（朗读全文开关开启）：朗读完整正文（仍剔除 HTML/SVG 代码块与状态标签，避免生硬念代码）
 */
export function extractSpeechText(raw: string, fullText: boolean): string {
  // 先剔除代码面板、状态栏与信笺短标签
  const stripped = raw
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<(div|section|article|table|aside)[^>]*data-panel=["']true["'][\s\S]*?<\/\1>/gi, '')
    .replace(/\[状态\|[^\]]*\]/g, '')
    .replace(/\[信笺\|([^|\]]+)\|([^\]]+)\]/g, fullText ? '$1。$2' : '')
    .replace(/<(think|thought)>[\s\S]*?<\/\1>/gi, '')
    .trim();

  if (fullText) {
    return stripped
      .replace(/<\/?(message|scenario|system)>/gi, '\n')
      .replace(/[*_`>#]+/g, '')
      .replace(/\s*\n+\s*/g, '。')
      .replace(/。{2,}/g, '。')
      .trim();
  }

  const collected: string[] = [];

  // 1. 提取 <message>...</message> 内的口头对话与心理活动
  const msgTagRegex = /<message>([\s\S]*?)<\/message>/gi;
  let match: RegExpExecArray | null;
  while ((match = msgTagRegex.exec(stripped)) !== null) {
    const inner = match[1].replace(/[*_`]+/g, '').trim();
    if (inner) collected.push(inner);
  }

  // 2. 移除 <scenario> 和 <system>（旁白、环境、动作描写），在其外继续扫描引号台词与括号内心活动
  const withoutNarration = stripped
    .replace(/<(scenario|system)>[\s\S]*?<\/\1>/gi, '')
    .replace(/<message>[\s\S]*?<\/message>/gi, '');

  const quoteRegex = /[“「『"]([^”」』"]{2,})[”」』"]/g;
  while ((match = quoteRegex.exec(withoutNarration)) !== null) {
    const text = match[1].trim();
    if (text) collected.push(text);
  }

  // 心理活动括号（排除纯动作词，保留较自然的内心独白）
  const thoughtParenRegex = /[（(]([^）)]{3,120})[）)]/g;
  while ((match = thoughtParenRegex.exec(withoutNarration)) !== null) {
    const text = match[1].trim();
    if (text && !/^状态|旁白|系统/.test(text)) collected.push(text);
  }

  const result = collected.join(' ').replace(/\s+/g, ' ').trim();
  return result;
}
