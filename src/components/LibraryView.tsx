import { Download, Edit3, MessageSquare, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { CharacterCard, ChatSession } from '../types/nocturne';
import { downloadJsonFile, formatDateShort } from '../utils/storage';
import { importCharacterCardFile, type TavernImportResult } from '../utils/tavernImport';

interface LibraryViewProps {
  characters: CharacterCard[];
  sessions: Record<string, ChatSession>;
  onOpenChat: (characterId: string) => void;
  onCreateNew: () => void;
  onEditCharacter: (character: CharacterCard) => void;
  onDeleteCharacter: (characterId: string) => void;
  onImportCharacter: (result: TavernImportResult) => void;
}

export function LibraryView({
  characters,
  sessions,
  onOpenChat,
  onCreateNew,
  onEditCharacter,
  onDeleteCharacter,
  onImportCharacter,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmPlayCard, setConfirmPlayCard] = useState<CharacterCard | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const result = await importCharacterCardFile(file);
      onImportCharacter(result);
      const extras: string[] = [];
      if (result.worldbookEntries.length > 0) {
        extras.push(`内嵌世界书 ${result.worldbookEntries.length} 条`);
      }
      if (result.alternateGreetings.length > 1) {
        extras.push(`开场白 ${result.alternateGreetings.length} 份`);
      }
      if (result.card.regexRules.length > 0) {
        extras.push(`正则 ${result.card.regexRules.length} 条`);
      }
      const suffix = extras.length > 0 ? `（含${extras.join('、')}）` : '';
      setNotice(`已导入 ${result.formatLabel}「${result.card.name}」${suffix}。`);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : '请确认选择的是合法的酒馆 PNG/JSON 或夜游角色卡文件。';
      setNotice(`导入失败：${message}`);
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="w-full max-w-[1060px] mx-auto px-4 sm:px-6 py-7 sm:py-10 animate-fade-rise">
      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
            资料库
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
            选中角色卡即可进入聊天 · 支持导入酒馆 PNG / JSON 角色卡 · 共 {characters.length} 张
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.json,image/png,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            title="支持酒馆 V1/V2/V3 的 PNG / JSON 角色卡与夜游原生卡"
            className="nocturne-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            style={{
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-secondary)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <Upload size={14} />
            <span>{importing ? '正在解析…' : '导入角色卡'}</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="nocturne-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={14} />
            <span>新建角色</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="mb-5 px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-3"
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
            className="text-xs underline shrink-0 cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            关闭
          </button>
        </div>
      )}

      {/* 角色卡网格 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {characters.map((card) => {
          const sess = sessions[card.id];
          const branchCount = sess?.branches?.length ?? 0;
          const activeBranch =
            sess?.branches?.find((b) => b.id === sess.activeBranchId) || sess?.branches?.[0];
          const msgCount = activeBranch?.messages.length ?? 0;
          const imgBroken = brokenImages[card.id];
          const isConfirming = confirmDeleteId === card.id;

          return (
            <div
              key={card.id}
              role="button"
              tabIndex={0}
              onClick={() => setConfirmPlayCard(card)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setConfirmPlayCard(card);
                }
              }}
              className="group nocturne-panel nocturne-card rounded-xl overflow-hidden flex flex-col text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2"
              style={{ outlineColor: 'var(--accent)' }}
            >
              {/* 竖向肖像封面 */}
              <div className="relative aspect-[4/3] sm:aspect-[3/4] w-full overflow-hidden">
                {card.avatarUrl && !imgBroken ? (
                  <img
                    src={card.avatarUrl}
                    alt={card.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [card.id]: true }))
                    }
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
                    style={{
                      background:
                        'linear-gradient(160deg, rgba(123,36,50,0.42) 0%, rgba(20,10,14,0.96) 100%)',
                    }}
                  >
                    <span className="font-display text-3xl mb-2" style={{ color: 'var(--brass)' }}>
                      {card.name.slice(0, 1)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      点击进入对话
                    </span>
                  </div>
                )}

                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 50%, rgba(18,8,12,0.88) 100%)',
                  }}
                />
                <div className="absolute bottom-3.5 left-4 right-4 text-[#f2e8dc]">
                  <h2 className="font-display text-lg font-semibold leading-snug">{card.name}</h2>
                  {card.subtitle && (
                    <p className="text-xs opacity-80 mt-0.5 truncate">{card.subtitle}</p>
                  )}
                </div>
              </div>

              {/* 卡片底部简介与操作 */}
              <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                <div>
                  <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--fg-secondary)' }}>
                    {card.description || '点击打开与该角色的专属夜聊剧场。'}
                  </p>
                  <p className="text-[11px] mt-2 font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                    {branchCount} 分支 · {msgCount} 条记录 · {formatDateShort(card.updatedAt)}
                    {card.tags.length > 0 ? ` · ${card.tags.slice(0, 2).join(' / ')}` : ''}
                  </p>
                </div>

                <div
                  className="pt-3 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-brass)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setConfirmPlayCard(card)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--brass)' }}
                  >
                    <MessageSquare size={13} />
                    <span>进入对话</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditCharacter(card)}
                      title="编辑角色卡"
                      className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJsonFile(`nocturne-card-${card.name}.json`, card)
                      }
                      title="导出角色卡 JSON"
                      className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Download size={14} />
                    </button>
                    {isConfirming ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCharacter(card.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-[11px] rounded cursor-pointer"
                        style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                      >
                        确认删除
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(card.id)}
                        title="删除角色卡"
                        className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--fg-muted)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* 空白创建占位卡片 */}
        <button
          type="button"
          onClick={onCreateNew}
          className="rounded-xl border border-dashed min-h-[260px] p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'transparent',
            color: 'var(--fg-secondary)',
          }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: 'var(--brass-glow)',
              color: 'var(--brass)',
            }}
          >
            <Plus size={22} />
          </div>
          <div>
            <p className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
              创建新角色卡
            </p>
            <p className="text-xs mt-1 max-w-[200px]" style={{ color: 'var(--fg-muted)' }}>
              编写人设、开场白与专属 HTML/SVG 面板，打造独一无二的陪伴对象
            </p>
          </div>
        </button>
      </div>
      {/* 确认游玩弹窗 */}
      {confirmPlayCard && (() => {
        const sess = sessions[confirmPlayCard.id];
        const branchCount = sess?.branches?.length ?? 0;
        const activeBranch =
          sess?.branches?.find((b) => b.id === sess.activeBranchId) || sess?.branches?.[0];
        const msgCount = activeBranch?.messages.length ?? 0;
        const lastMsg = activeBranch?.messages?.[activeBranch.messages.length - 1];
        const rawPreview = (lastMsg?.content || confirmPlayCard.openingMessage || confirmPlayCard.description || '')
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 120);
        const cardImgBroken = brokenImages[confirmPlayCard.id];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
            style={{ backgroundColor: 'rgba(8, 3, 6, 0.72)' }}
            onClick={() => setConfirmPlayCard(null)}
          >
            <div
              className="nocturne-panel w-full max-w-[440px] rounded-2xl overflow-hidden border shadow-2xl animate-fade-rise"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 顶部角色封面 */}
              <div className="relative h-44 w-full overflow-hidden">
                {confirmPlayCard.avatarUrl && !cardImgBroken ? (
                  <img
                    src={confirmPlayCard.avatarUrl}
                    alt={confirmPlayCard.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [confirmPlayCard.id]: true }))
                    }
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      background:
                        'linear-gradient(155deg, rgba(123,36,50,0.45) 0%, rgba(20,10,14,0.96) 100%)',
                    }}
                  >
                    <span className="font-display text-5xl" style={{ color: 'var(--brass)' }}>
                      {confirmPlayCard.name.slice(0, 1)}
                    </span>
                  </div>
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(12,6,10,0.2) 0%, rgba(16,8,12,0.92) 100%)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setConfirmPlayCard(null)}
                  aria-label="关闭弹窗"
                  className="absolute top-3 right-3 p-1.5 rounded-full border cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'rgba(14, 8, 12, 0.65)',
                    borderColor: 'rgba(255,255,255,0.22)',
                    color: '#f2e8dc',
                  }}
                >
                  <X size={15} />
                </button>
                <div className="absolute bottom-3 left-5 right-5 text-[#f2e8dc]">
                  <h2 className="font-display text-xl font-semibold leading-snug">
                    {confirmPlayCard.name}
                  </h2>
                  {confirmPlayCard.subtitle && (
                    <p className="text-xs opacity-85 mt-0.5 truncate">{confirmPlayCard.subtitle}</p>
                  )}
                </div>
              </div>

              <div className="p-5 flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-code" style={{ color: 'var(--brass)' }}>
                  <span
                    className="px-2 py-0.5 rounded border"
                    style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {branchCount > 0 ? `${branchCount} 个分支` : '新存档'}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded border"
                    style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {msgCount > 0 ? `当前 ${msgCount} 条记录` : '即将开启首段剧情'}
                  </span>
                  {activeBranch && (
                    <span className="truncate" style={{ color: 'var(--fg-muted)' }}>
                      · {activeBranch.name}
                    </span>
                  )}
                </div>

                {confirmPlayCard.description && (
                  <p className="text-xs leading-relaxed line-clamp-3" style={{ color: 'var(--fg-secondary)' }}>
                    {confirmPlayCard.description}
                  </p>
                )}

                {rawPreview && (
                  <div
                    className="rounded-xl p-3 border text-[11px] leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-muted)',
                    }}
                  >
                    <p className="text-[10px] mb-1 font-medium" style={{ color: 'var(--brass)' }}>
                      {lastMsg ? '当前存档预览' : '开场白预览'}
                    </p>
                    <p className="line-clamp-3">{rawPreview}{rawPreview.length >= 120 ? '…' : ''}</p>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = confirmPlayCard;
                      setConfirmPlayCard(null);
                      onEditCharacter(target);
                    }}
                    className="nocturne-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border cursor-pointer"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Edit3 size={13} />
                    <span>编辑</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmPlayCard(null)}
                      className="nocturne-btn px-3.5 py-2 text-xs rounded-lg border cursor-pointer"
                      style={{
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-secondary)',
                      }}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = confirmPlayCard.id;
                        setConfirmPlayCard(null);
                        onOpenChat(id);
                      }}
                      className="nocturne-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium rounded-lg cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                    >
                      <Play size={13} />
                      <span>确认游玩</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
