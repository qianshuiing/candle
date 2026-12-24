import { ChevronDown, ChevronRight, Sliders, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ContextLabConfig, NocturneDatabase } from '../types/nocturne';
import { assembleContextPreview } from '../utils/context';

interface ContextLabPanelProps {
  db: NocturneDatabase;
  onChangeContextConfig: (patch: Partial<ContextLabConfig>) => void;
  onArchiveOlderMessages: (characterId: string, branchId: string, summaryLine: string) => void;
}

export function ContextLabPanel({
  db,
  onChangeContextConfig,
  onArchiveOlderMessages,
}: ContextLabPanelProps) {
  const [charId, setCharId] = useState<string>(db.characters[0]?.id || '');
  const selectedChar = db.characters.find((c) => c.id === charId) || db.characters[0] || null;
  const session = selectedChar ? db.sessions[selectedChar.id] : undefined;
  const branches = session?.branches || [];
  const [branchId, setBranchId] = useState<string>(session?.activeBranchId || branches[0]?.id || '');
  const selectedBranch =
    branches.find((b) => b.id === branchId) ||
    branches.find((b) => b.id === session?.activeBranchId) ||
    branches[0] ||
    null;

  const [expandedKey, setExpandedKey] = useState<string | null>('preset');
  const [notice, setNotice] = useState('');

  const analysis = useMemo(() => {
    if (!selectedChar || !selectedBranch) return null;
    const preset =
      db.presets.find((p) => p.id === selectedBranch.presetId) ||
      db.presets.find((p) => p.id === db.profile.activePresetId) ||
      db.presets[0];
    const mask =
      db.masks.find((m) => m.id === selectedBranch.maskId) ||
      db.masks.find((m) => m.id === db.profile.activeMaskId) ||
      db.masks[0];

    return assembleContextPreview({
      character: selectedChar,
      branch: selectedBranch,
      preset,
      mask,
      worldbook: db.worldbook,
      worldbookBooks: db.worldbookBooks,
      mood: '治愈',
      responseLengthHint: db.modelConfig.responseLengthHint,
      contextConfig: db.contextConfig,
    });
  }, [selectedChar, selectedBranch, db]);

  const budgetRatio = analysis
    ? Math.min(100, Math.round((analysis.totalTokens / Math.max(500, db.contextConfig.tokenBudget)) * 100))
    : 0;

  const handleCompressHint = () => {
    if (!selectedChar || !selectedBranch || !analysis) return;
    if (analysis.droppedMessagesCount <= 0 && selectedBranch.messages.length <= 4) {
      setNotice('当前历史消息还很精简，暂无需压缩归档。');
      return;
    }
    const earliest = selectedBranch.messages.slice(0, Math.max(2, selectedBranch.messages.length - 4));
    const snippet = earliest
      .map((m) => `${m.role === 'user' ? '用户' : selectedChar.name}：${m.content.replace(/<[^>]+>/g, '').slice(0, 36)}`)
      .join('；');
    onArchiveOlderMessages(
      selectedChar.id,
      selectedBranch.id,
      `【早期摘要】${snippet}`
    );
    setNotice('已将较早对话提炼追加至该分支的独立记忆笔记中。');
  };

  return (
    <div className="flex flex-col gap-5">
      {notice && (
        <div
          className="px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
            color: 'var(--fg-secondary)',
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="underline cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            关闭
          </button>
        </div>
      )}

      {/* 选择要透视的角色与分支 */}
      <div className="nocturne-panel rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
            透视角色档案
          </label>
          <select
            value={selectedChar?.id || ''}
            onChange={(e) => {
              const nextCharId = e.target.value;
              setCharId(nextCharId);
              const nextSess = db.sessions[nextCharId];
              setBranchId(nextSess?.activeBranchId || nextSess?.branches[0]?.id || '');
            }}
            className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          >
            {db.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
            分支存档
          </label>
          <select
            value={selectedBranch?.id || ''}
            onChange={(e) => setBranchId(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}（{b.messages.length} 条）
              </option>
            ))}
          </select>
        </div>
      </div>

      {analysis && (
        <>
          {/* Token 统计与分段占比条 */}
          <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  上下文 Token 构成统计
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  保留最近 {analysis.keptMessagesCount} 条消息
                  {analysis.droppedMessagesCount > 0
                    ? ` · 已自动裁剪更早 ${analysis.droppedMessagesCount} 条`
                    : ' · 尚未触发裁剪'}
                </p>
              </div>
              <div className="text-right font-mono-code">
                <span className="text-xl font-semibold" style={{ color: budgetRatio >= 90 ? 'var(--danger)' : 'var(--brass)' }}>
                  {analysis.totalTokens}
                </span>
                <span className="text-xs ml-1" style={{ color: 'var(--fg-muted)' }}>
                  / {db.contextConfig.tokenBudget} tokens ({budgetRatio}%)
                </span>
              </div>
            </div>

            {/* 占比条 */}
            <div className="h-3 w-full rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg-input)' }}>
              {analysis.segments.map((seg) => {
                if (seg.tokens <= 0 || analysis.totalTokens <= 0) return null;
                const widthPct = Math.max(2, (seg.tokens / analysis.totalTokens) * 100);
                return (
                  <div
                    key={seg.key}
                    title={`${seg.label}: ${seg.tokens} tokens`}
                    style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                  />
                );
              })}
            </div>

            {/* 图例 */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {analysis.segments.map((seg) => (
                <div
                  key={seg.key}
                  className="p-2.5 rounded-lg border"
                  style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    <span className="truncate">{seg.label}</span>
                  </div>
                  <p className="font-mono-code text-sm font-semibold mt-1" style={{ color: 'var(--fg-primary)' }}>
                    {seg.tokens}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* 优化调优参数 */}
            <div className="lg:col-span-5 nocturne-panel rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
                <Sliders size={15} style={{ color: 'var(--brass)' }} />
                <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  优化调优
                </h3>
              </div>

              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>历史消息保留上限：{db.contextConfig.maxHistoryTurns} 轮（{db.contextConfig.maxHistoryTurns * 2} 条）</span>
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={db.contextConfig.maxHistoryTurns}
                  onChange={(e) => onChangeContextConfig({ maxHistoryTurns: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>

              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>上下文预算水位：{db.contextConfig.tokenBudget} tokens</span>
                <input
                  type="range"
                  min={2000}
                  max={32000}
                  step={1000}
                  value={db.contextConfig.tokenBudget}
                  onChange={(e) => onChangeContextConfig({ tokenBudget: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>

              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>世界书最大注入条数：{db.contextConfig.maxWorldbookEntries} 条</span>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={db.contextConfig.maxWorldbookEntries}
                  onChange={(e) =>
                    onChangeContextConfig({ maxWorldbookEntries: Number(e.target.value) })
                  }
                  className="accent-[#c9a26b]"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--fg-primary)' }}>
                <input
                  type="checkbox"
                  checked={db.contextConfig.dedupeWhitespace}
                  onChange={(e) => onChangeContextConfig({ dedupeWhitespace: e.target.checked })}
                  className="accent-[#c9a26b] w-4 h-4"
                />
                <span>自动压缩多余空行与行尾空白</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--fg-primary)' }}>
                <input
                  type="checkbox"
                  checked={db.contextConfig.includeGlobalMemory}
                  onChange={(e) => onChangeContextConfig({ includeGlobalMemory: e.target.checked })}
                  className="accent-[#c9a26b] w-4 h-4"
                />
                <span>在分支记忆外叠加角色全局长期记忆</span>
              </label>

              <button
                type="button"
                onClick={handleCompressHint}
                className="w-full py-2 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <Sparkles size={13} />
                <span>一键提炼早期对话至分支记忆</span>
              </button>
            </div>

            {/* 逐段上下文透视 */}
            <div className="lg:col-span-7 nocturne-panel rounded-xl p-5 flex flex-col gap-2.5">
              <h3 className="font-display text-sm font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}>
                实际发送上下文透视
              </h3>

              {analysis.segments.map((seg) => {
                const isOpen = expandedKey === seg.key;
                return (
                  <div
                    key={seg.key}
                    className="rounded-lg border overflow-hidden"
                    style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isOpen ? null : seg.key)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                        <span>{seg.label}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                        <span>{seg.tokens} tok</span>
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </div>
                    </button>
                    {isOpen && (
                      <pre
                        className="px-3.5 py-3 text-[11px] font-mono-code whitespace-pre-wrap break-words border-t max-h-60 overflow-y-auto leading-relaxed"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-input)',
                          color: 'var(--fg-secondary)',
                        }}
                      >
                        {seg.content || '（当前此模块为空）'}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
