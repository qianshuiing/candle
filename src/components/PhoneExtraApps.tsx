import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BookText,
  CalendarDays,
  Check,
  CheckCircle2,
  Coffee,
  Globe,
  Heart,
  Images,
  MessageCircle,
  Pin,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ApiEndpointProfile,
  CharacterCard,
  ChatBranch,
  ModelConfig,
  PhoneDetectionReport,
  PhoneForumPost,
  PhoneMemoItem,
  PhoneScheduleItem,
  PhoneTransaction,
  WorldbookEntry,
} from '../types/nocturne';
import { generateForumPost, generateForumReplies } from '../utils/phoneAi';
import { formatTimeShort, generateId } from '../utils/storage';

export type PhoneSubAppTarget = 'companion' | 'wallet' | 'forum' | 'schedule' | 'memo' | 'gallery';

const FORUM_BOARDS = ['全部', '日常热议', '八卦吃瓜', '匿名树洞', '剧情线索'];

export function PhoneDetectionBanner({
  report,
  onRescan,
  compact = false,
}: {
  report: PhoneDetectionReport;
  onRescan?: () => void;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(!compact);

  if (report.mode === 'none' && !onRescan) return null;

  const modeLabel =
    report.mode === 'hybrid'
      ? '混合型小手机'
      : report.mode === 'interactive'
      ? '交互型小手机'
      : report.mode === 'display'
      ? '展示型小手机'
      : '未检测到小手机';

  return (
    <div
      className="rounded-2xl border p-3 flex flex-col gap-2 text-[11px]"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: report.mode === 'none' ? 'var(--border-brass)' : 'var(--accent)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Smartphone size={13} style={{ color: 'var(--brass)' }} />
            <span className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
              {modeLabel}识别报告
            </span>
            {report.hasDisplayPhone && (
              <span
                className="px-1.5 py-0.5 rounded border text-[9px]"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
              >
                展示正则 {report.displayTriggers.length}
              </span>
            )}
            {report.mappedApps.length > 0 && (
              <span
                className="px-1.5 py-0.5 rounded border text-[9px]"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--success)' }}
              >
                已映射 {report.mappedApps.length}
              </span>
            )}
            {report.extraUnrecognizedApps.length > 0 && (
              <span
                className="px-1.5 py-0.5 rounded border text-[9px]"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--accent)' }}
              >
                待补做 {report.extraUnrecognizedApps.length}
              </span>
            )}
          </div>
          <p className="mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
            {report.summary}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onRescan && (
            <button
              type="button"
              onClick={onRescan}
              className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
            >
              重新扫描
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[10px] underline cursor-pointer"
            style={{ color: 'var(--fg-muted)' }}
          >
            {expanded ? '收起' : '详情'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="pt-2 border-t flex flex-col gap-2.5" style={{ borderColor: 'var(--border-brass)' }}>
          {report.detectedTagFormats.length > 0 && (
            <div>
              <p className="text-[10px] font-medium mb-1" style={{ color: 'var(--brass)' }}>
                识别到的展示触发格式（可直接安全渲染）
              </p>
              <div className="flex flex-wrap gap-1">
                {report.detectedTagFormats.map((fmt) => (
                  <span
                    key={fmt}
                    className="px-2 py-0.5 rounded border text-[10px] font-mono-code"
                    style={{
                      borderColor: 'var(--border-brass)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--fg-secondary)',
                    }}
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>
          )}

          {report.displayTriggers.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-[10px] font-medium" style={{ color: 'var(--brass)' }}>
                内嵌小手机正则规则（{report.displayTriggers.length}）
              </p>
              <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
                {report.displayTriggers.map((t, i) => (
                  <div
                    key={`${t.ruleName}-${i}`}
                    className="rounded-lg border px-2 py-1.5 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-brass)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                        {t.ruleName}
                      </p>
                      <p className="text-[9px] font-mono-code truncate opacity-80" style={{ color: 'var(--fg-muted)' }}>
                        /{t.pattern}/
                      </p>
                    </div>
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded shrink-0"
                      style={{
                        backgroundColor: 'var(--brass-glow)',
                        color: 'var(--brass)',
                      }}
                    >
                      {t.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.mappedApps.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-[10px] font-medium flex items-center gap-1" style={{ color: 'var(--success)' }}>
                <CheckCircle2 size={11} />
                <span>已自动映射至夜游内置「小手机」</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {report.mappedApps.map((app) => (
                  <span
                    key={app.id}
                    title={`命中关键词：${app.matchedKeywords.join('、')}`}
                    className="px-2 py-0.5 rounded-lg border text-[10px]"
                    style={{
                      borderColor: 'var(--border-brass)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--fg-primary)',
                    }}
                  >
                    {app.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {report.extraUnrecognizedApps.length > 0 && (
            <div
              className="rounded-xl border p-2 flex flex-col gap-1"
              style={{
                backgroundColor: 'rgba(196, 128, 72, 0.08)',
                borderColor: 'var(--border-brass)',
              }}
            >
              <p className="text-[10px] font-medium flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                <AlertCircle size={11} />
                <span>卡内额外的扩展子应用（尚未内置，可按需补做）</span>
              </p>
              <div className="flex flex-wrap gap-1">
                {report.extraUnrecognizedApps.map((name) => (
                  <span
                    key={name}
                    className="px-2 py-0.5 rounded border text-[10px]"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                    }}
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PhoneAppsHub({
  phoneAccent,
  balance,
  forumCount,
  schedulePendingCount,
  memoCount,
  photoCount,
  theaterCount,
  report,
  onOpenApp,
}: {
  phoneAccent: string;
  balance: number;
  forumCount: number;
  schedulePendingCount: number;
  memoCount: number;
  photoCount: number;
  theaterCount: number;
  report?: PhoneDetectionReport;
  onOpenApp: (target: PhoneSubAppTarget) => void;
}) {
  const tiles: Array<{
    id: PhoneSubAppTarget;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    accent?: boolean;
  }> = [
    {
      id: 'companion',
      label: '陪伴小剧场',
      subtitle: `${theaterCount} 个场景`,
      icon: <Coffee size={20} />,
      accent: true,
    },
    {
      id: 'wallet',
      label: '钱包账单',
      subtitle: `余额 ¥${balance}`,
      icon: <Wallet size={20} />,
    },
    {
      id: 'forum',
      label: '论坛 / 微博',
      subtitle: `${forumCount} 条帖子`,
      icon: <Globe size={20} />,
    },
    {
      id: 'schedule',
      label: '日程提醒',
      subtitle: schedulePendingCount > 0 ? `${schedulePendingCount} 项待办` : '安排约定',
      icon: <CalendarDays size={20} />,
    },
    {
      id: 'memo',
      label: '备忘录',
      subtitle: `${memoCount} 条记录`,
      icon: <BookText size={20} />,
    },
    {
      id: 'gallery',
      label: '相册',
      subtitle: `${photoCount} 张照片`,
      icon: <Images size={20} />,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => onOpenApp(tile.id)}
            className="nocturne-phone-app-tile rounded-2xl border p-3 text-left flex flex-col gap-2 cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.98] touch-manipulation"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: tile.accent ? phoneAccent : 'var(--border-brass)',
            }}
          >
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: tile.accent ? phoneAccent : 'var(--brass-glow)',
                color: tile.accent ? 'var(--accent-fg)' : 'var(--brass)',
              }}
            >
              {tile.icon}
            </span>
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--fg-primary)' }}>
                {tile.label}
              </p>
              <p className="text-[10px] mt-0.5 font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                {tile.subtitle}
              </p>
            </div>
          </button>
        ))}
      </div>

      {report && report.mode !== 'none' && (
        <PhoneDetectionBanner report={report} compact />
      )}
    </div>
  );
}

export function PhoneWalletApp({
  balance,
  transactions,
  phoneAccent,
  onPatchBranch,
  onNotice,
}: {
  balance: number;
  transactions: PhoneTransaction[];
  phoneAccent: string;
  onPatchBranch: (patch: Partial<ChatBranch>) => void;
  onNotice: (msg: string) => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [txType, setTxType] = useState<'income' | 'expense'>('income');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('100');
  const [txNote, setTxNote] = useState('');

  const addTx = (
    type: PhoneTransaction['type'],
    title: string,
    amount: number,
    note?: string
  ) => {
    const cleanAmt = Math.max(0, Math.round(amount));
    if (cleanAmt <= 0) return;
    const isMinus = type === 'expense' || type === 'purchase' || type === 'transfer';
    const nextBalance = isMinus ? Math.max(0, balance - cleanAmt) : balance + cleanAmt;
    const tx: PhoneTransaction = {
      id: generateId('tx'),
      type,
      title,
      amount: cleanAmt,
      note: note?.trim() || undefined,
      timestamp: new Date().toISOString(),
    };
    onPatchBranch({
      phoneBalance: nextBalance,
      phoneTransactions: [tx, ...transactions].slice(0, 80),
    });
    onNotice(`${isMinus ? '已记支出' : '已入账'} ¥${cleanAmt}（${title}）`);
  };

  const handleCustomSubmit = () => {
    const amt = Math.round(Number(txAmount) || 0);
    if (amt <= 0) return;
    addTx(
      txType,
      txTitle.trim() || (txType === 'income' ? '零花钱 / 收入' : '日常开销'),
      amt,
      txNote
    );
    setTxTitle('');
    setTxNote('');
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className="rounded-2xl border p-4 flex flex-col gap-3"
        style={{
          background:
            'linear-gradient(145deg, rgba(168,118,62,0.28) 0%, rgba(28,18,22,0.72) 100%)',
          borderColor: phoneAccent,
        }}
      >
        <div>
          <p className="text-[10px]" style={{ color: 'var(--fg-secondary)' }}>
            小手机钱包可用余额
          </p>
          <p className="text-2xl font-semibold font-mono-code mt-0.5" style={{ color: 'var(--brass)' }}>
            ¥ {balance}
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[100, 500, 1000].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => addTx('topup', `快速充值 ¥${val}`, val)}
              className="px-2.5 py-1 rounded-full border text-[10px] font-mono-code cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--brass)',
              }}
            >
              +¥{val}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="ml-auto px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer"
            style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
          >
            记一笔
          </button>
        </div>
      </div>

      {showAdd && (
        <div
          className="rounded-xl border p-2.5 flex flex-col gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: phoneAccent }}
        >
          <div className="flex items-center gap-1.5">
            {(['income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTxType(t)}
                className="flex-1 py-1 rounded-lg border text-[10px] cursor-pointer"
                style={{
                  borderColor: txType === t ? phoneAccent : 'var(--border-brass)',
                  backgroundColor: txType === t ? 'var(--brass-glow)' : 'transparent',
                  color: txType === t ? phoneAccent : 'var(--fg-muted)',
                }}
              >
                {t === 'income' ? '入账 / 收入' : '记账 / 支出'}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="项目说明"
              className="col-span-2 px-2 py-1 rounded border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <input
              type="number"
              min={1}
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="金额"
              className="px-2 py-1 rounded border font-mono-code outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>
          <input
            type="text"
            value={txNote}
            onChange={(e) => setTxNote(e.target.value)}
            placeholder="备注（可选）"
            className="px-2 py-1 rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-2 py-1 rounded border text-[10px] cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleCustomSubmit}
              className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer"
              style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
            >
              保存
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <p className="text-[10px] px-0.5" style={{ color: 'var(--fg-muted)' }}>
          近期账单流水（自动记录转账与商城消费）
        </p>
        {transactions.length === 0 ? (
          <p className="text-center text-xs py-6" style={{ color: 'var(--fg-muted)' }}>
            暂无账单记录，充值、购物或转账后会自动显示在这里。
          </p>
        ) : (
          transactions.map((tx) => {
            const isOut = tx.type === 'expense' || tx.type === 'purchase' || tx.type === 'transfer';
            return (
              <div
                key={tx.id}
                className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: isOut ? 'var(--accent)' : 'var(--success)',
                    }}
                  >
                    {isOut ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                      {tx.title}
                    </p>
                    <p className="text-[9px] truncate font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                      {formatTimeShort(tx.timestamp)}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className="text-xs font-semibold font-mono-code shrink-0"
                  style={{ color: isOut ? 'var(--accent)' : 'var(--success)' }}
                >
                  {isOut ? '-' : '+'}¥{tx.amount}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function PhoneForumApp({
  character,
  activeBranch,
  userName,
  worldbook,
  apiEndpoints,
  modelConfig,
  phoneAccent,
  onPatchBranch,
  onMentionInChat,
  onNotice,
}: {
  character: CharacterCard;
  activeBranch: ChatBranch;
  userName: string;
  worldbook: WorldbookEntry[];
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  phoneAccent: string;
  onPatchBranch: (patch: Partial<ChatBranch>) => void;
  onMentionInChat: (text: string) => void;
  onNotice: (msg: string) => void;
}) {
  const posts = useMemo(
    () => (Array.isArray(activeBranch.phoneForumPosts) ? activeBranch.phoneForumPosts : []),
    [activeBranch.phoneForumPosts]
  );
  const [board, setBoard] = useState('全部');
  const [showCompose, setShowCompose] = useState(false);
  const [postBoard, setPostBoard] = useState('日常热议');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [aiReplyBusyId, setAiReplyBusyId] = useState<string | null>(null);

  const filteredPosts = useMemo(
    () => (board === '全部' ? posts : posts.filter((p) => p.board === board)),
    [posts, board]
  );

  const handlePublish = () => {
    const title = postTitle.trim();
    const content = postContent.trim();
    if (!title || !content) return;
    const post: PhoneForumPost = {
      id: generateId('fp'),
      board: postBoard,
      title: title.slice(0, 32),
      content,
      authorName: userName,
      authorRole: 'user',
      likes: 1,
      likedByUser: true,
      comments: [],
      timestamp: new Date().toISOString(),
    };
    onPatchBranch({ phoneForumPosts: [post, ...posts] });
    setPostTitle('');
    setPostContent('');
    setShowCompose(false);
    onNotice('已发布论坛/微博新帖，可点击「AI 跟帖」召唤角色与路人讨论。');
  };

  const handleAiNewPost = async () => {
    setGenBusy(true);
    try {
      const targetBoard = board === '全部' ? '日常热议' : board;
      const enabledIds = new Set(character.boundWorldbookBookIds || []);
      const disabledIds = new Set(character.disabledWorldbookEntryIds || []);
      const relevant = worldbook.filter(
        (e) => e.bookId && enabledIds.has(e.bookId) && !disabledIds.has(e.id)
      );
      const created = await generateForumPost({
        apiEndpoints,
        modelConfig,
        character,
        userName,
        board: targetBoard,
        recentMessages: activeBranch.messages || [],
        worldbookEntries: relevant.length > 0 ? relevant : worldbook.slice(0, 6),
      });
      onPatchBranch({ phoneForumPosts: [created, ...posts] });
      onNotice(`已刷出新热帖「${created.title}」。`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : '刷帖失败，请检查模型配置。');
    } finally {
      setGenBusy(false);
    }
  };

  const handleToggleLike = (postId: string) => {
    onPatchBranch({
      phoneForumPosts: posts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByUser;
        return {
          ...p,
          likedByUser: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      }),
    });
  };

  const handleReply = (postId: string) => {
    const text = replyDraft.trim();
    if (!text) return;
    onPatchBranch({
      phoneForumPosts: posts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: generateId('fcmt'),
                  authorName: userName,
                  content: text,
                  timestamp: new Date().toISOString(),
                },
              ],
            }
          : p
      ),
    });
    setReplyDraft('');
    setReplyTargetId(null);
  };

  const handleAiReply = async (post: PhoneForumPost) => {
    setAiReplyBusyId(post.id);
    try {
      const res = await generateForumReplies({
        apiEndpoints,
        modelConfig,
        character,
        userName,
        post,
      });
      const now = new Date().toISOString();
      onPatchBranch({
        phoneForumPosts: posts.map((p) =>
          p.id === post.id
            ? {
                ...p,
                likes: p.likes + res.addedLikes,
                comments: [
                  ...p.comments,
                  ...res.comments.map((c) => ({
                    id: generateId('fcmt'),
                    authorName: c.authorName,
                    content: c.content,
                    timestamp: now,
                  })),
                ],
              }
            : p
        ),
      });
      onNotice('论坛已刷新最新跟帖互动。');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : '跟帖失败，请稍后重试。');
    } finally {
      setAiReplyBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FORUM_BOARDS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBoard(b)}
            className="px-2 py-0.5 rounded-full border text-[10px] whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderColor: board === b ? phoneAccent : 'var(--border-brass)',
              backgroundColor: board === b ? 'var(--brass-glow)' : 'transparent',
              color: board === b ? phoneAccent : 'var(--fg-muted)',
            }}
          >
            {b}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowCompose((v) => !v)}
          className="flex-1 py-1.5 rounded-xl border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
          style={{
            borderColor: 'var(--border-brass)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--fg-primary)',
          }}
        >
          <Plus size={12} />
          <span>我要发帖</span>
        </button>
        <button
          type="button"
          disabled={genBusy}
          onClick={() => void handleAiNewPost()}
          className="flex-1 py-1.5 rounded-xl text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
        >
          <Sparkles size={12} />
          <span>{genBusy ? '刷帖中…' : 'AI 刷热帖'}</span>
        </button>
      </div>

      {showCompose && (
        <div
          className="rounded-xl border p-2.5 flex flex-col gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: phoneAccent }}
        >
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="帖子标题"
              className="col-span-2 px-2 py-1 rounded border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <select
              value={postBoard}
              onChange={(e) => setPostBoard(e.target.value)}
              className="px-1.5 py-1 rounded border text-[10px] outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            >
              {FORUM_BOARDS.filter((b) => b !== '全部').map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            value={postContent}
            onChange={(e) => setPostContent(e.target.value)}
            placeholder="写点什么吐槽、情报或树洞…"
            className="w-full px-2 py-1.5 rounded border outline-none resize-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowCompose(false)}
              className="px-2 py-1 rounded border text-[10px] cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer"
              style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
            >
              发布
            </button>
          </div>
        </div>
      )}

      {filteredPosts.length === 0 ? (
        <p className="text-center text-xs py-6" style={{ color: 'var(--fg-muted)' }}>
          当前板块暂无帖子，点击「AI 刷热帖」或亲自发一条吧。
        </p>
      ) : (
        filteredPosts.map((post) => (
          <div
            key={post.id}
            className="rounded-2xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="px-1.5 py-0.5 rounded border text-[9px]"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                  >
                    #{post.board}
                  </span>
                  <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
                    {post.authorName} · {formatTimeShort(post.timestamp)}
                  </span>
                </div>
                <p className="text-xs font-semibold mt-1" style={{ color: 'var(--fg-primary)' }}>
                  {post.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPatchBranch({
                    phoneForumPosts: posts.filter((p) => p.id !== post.id),
                  })
                }
                className="p-1 cursor-pointer shrink-0"
                style={{ color: 'var(--fg-muted)' }}
                title="删除帖子"
              >
                <Trash2 size={12} />
              </button>
            </div>

            <p className="text-[11px] leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fg-secondary)' }}>
              {post.content}
            </p>

            <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleToggleLike(post.id)}
                  className="inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: post.likedByUser ? 'var(--accent)' : 'var(--fg-muted)' }}
                >
                  <Heart size={11} fill={post.likedByUser ? 'currentColor' : 'none'} />
                  <span className="font-mono-code">{post.likes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReplyTargetId(replyTargetId === post.id ? null : post.id)}
                  className="inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  <MessageCircle size={11} />
                  <span>跟帖</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onMentionInChat(`（刷手机看到帖子《${post.title}》：${post.content.slice(0, 60)}）`)
                  }
                  className="inline-flex items-center gap-1 cursor-pointer underline"
                  style={{ color: 'var(--brass)' }}
                >
                  <Send size={10} />
                  <span>发到主聊</span>
                </button>
              </div>
              <button
                type="button"
                disabled={aiReplyBusyId === post.id}
                onClick={() => void handleAiReply(post)}
                className="underline cursor-pointer disabled:opacity-50"
                style={{ color: phoneAccent }}
              >
                {aiReplyBusyId === post.id ? '生成中…' : 'AI 跟帖'}
              </button>
            </div>

            {post.comments.length > 0 && (
              <div
                className="rounded-xl p-2 flex flex-col gap-1 text-[10px]"
                style={{ backgroundColor: 'var(--bg-surface)' }}
              >
                {post.comments.map((c) => (
                  <p key={c.id} className="leading-snug" style={{ color: 'var(--fg-secondary)' }}>
                    <span className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
                      {c.authorName}：
                    </span>
                    {c.content}
                  </p>
                ))}
              </div>
            )}

            {replyTargetId === post.id && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleReply(post.id);
                    }
                  }}
                  placeholder="发表跟帖评论…"
                  className="flex-1 min-w-0 rounded-lg border px-2 py-1 text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleReply(post.id)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                  style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                >
                  发送
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export function PhoneScheduleApp({
  schedules,
  phoneAccent,
  onPatchBranch,
  onMentionInChat,
  onNotice,
}: {
  schedules: PhoneScheduleItem[];
  phoneAccent: string;
  onPatchBranch: (patch: Partial<ChatBranch>) => void;
  onMentionInChat: (text: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [dateText, setDateText] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeText, setTimeText] = useState('20:00');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const handleAdd = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const item: PhoneScheduleItem = {
      id: generateId('sch'),
      title: cleanTitle.slice(0, 36),
      dateText: dateText || '未定日期',
      timeText: timeText || '',
      location: location.trim() || undefined,
      note: note.trim() || undefined,
      done: false,
      createdAt: new Date().toISOString(),
    };
    onPatchBranch({ phoneSchedules: [item, ...schedules] });
    setTitle('');
    setLocation('');
    setNote('');
    setShowAdd(false);
    onNotice(`已添加日程「${item.title}」。`);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
          记录与 TA 的约定和行程提醒
        </span>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer"
          style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
        >
          <Plus size={11} />
          <span>新增日程</span>
        </button>
      </div>

      {showAdd && (
        <div
          className="rounded-xl border p-2.5 flex flex-col gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: phoneAccent }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="事项名称（如：周末一起看老电影）"
            className="px-2 py-1.5 rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              value={dateText}
              onChange={(e) => setDateText(e.target.value)}
              className="px-2 py-1 rounded border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <input
              type="time"
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
              className="px-2 py-1 rounded border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="地点（可选）"
            className="px-2 py-1 rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（可选）"
            className="px-2 py-1 rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-2 py-1 rounded border text-[10px] cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer"
              style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
            >
              保存日程
            </button>
          </div>
        </div>
      )}

      {schedules.length === 0 ? (
        <p className="text-center text-xs py-6" style={{ color: 'var(--fg-muted)' }}>
          暂无日程安排，先记下一个小约定吧。
        </p>
      ) : (
        schedules.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border p-2.5 flex items-start gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              opacity: item.done ? 0.65 : 1,
            }}
          >
            <button
              type="button"
              onClick={() =>
                onPatchBranch({
                  phoneSchedules: schedules.map((s) =>
                    s.id === item.id ? { ...s, done: !s.done } : s
                  ),
                })
              }
              className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer"
              style={{
                borderColor: item.done ? phoneAccent : 'var(--border-strong)',
                backgroundColor: item.done ? phoneAccent : 'transparent',
                color: 'var(--accent-fg)',
              }}
            >
              {item.done && <Check size={10} />}
            </button>
            <div className="min-w-0 flex-1">
              <p
                className={`text-xs font-medium ${item.done ? 'line-through' : ''}`}
                style={{ color: 'var(--fg-primary)' }}
              >
                {item.title}
              </p>
              <p className="text-[10px] font-mono-code mt-0.5" style={{ color: 'var(--brass)' }}>
                {item.dateText} {item.timeText}
                {item.location ? ` · ${item.location}` : ''}
              </p>
              {item.note && (
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  {item.note}
                </p>
              )}
              <button
                type="button"
                onClick={() =>
                  onMentionInChat(
                    `（发送日程提醒：${item.dateText} ${item.timeText} · ${item.title}${item.location ? `，地点：${item.location}` : ''}）`
                  )
                }
                className="mt-1 text-[10px] underline cursor-pointer"
                style={{ color: phoneAccent }}
              >
                发到主对话提醒 TA
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onPatchBranch({
                  phoneSchedules: schedules.filter((s) => s.id !== item.id),
                })
              }
              className="p-1 cursor-pointer shrink-0"
              style={{ color: 'var(--fg-muted)' }}
              title="删除日程"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export function PhoneMemoApp({
  activeBranch,
  phoneAccent,
  onPatchBranch,
}: {
  activeBranch: ChatBranch;
  phoneAccent: string;
  onPatchBranch: (patch: Partial<ChatBranch>) => void;
}) {
  const [mode, setMode] = useState<'list' | 'memory'>('list');
  const notes = useMemo(
    () => (Array.isArray(activeBranch.phoneMemoNotes) ? activeBranch.phoneMemoNotes : []),
    [activeBranch.phoneMemoNotes]
  );
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const sortedNotes = useMemo(
    () =>
      [...notes].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))),
    [notes]
  );

  const handleAdd = () => {
    const body = content.trim();
    if (!body && !title.trim()) return;
    const item: PhoneMemoItem = {
      id: generateId('memo'),
      title: title.trim() || body.slice(0, 14),
      content: body,
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    onPatchBranch({ phoneMemoNotes: [item, ...notes] });
    setTitle('');
    setContent('');
  };

  return (
    <div className="flex flex-col gap-2.5 h-full">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setMode('list')}
          className="py-1 rounded-lg border text-[10px] cursor-pointer"
          style={{
            borderColor: mode === 'list' ? phoneAccent : 'var(--border-brass)',
            backgroundColor: mode === 'list' ? 'var(--brass-glow)' : 'transparent',
            color: mode === 'list' ? phoneAccent : 'var(--fg-muted)',
          }}
        >
          便签清单 ({notes.length})
        </button>
        <button
          type="button"
          onClick={() => setMode('memory')}
          className="py-1 rounded-lg border text-[10px] cursor-pointer"
          style={{
            borderColor: mode === 'memory' ? phoneAccent : 'var(--border-brass)',
            backgroundColor: mode === 'memory' ? 'var(--brass-glow)' : 'transparent',
            color: mode === 'memory' ? phoneAccent : 'var(--fg-muted)',
          }}
        >
          分支记忆互通
        </button>
      </div>

      {mode === 'memory' ? (
        <>
          <p className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
            与分支「{activeBranch.name}」的短期记忆实时互通，编辑自动保存。
          </p>
          <textarea
            value={activeBranch.memoryNotes || ''}
            onChange={(e) => onPatchBranch({ memoryNotes: e.target.value })}
            placeholder="记录剧情线索、线上约定或提醒…"
            className="flex-1 w-full rounded-2xl border p-3 text-xs leading-relaxed outline-none resize-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <div
            className="rounded-xl border p-2.5 flex flex-col gap-1.5 text-[11px]"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="便签标题（可选）"
              className="px-2 py-1 rounded border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <textarea
              rows={2}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="记下一句想法、密码线索或想送的东西…"
              className="px-2 py-1 rounded border outline-none resize-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAdd}
                disabled={!title.trim() && !content.trim()}
                className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
              >
                添加便签
              </button>
            </div>
          </div>

          {sortedNotes.length === 0 ? (
            <p className="text-center text-xs py-5" style={{ color: 'var(--fg-muted)' }}>
              暂无便签，可在上方快速记一条。
            </p>
          ) : (
            sortedNotes.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border p-2.5 flex flex-col gap-1"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: n.pinned ? phoneAccent : 'var(--border-brass)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                    {n.title}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onPatchBranch({
                          phoneMemoNotes: notes.map((x) =>
                            x.id === n.id ? { ...x, pinned: !x.pinned } : x
                          ),
                        })
                      }
                      className="p-0.5 cursor-pointer"
                      style={{ color: n.pinned ? phoneAccent : 'var(--fg-muted)' }}
                      title={n.pinned ? '取消置顶' : '置顶'}
                    >
                      <Pin size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPatchBranch({
                          phoneMemoNotes: notes.filter((x) => x.id !== n.id),
                        })
                      }
                      className="p-0.5 cursor-pointer"
                      style={{ color: 'var(--fg-muted)' }}
                      title="删除"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
                {n.content && (
                  <p className="text-[11px] whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                    {n.content}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
