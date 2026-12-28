import {
  ArrowLeft,
  ArrowRight,
  Database,
  Download,
  FlaskConical,
  Image as ImageIcon,
  Palette,
  Regex,
  RotateCcw,
  ScrollText,
  Server,
  ShieldCheck,
  Upload,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createDefaultDatabase } from '../data/defaults';
import type {
  GlobalStyleConfig,
  NocturneDatabase,
  SettingsTab,
} from '../types/nocturne';
import {
  downloadJsonFile,
  estimatePayloadBreakdown,
  formatBytes,
  getBrowserStorageEstimate,
  requestPersistentStorage,
  validateImportedDatabase,
  type BrowserStorageEstimate,
} from '../utils/storage';
import { ApiEndpointsPanel } from './ApiEndpointsPanel';
import { ContextLabPanel } from './ContextLabPanel';
import { ImageBedPanel } from './ImageBedPanel';
import { PresetsPanel } from './PresetsPanel';
import { RegexGroupsPanel } from './RegexGroupsPanel';
import { ThemePanel } from './ThemePanel';

interface SettingsViewProps {
  db: NocturneDatabase;
  tab: SettingsTab;
  onChangeTab: (tab: SettingsTab) => void;
  onBackHall: () => void;
  onUpdateDb: (updater: (prev: NocturneDatabase) => NocturneDatabase) => void;
  onReplaySplash: () => void;
  onOpenProfile?: () => void;
}

export function SettingsView({
  db,
  tab,
  onChangeTab,
  onBackHall,
  onUpdateDb,
  onReplaySplash,
  onOpenProfile,
}: SettingsViewProps) {
  const [dbNotice, setDbNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const totalMessages = useMemo(
    () =>
      Object.values(db.sessions).reduce(
        (sum, s) =>
          sum +
          (Array.isArray(s.branches)
            ? s.branches.reduce((bs, b) => bs + (Array.isArray(b.messages) ? b.messages.length : 0), 0)
            : 0),
        0
      ),
    [db.sessions]
  );

  const totalBranches = useMemo(
    () =>
      Object.values(db.sessions).reduce(
        (sum, s) => sum + (Array.isArray(s.branches) ? s.branches.length : 0),
        0
      ),
    [db.sessions]
  );

  const totalFavModels = useMemo(
    () => db.apiEndpoints.reduce((sum, ep) => sum + ep.favoriteModels.length, 0),
    [db.apiEndpoints]
  );

  const [dbEstimate, setDbEstimate] = useState<BrowserStorageEstimate>({
    usageBytes: 0,
    quotaBytes: 0,
    persisted: false,
    supported: false,
  });

  const payload = useMemo(() => estimatePayloadBreakdown(db), [db]);

  useEffect(() => {
    if (tab !== 'database' && tab !== 'hub') return;
    let alive = true;
    void getBrowserStorageEstimate().then((est) => {
      if (alive) setDbEstimate(est);
    });
    return () => {
      alive = false;
    };
  }, [tab, db.characters.length, totalMessages]);

  const handleImportAll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = validateImportedDatabase(text);
      if (!result.ok) {
        setDbNotice(result.error);
        return;
      }
      onUpdateDb(() => result.data);
      setDbNotice('已成功导入完整备份存档。');
    } catch {
      setDbNotice('读取文件失败，请重试。');
    } finally {
      e.target.value = '';
    }
  };

  const updateStyle = (patch: Partial<GlobalStyleConfig>) => {
    onUpdateDb((prev) => ({ ...prev, styleConfig: { ...prev.styleConfig, ...patch } }));
  };

  const subCards: Array<{
    id: SettingsTab;
    title: string;
    meta: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'model',
      title: 'API 分类与模型收藏',
      meta: `${db.apiEndpoints.length} 地址 · ${totalFavModels} 收藏`,
      desc: '细分聊天、生图、语音与记忆总结 API 槽位，支持多地址测试与分组收藏模型。',
      icon: <Server size={18} />,
    },
    {
      id: 'context',
      title: '上下文实验',
      meta: `${db.contextConfig.maxHistoryTurns} 轮 · ${db.contextConfig.tokenBudget} tok`,
      desc: '按角色与分支查看 Token 统计、上下文逐段透视及历史裁剪与记忆归档调优。',
      icon: <FlaskConical size={18} />,
    },
    {
      id: 'presets',
      title: '预设',
      meta: `${db.presets.length} 组 · ${db.presets.reduce((s, p) => s + (p.entries?.length || 0), 0)} 子条`,
      desc: '按组管理多条提示词条目，可自由复制、排序、编辑，支持酒馆预设导入导出。',
      icon: <ScrollText size={18} />,
    },
    {
      id: 'regex',
      title: '正则',
      meta: `${db.regexGroups.length} 组 · 全局 ${db.regexRules.filter((r) => r.enabled).length}/${db.regexRules.length} · 卡内置 ${db.characters.reduce((s, c) => s + (c.regexRules?.length || 0), 0)}`,
      desc: '分区域管理全局正则组与酒馆角色卡内置正则（含小手机脚本规则），支持实时预览与酒馆 JSON 导入导出。',
      icon: <Regex size={18} />,
    },
    {
      id: 'styles',
      title: '主题',
      meta: `${
        db.styleConfig.themeStyle === 'cyber'
          ? db.styleConfig.theme === 'dark'
            ? '深蓝暮紫'
            : '冷月星银'
          : db.styleConfig.themeStyle === 'chinese'
          ? db.styleConfig.theme === 'dark'
            ? '松墨夜绿'
            : '素白宣纸'
          : db.styleConfig.theme === 'dark'
          ? '暗夜酒红'
          : '羊皮卷昼夜'
      } · 含页面美化`,
      desc: '统一管理聊天页面与页面美化，全局风格与明暗配色切换、背景调节、CSS 及美化教程。',
      icon: <Palette size={18} />,
    },
    {
      id: 'imagebed',
      title: '图床',
      meta: db.styleConfig.avatarFrameBinding?.enabled
        ? `已绑定头像框 · 外链 ${(db.imageBedItems || []).length}`
        : `内置素材 + 外链 ${(db.imageBedItems || []).length}`,
      desc: '轻量级图床管理器：上传或引入透明底头像框图片，自动生成稳定 URL 来源绑定并实时应用到全站头像。',
      icon: <ImageIcon size={18} />,
    },
    {
      id: 'database',
      title: '数据库',
      meta: `IndexedDB · ${formatBytes(payload.totalBytes)}`,
      desc: '已升级浏览器大容量 IndexedDB 存储，监控配额占用、防清理保护与备份恢复。',
      icon: <Database size={18} />,
    },
  ];

  const handleBack = () => {
    if (tab === 'hub') onBackHall();
    else onChangeTab('hub');
  };

  return (
    <div className="w-full max-w-[1120px] mx-auto px-3.5 sm:px-6 py-5 sm:py-10 animate-fade-rise">
      {/* 页头 */}
      <div className="mb-6 sm:mb-8">
        {tab !== 'hub' && (
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-xs mb-2 hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            <ArrowLeft size={14} />
            <span>返回设置总览</span>
          </button>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
          {tab === 'hub' ? '设置' : subCards.find((c) => c.id === tab)?.title || '设置'}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
          {tab === 'hub'
            ? '点击卡片进入对应管理面板（所有变更自动保存于本地浏览器）'
            : subCards.find((c) => c.id === tab)?.desc}
        </p>
      </div>

      {/* 卡片总览网格 */}
      {tab === 'hub' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {subCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onChangeTab(card.id)}
              className="group nocturne-panel nocturne-card nocturne-feature-card relative overflow-hidden rounded-xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div
                  className="nocturne-feature-card-icon w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--brass)',
                    border: '1px solid var(--border-brass)',
                  }}
                >
                  {card.icon}
                </div>
                <span className="text-[11px] font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                  {card.meta}
                </span>
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                    {card.title}
                  </h2>
                  <ArrowRight
                    size={15}
                    style={{ color: 'var(--brass)' }}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                  {card.desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 子面板：多地址 API 与模型收藏 */}
      {tab === 'model' && (
        <ApiEndpointsPanel
          endpoints={db.apiEndpoints}
          modelConfig={db.modelConfig}
          profile={db.profile}
          onChangeEndpoints={(next) => onUpdateDb((prev) => ({ ...prev, apiEndpoints: next }))}
          onChangeModelConfig={(patch) =>
            onUpdateDb((prev) => ({ ...prev, modelConfig: { ...prev.modelConfig, ...patch } }))
          }
          onReplaySplash={onReplaySplash}
        />
      )}

      {/* 子面板：上下文实验 */}
      {tab === 'context' && (
        <ContextLabPanel
          db={db}
          onChangeContextConfig={(patch) =>
            onUpdateDb((prev) => ({ ...prev, contextConfig: { ...prev.contextConfig, ...patch } }))
          }
          onArchiveOlderMessages={(characterId, branchId, summaryLine) =>
            onUpdateDb((prev) => {
              const sess = prev.sessions[characterId];
              if (!sess) return prev;
              return {
                ...prev,
                sessions: {
                  ...prev.sessions,
                  [characterId]: {
                    ...sess,
                    branches: sess.branches.map((b) =>
                      b.id === branchId
                        ? {
                            ...b,
                            memoryNotes: b.memoryNotes
                              ? `${b.memoryNotes}\n${summaryLine}`
                              : summaryLine,
                            updatedAt: new Date().toISOString(),
                          }
                        : b
                    ),
                  },
                },
              };
            })
          }
        />
      )}

      {/* User 设定面具已迁移至侧边栏底部用户头像页面 */}
      {tab === 'masks' && (
        <div className="nocturne-panel rounded-xl p-6 flex flex-col items-center text-center gap-3">
          <UserRound size={26} style={{ color: 'var(--brass)' }} />
          <p className="text-sm" style={{ color: 'var(--fg-primary)' }}>
            User 设定面具已移动到侧边栏最底部的「用户头像」中。
          </p>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="nocturne-btn-primary px-4 py-2 text-xs font-medium rounded-lg cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              前往用户档案与面具设定
            </button>
          )}
        </div>
      )}

      {/* 子面板：预设（分组 + 条目 + 酒馆导入导出） */}
      {tab === 'presets' && (
        <PresetsPanel
          presets={db.presets}
          activePresetId={db.profile.activePresetId}
          onChangePresets={(next) => onUpdateDb((prev) => ({ ...prev, presets: next }))}
          onSetDefaultPreset={(presetId) =>
            onUpdateDb((prev) => ({
              ...prev,
              profile: { ...prev.profile, activePresetId: presetId },
            }))
          }
        />
      )}

      {/* 子面板：正则（全局分组 + 酒馆角色卡内置正则专区） */}
      {tab === 'regex' && (
        <RegexGroupsPanel
          groups={db.regexGroups}
          rules={db.regexRules}
          characters={db.characters}
          userName={db.profile.signatureName}
          theme={db.styleConfig.theme}
          onChange={(groups, rules) =>
            onUpdateDb((prev) => ({ ...prev, regexGroups: groups, regexRules: rules }))
          }
          onUpdateCharacterRules={(charId, nextRules) =>
            onUpdateDb((prev) => ({
              ...prev,
              characters: prev.characters.map((c) =>
                c.id === charId
                  ? { ...c, regexRules: nextRules, updatedAt: new Date().toISOString() }
                  : c
              ),
            }))
          }
        />
      )}

      {/* 子面板：主题（聊天页面 + 页面美化 + 美化教程） */}
      {tab === 'styles' && (
        <ThemePanel
          styleConfig={db.styleConfig}
          onChange={updateStyle}
          onReplaySplash={onReplaySplash}
          onOpenImageBed={() => onChangeTab('imagebed')}
        />
      )}

      {/* 子面板：图床（上传托管 + 头像框 URL 自动绑定 + 内置素材 + 外链收藏） */}
      {tab === 'imagebed' && (
        <ImageBedPanel
          externalItems={db.imageBedItems || []}
          avatarFrameBinding={db.styleConfig.avatarFrameBinding}
          userAvatarUrl={db.profile.avatarUrl}
          sampleCharAvatarUrl={db.characters[0]?.avatarUrl}
          onChangeExternalItems={(next) =>
            onUpdateDb((prev) => ({ ...prev, imageBedItems: next }))
          }
          onUpdateAvatarFrame={(next) => updateStyle({ avatarFrameBinding: next })}
          onApplyBackground={updateStyle}
          onGoToTheme={() => onChangeTab('styles')}
        />
      )}

      {/* 子面板：数据库 */}
      {tab === 'database' && (
        <div className="flex flex-col gap-5">
          {dbNotice && (
            <div
              className="px-4 py-3 rounded-lg text-xs border flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-secondary)',
              }}
            >
              <span>{dbNotice}</span>
              <button
                type="button"
                onClick={() => setDbNotice('')}
                className="underline cursor-pointer"
                style={{ color: 'var(--brass)' }}
              >
                关闭
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: '角色卡', val: db.characters.length },
              { label: '分支存档', val: totalBranches },
              { label: '对话消息', val: totalMessages },
              { label: '世界书（册/条）', val: `${db.worldbookBooks.length}/${db.worldbook.length}` },
              { label: 'User 面具', val: db.masks.length },
              { label: '对话预设', val: db.presets.length },
              { label: '全局正则', val: db.regexRules.length },
            ].map((item) => (
              <div key={item.label} className="nocturne-panel rounded-xl p-4 text-center">
                <p className="font-mono-code text-xl font-semibold" style={{ color: 'var(--brass)' }}>
                  {item.val}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--fg-secondary)' }}>
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-brass)' }}>
              <div>
                <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  IndexedDB 大容量存储与额度监控
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  主数据已升级至浏览器 IndexedDB（自动兼容迁移旧版 localStorage），彻底突破 5 MB 限制。
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await requestPersistentStorage();
                  const est = await getBrowserStorageEstimate();
                  setDbEstimate(est);
                  setDbNotice(
                    ok
                      ? '已获得浏览器持久化存储授权，磁盘空间紧张时不会自动清理存档。'
                      : '当前浏览器未授予或暂不支持手动持久化锁定，建议定期导出 JSON 备份。'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--border-brass)',
                  color: dbEstimate.persisted ? 'var(--success)' : 'var(--brass)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <ShieldCheck size={14} />
                <span>{dbEstimate.persisted ? '已开启防清理保护' : '请求持久化防清理'}</span>
              </button>
            </div>

            {(() => {
              const quotaPct =
                dbEstimate.supported && dbEstimate.quotaBytes > 0
                  ? Math.min(100, Math.max(1, (dbEstimate.usageBytes / dbEstimate.quotaBytes) * 100))
                  : 0;
              return (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-mono-code">
                    <span style={{ color: 'var(--fg-primary)' }}>
                      当前存档体积：{formatBytes(payload.totalBytes)}
                      {dbEstimate.supported && dbEstimate.quotaBytes > 0
                        ? ` · 浏览器已用 ${formatBytes(dbEstimate.usageBytes)} / 可用上限 ${formatBytes(dbEstimate.quotaBytes)}`
                        : ''}
                    </span>
                    {dbEstimate.supported && dbEstimate.quotaBytes > 0 && (
                      <span style={{ color: quotaPct >= 75 ? 'var(--danger)' : 'var(--brass)' }}>
                        占用 {quotaPct < 1 ? '< 1' : quotaPct.toFixed(1)}%
                      </span>
                    )}
                  </div>
                  {dbEstimate.supported && dbEstimate.quotaBytes > 0 && (
                    <div
                      className="h-2.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-input)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${quotaPct}%`,
                          backgroundColor: quotaPct >= 75 ? 'var(--danger)' : 'var(--brass)',
                        }}
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div
                      className="rounded-lg p-3 border"
                      style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <p style={{ color: 'var(--fg-muted)' }}>图片与签名资源</p>
                      <p className="font-mono-code text-sm font-semibold mt-0.5" style={{ color: 'var(--fg-primary)' }}>
                        {formatBytes(payload.imageBytes)}
                      </p>
                    </div>
                    <div
                      className="rounded-lg p-3 border"
                      style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <p style={{ color: 'var(--fg-muted)' }}>对话记录与记忆</p>
                      <p className="font-mono-code text-sm font-semibold mt-0.5" style={{ color: 'var(--fg-primary)' }}>
                        {formatBytes(payload.messagesBytes)}
                      </p>
                    </div>
                    <div
                      className="rounded-lg p-3 border"
                      style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <p style={{ color: 'var(--fg-muted)' }}>世界书/预设/正则</p>
                      <p className="font-mono-code text-sm font-semibold mt-0.5" style={{ color: 'var(--fg-primary)' }}>
                        {formatBytes(payload.otherBytes)}
                      </p>
                    </div>
                  </div>
                  {quotaPct >= 75 && (
                    <p className="text-xs" style={{ color: 'var(--danger)' }}>
                      提示：当前浏览器存储占用已较高，建议先导出完整 JSON 备份，并将大图背景改为外链地址。
                    </p>
                  )}
                </div>
              );
            })()}

            <div
              className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
            >
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile(
                    `nocturne-backup-${new Date().toISOString().slice(0, 10)}.json`,
                    db
                  );
                  setDbNotice('已导出完整 JSON 备份文件。');
                }}
                className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-md cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Download size={14} />
                <span>导出完整备份 (JSON)</span>
              </button>

              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportAll}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="nocturne-tab-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-xs rounded-md border cursor-pointer"
                style={{
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <Upload size={14} />
                <span>导入恢复备份</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const fresh = createDefaultDatabase();
                      fresh.profile.signed = true;
                      fresh.profile.signatureName = db.profile.signatureName;
                      onUpdateDb(() => fresh);
                      setConfirmReset(false);
                      setDbNotice('已恢复为初始测试状态。');
                    }}
                    className="nocturne-tab-btn px-3.5 py-2.5 text-xs rounded-md cursor-pointer"
                    style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                  >
                    确认重置全部数据
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="nocturne-tab-btn px-3 py-2.5 text-xs rounded-md border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="nocturne-tab-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-xs rounded-md border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                >
                  <RotateCcw size={14} />
                  <span>重置为初始状态</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
