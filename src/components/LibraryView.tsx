import {
  ClipboardPaste,
  Download,
  Edit3,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { CharacterCard, ChatSession, PhoneDetectionReport } from '../types/nocturne';
import { downloadJsonFile, formatDateShort } from '../utils/storage';
import {
  importCharacterCardFile,
  importCharacterCardJsonText,
  type TavernImportResult,
} from '../utils/tavernImport';
import { PhoneDetectionBanner } from './PhoneExtraApps';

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
  const [draggingOver, setDraggingOver] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [lastImportedReport, setLastImportedReport] = useState<{
    cardId: string;
    cardName: string;
    report: PhoneDetectionReport;
  } | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const finalizeImportResult = (result: TavernImportResult) => {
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
    if (result.card.embeddedPhonePlugins && result.card.embeddedPhonePlugins.length > 0) {
      const names = result.card.embeddedPhonePlugins.map((p) => `「${p.title}」`).join('、');
      extras.push(`自带小手机 ${names}`);
    }
    const suffix = extras.length > 0 ? `（含${extras.join('、')}）` : '';
    setNotice(`已导入 ${result.formatLabel}「${result.card.name}」${suffix}。`);
    if (result.card.phoneDetection && result.card.phoneDetection.mode !== 'none') {
      setLastImportedReport({
        cardId: result.card.id,
        cardName: result.card.name,
        report: result.card.phoneDetection,
      });
    } else {
      setLastImportedReport(null);
    }
  };

  const processCardFile = async (file: File) => {
    setImporting(true);
    setNotice(`正在解析「${file.name}」…`);
    // 让出一帧确保加载状态及时显示在界面上
    await new Promise((r) => window.setTimeout(r, 0));
    try {
      const result = await importCharacterCardFile(file);
      finalizeImportResult(result);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : '请确认选择的是合法的酒馆 PNG/JSON 或夜游角色卡文件，也可改用「粘贴 JSON」导入。';
      setNotice(`导入失败：${message}`);
    } finally {
      setImporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processCardFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processCardFile(file);
  };

  const handlePasteImport = () => {
    setPasteError('');
    try {
      const result = importCharacterCardJsonText(pasteJsonText);
      finalizeImportResult(result);
      setPasteJsonText('');
      setPasteModalOpen(false);
    } catch (err) {
      setPasteError(
        err instanceof Error && err.message ? err.message : 'JSON 解析失败，请检查内容是否完整。'
      );
    }
  };

  return (
    <div
      className="relative w-full max-w-[1180px] mx-auto px-3 sm:px-6 py-5 sm:py-8 animate-fade-rise"
      onDragOver={(e) => {
        e.preventDefault();
        if (!draggingOver) setDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingOver(false);
      }}
      onDrop={(e) => void handleDrop(e)}
    >
      {draggingOver && (
        <div
          className="fixed inset-4 z-40 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 backdrop-blur-sm pointer-events-none"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'rgba(14, 8, 12, 0.72)',
            color: 'var(--brass)',
          }}
        >
          <Upload size={28} />
          <p className="text-sm font-semibold">松开即可导入酒馆 PNG / JSON 角色卡</p>
        </div>
      )}

      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
            资料库
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
            点击角色卡直接进入对话 · 支持选择、拖拽或粘贴导入酒馆角色卡并自动识别小手机 · 共 {characters.length} 张
          </p>
        </div>

        <div
          className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.json,image/png,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            title="支持酒馆 V1/V2/V3 的 PNG / JSON 角色卡与夜游原生卡（也可直接拖拽文件到页面）"
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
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
            disabled={importing}
            onClick={() => {
              setPasteError('');
              setPasteModalOpen(true);
            }}
            title="若浏览器选文件卡住，可直接粘贴 JSON 角色卡内容导入"
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            style={{
              borderColor: 'var(--border-brass)',
              color: 'var(--brass)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <ClipboardPaste size={14} />
            <span>粘贴 JSON</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={14} />
            <span>新建角色</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="mb-4 px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-3"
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

      {lastImportedReport && (
        <div className="mb-5 flex flex-col gap-2">
          <PhoneDetectionBanner report={lastImportedReport.report} />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setLastImportedReport(null)}
              className="text-xs underline cursor-pointer"
              style={{ color: 'var(--fg-muted)' }}
            >
              收起报告
            </button>
            <button
              type="button"
              onClick={() => onOpenChat(lastImportedReport.cardId)}
              className="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              进入「{lastImportedReport.cardName}」体验小手机
            </button>
          </div>
        </div>
      )}

      {/* 角色卡网格：手机端双列“田”字形，电脑端自适应多列紧凑排布 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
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
              onClick={() => onOpenChat(card.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenChat(card.id);
                }
              }}
              className="group nocturne-panel nocturne-card rounded-xl overflow-hidden flex flex-col text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2"
              style={{ outlineColor: 'var(--accent)' }}
            >
              {/* 紧凑肖像封面 */}
              <div className="relative aspect-[4/5] w-full overflow-hidden">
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
                    className="w-full h-full flex flex-col items-center justify-center p-3 text-center"
                    style={{
                      background:
                        'linear-gradient(160deg, rgba(123,36,50,0.42) 0%, rgba(20,10,14,0.96) 100%)',
                    }}
                  >
                    <span className="font-display text-2xl sm:text-3xl mb-1" style={{ color: 'var(--brass)' }}>
                      {card.name.slice(0, 1)}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
                      点击进入对话
                    </span>
                  </div>
                )}

                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 48%, rgba(18,8,12,0.9) 100%)',
                  }}
                />
                <div className="absolute bottom-2 left-2.5 right-2.5 text-[#f2e8dc]">
                  <h2 className="font-display text-sm sm:text-[15px] font-semibold leading-snug truncate">
                    {card.name}
                  </h2>
                  {card.subtitle && (
                    <p className="text-[10px] sm:text-[11px] opacity-80 mt-0.5 truncate">
                      {card.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {/* 卡片底部简介与操作 */}
              <div className="p-2.5 sm:p-3 flex flex-col gap-2 flex-1 justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--fg-secondary)' }}>
                    {card.description || '点击打开与该角色的专属夜聊剧场。'}
                  </p>
                  <p className="text-[10px] mt-1.5 font-mono-code truncate" style={{ color: 'var(--fg-muted)' }}>
                    {branchCount}分支 · {msgCount}条
                    {card.phoneDetection && card.phoneDetection.mode !== 'none' ? ' · 小手机' : ''}
                    <span className="hidden sm:inline"> · {formatDateShort(card.updatedAt)}</span>
                  </p>
                </div>

                <div
                  className="pt-2 border-t flex items-center justify-between gap-1"
                  style={{ borderColor: 'var(--border-brass)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onOpenChat(card.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:opacity-80 whitespace-nowrap shrink-0"
                    style={{ color: 'var(--brass)' }}
                  >
                    <MessageSquare size={12} />
                    <span>进入对话</span>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditCharacter(card)}
                      title="编辑角色卡"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJsonFile(`nocturne-card-${card.name}.json`, card)
                      }
                      title="导出角色卡 JSON"
                      className="p-1 rounded hover:opacity-80 cursor-pointer hidden sm:inline-flex"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Download size={13} />
                    </button>
                    {isConfirming ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCharacter(card.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-1.5 py-0.5 text-[10px] rounded cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                      >
                        删除
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(card.id)}
                        title="删除角色卡"
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--fg-muted)' }}
                      >
                        <Trash2 size={13} />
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
          className="rounded-xl border border-dashed min-h-[190px] sm:min-h-[220px] p-4 flex flex-col items-center justify-center text-center gap-2.5 transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'transparent',
            color: 'var(--fg-secondary)',
          }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: 'var(--brass-glow)',
              color: 'var(--brass)',
            }}
          >
            <Plus size={18} />
          </div>
          <div>
            <p className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
              创建新角色卡
            </p>
            <p className="text-[11px] mt-0.5 max-w-[160px] line-clamp-2" style={{ color: 'var(--fg-muted)' }}>
              编写人设、开场白与专属面板
            </p>
          </div>
        </button>
      </div>

      {/* 粘贴 JSON 导入弹窗 */}
      {pasteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(8, 3, 6, 0.72)' }}
          onClick={() => setPasteModalOpen(false)}
        >
          <div
            className="nocturne-panel w-full max-w-[540px] rounded-2xl border p-5 flex flex-col gap-3 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--fg-primary)' }}>
                粘贴 JSON 导入角色卡
              </h2>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--fg-muted)' }}
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
              若浏览器或内嵌窗口的文件选择框卡住，可直接用记事本/文本编辑器打开角色卡 JSON，全选复制后粘贴到下方导入，同样会自动解析世界书、正则和小手机结构。
            </p>
            <textarea
              rows={9}
              value={pasteJsonText}
              onChange={(e) => {
                setPasteJsonText(e.target.value);
                if (pasteError) setPasteError('');
              }}
              placeholder='粘贴酒馆 V1/V2/V3 或夜游原生角色卡 JSON（以 { 开头）…'
              className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            {pasteError && (
              <p className="text-xs" style={{ color: 'var(--danger)' }}>
                {pasteError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border text-xs cursor-pointer"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
              >
                取消
              </button>
              <button
                type="button"
                onClick={handlePasteImport}
                disabled={!pasteJsonText.trim()}
                className="px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                解析并导入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
