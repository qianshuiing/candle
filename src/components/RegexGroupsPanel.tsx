import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  Plus,
  Regex,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { DEFAULT_STATUS_TEMPLATE } from '../data/defaults';
import type { RegexGroup, RegexRule, ThemeMode } from '../types/nocturne';
import { applyRegexRules } from '../utils/parser';
import { downloadJsonFile, generateId } from '../utils/storage';
import { exportRegexGroupToTavern, importRegexGroupFromJson } from '../utils/tavernAssets';
import { RichMessageView } from './RichMessageView';

interface RegexGroupsPanelProps {
  groups: RegexGroup[];
  rules: RegexRule[];
  userName: string;
  theme: ThemeMode;
  onChange: (groups: RegexGroup[], rules: RegexRule[]) => void;
}

export function RegexGroupsPanel({
  groups,
  rules,
  userName,
  theme,
  onChange,
}: RegexGroupsPanelProps) {
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [notice, setNotice] = useState('');
  const [regexTestInput, setRegexTestInput] = useState(
    '[状态|静谧 · 倾听|夜游馆 · 长桌|88%]\n\n[信笺|测试密笺|愿今夜烛火温暖你的眉梢。]'
  );
  const importRef = useRef<HTMLInputElement | null>(null);

  const selectedGroup = groups.find((g) => g.id === activeGroupId) || null;
  const groupRules = useMemo(
    () => (selectedGroup ? rules.filter((r) => r.groupId === selectedGroup.id) : []),
    [rules, selectedGroup]
  );

  const testResult = useMemo(
    () => applyRegexRules(regexTestInput, groupRules, 'display'),
    [regexTestInput, groupRules]
  );

  const handleAddGroup = () => {
    const now = new Date().toISOString();
    const created: RegexGroup = {
      id: generateId('rg'),
      name: `新正则组 · ${groups.length + 1}`,
      description: '可容纳多条可独立开关、复制、编辑的正则规则，支持酒馆正则脚本导入导出。',
      enabled: true,
      updatedAt: now,
    };
    onChange([created, ...groups], rules);
    setActiveGroupId(created.id);
    setNotice('已新建正则组。');
  };

  const handleDuplicateGroup = (group: RegexGroup) => {
    const now = new Date().toISOString();
    const newId = generateId('rg');
    const copiedGroup: RegexGroup = {
      ...group,
      id: newId,
      name: `${group.name}（副本）`,
      updatedAt: now,
    };
    const copiedRules = rules
      .filter((r) => r.groupId === group.id)
      .map((r) => ({ ...r, id: generateId('regex'), groupId: newId }));
    onChange([copiedGroup, ...groups], [...copiedRules, ...rules]);
    setNotice(`已复制正则组「${copiedGroup.name}」（含 ${copiedRules.length} 条规则）。`);
  };

  const handleDeleteGroup = (groupId: string) => {
    if (groups.length <= 1) return;
    onChange(
      groups.filter((g) => g.id !== groupId),
      rules.filter((r) => r.groupId !== groupId)
    );
    if (activeGroupId === groupId) setActiveGroupId('');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const { group, rules: importedRules, formatLabel } = importRegexGroupFromJson(
        parsed,
        file.name.replace(/\.json$/i, '') || '酒馆导入正则组'
      );
      onChange([group, ...groups], [...importedRules, ...rules]);
      setActiveGroupId(group.id);
      setNotice(`已导入 ${formatLabel}「${group.name}」（共 ${importedRules.length} 条规则）。`);
    } catch (err) {
      setNotice(`导入失败：${err instanceof Error ? err.message : '请确认文件格式正确。'}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleAddRule = (groupId: string) => {
    const rule: RegexRule = {
      id: generateId('regex'),
      groupId,
      name: '新自定义正则',
      pattern: '\\[便签\\|([^\\]]+)\\]',
      flags: 'g',
      replacement: DEFAULT_STATUS_TEMPLATE.replace('$2', '随笔便签').replace('$3', '微亮'),
      scope: 'display',
      enabled: true,
      description: '将短标签自动转换为 HTML/SVG 面板。',
    };
    onChange(groups, [rule, ...rules]);
  };

  const handleDuplicateRule = (rule: RegexRule) => {
    const copied: RegexRule = {
      ...rule,
      id: generateId('regex'),
      name: `${rule.name}（副本）`,
    };
    onChange(groups, [copied, ...rules]);
  };

  // ==================== 视图一：正则组卡片总览 ====================
  if (!selectedGroup) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
            按「正则组 → 多条正则规则」分类管理，支持酒馆 regex_scripts（单条或批量）导入导出。
          </p>
          <div
            className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
          >
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-md border cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--fg-primary)',
              }}
            >
              <Upload size={13} />
              <span>导入正则（酒馆/夜游）</span>
            </button>
            <button
              type="button"
              onClick={handleAddGroup}
              className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus size={14} />
              <span>新建正则组</span>
            </button>
          </div>
        </div>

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
            <button type="button" onClick={() => setNotice('')} className="underline cursor-pointer" style={{ color: 'var(--brass)' }}>
              关闭
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => {
            const gRules = rules.filter((r) => r.groupId === group.id);
            const enabledCount = gRules.filter((r) => r.enabled).length;
            return (
              <div
                key={group.id}
                className="nocturne-panel nocturne-feature-card relative overflow-hidden rounded-xl p-5 flex flex-col justify-between gap-4"
                style={{ opacity: group.enabled ? 1 : 0.7 }}
              >
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="nocturne-feature-card-icon w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--brass-glow)',
                        color: 'var(--brass)',
                        border: '1px solid var(--border-brass)',
                      }}
                    >
                      <Regex size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                        {group.name}
                      </h3>
                      <p className="text-[11px] font-mono-code mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                        {enabledCount}/{gRules.length} 条启用
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={group.enabled}
                      onChange={(e) =>
                        onChange(
                          groups.map((g) =>
                            g.id === group.id ? { ...g, enabled: e.target.checked } : g
                          ),
                          rules
                        )
                      }
                      className="accent-[#c9a26b] w-3.5 h-3.5"
                    />
                    <span style={{ color: group.enabled ? 'var(--success)' : 'var(--fg-muted)' }}>
                      {group.enabled ? '启用' : '停用'}
                    </span>
                  </label>
                </div>

                <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--fg-secondary)' }}>
                  {group.description || '点击管理组内所有正则规则并实时预览效果。'}
                </p>

                <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-brass)' }}>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDuplicateGroup(group)}
                      title="复制正则组"
                      className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadJsonFile(
                          `tavern-regex-${group.name}.json`,
                          exportRegexGroupToTavern(group, gRules)
                        );
                        setNotice(`已导出酒馆正则 JSON「${group.name}」。`);
                      }}
                      className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                    >
                      <Download size={12} />
                      <span>酒馆</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadJsonFile(`nocturne-regex-${group.name}.json`, {
                          format: 'nocturne-regex-group-v1',
                          group,
                          rules: gRules,
                        });
                        setNotice(`已导出夜游正则组「${group.name}」。`);
                      }}
                      className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                    >
                      <Download size={12} />
                      <span>夜游</span>
                    </button>
                    {groups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(group.id)}
                        title="删除正则组"
                        className="p-1.5 rounded cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveGroupId(group.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--brass)' }}
                  >
                    <span>打开规则</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== 视图二：正则组详情 ====================
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveGroupId('')}
          className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
          style={{ color: 'var(--brass)' }}
        >
          <ArrowLeft size={14} />
          <span>返回正则组列表</span>
        </button>
        <div
          className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
        >
          <button
            type="button"
            onClick={() => handleDuplicateGroup(selectedGroup)}
            className="nocturne-tab-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-md border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
          >
            <Copy size={12} />
            <span>复制此组</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadJsonFile(
                `tavern-regex-${selectedGroup.name}.json`,
                exportRegexGroupToTavern(selectedGroup, groupRules)
              )
            }
            className="nocturne-tab-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-md border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
          >
            <Download size={12} />
            <span>导出酒馆 JSON</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRule(selectedGroup.id)}
            className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={13} />
            <span>新增规则</span>
          </button>
        </div>
      </div>

      {/* 组信息 */}
      <div className="nocturne-panel rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={selectedGroup.name}
          onChange={(e) =>
            onChange(
              groups.map((g) =>
                g.id === selectedGroup.id ? { ...g, name: e.target.value } : g
              ),
              rules
            )
          }
          placeholder="正则组名称"
          className="px-3 py-2 text-xs rounded-lg border outline-none font-semibold"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-brass)',
            color: 'var(--fg-primary)',
          }}
        />
        <input
          type="text"
          value={selectedGroup.description}
          onChange={(e) =>
            onChange(
              groups.map((g) =>
                g.id === selectedGroup.id ? { ...g, description: e.target.value } : g
              ),
              rules
            )
          }
          placeholder="分组备注说明"
          className="px-3 py-2 text-xs rounded-lg border outline-none"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-brass)',
            color: 'var(--fg-primary)',
          }}
        />
      </div>

      {/* 实时预览 */}
      <div className="nocturne-panel rounded-xl p-5 flex flex-col gap-3">
        <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
          组内规则实时渲染测试
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <textarea
              rows={5}
              value={regexTestInput}
              onChange={(e) => setRegexTestInput(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-code rounded-lg border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            {testResult.errors.length > 0 && (
              <p className="text-[11px] mt-1.5" style={{ color: 'var(--danger)' }}>
                语法异常：{testResult.errors.map((e) => `${e.ruleName}(${e.message})`).join('；')}
              </p>
            )}
          </div>
          <div
            id="nocturne_chat_root"
            className="rounded-lg p-3 border"
            style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <RichMessageView
              content={regexTestInput}
              role="assistant"
              userName={userName}
              charName="测试预览"
              regexRules={groupRules}
              theme={theme}
            />
          </div>
        </div>
      </div>

      {/* 规则列表 */}
      <div className="flex flex-col gap-4">
        {groupRules.map((rule) => {
          const patchRule = (patch: Partial<RegexRule>) =>
            onChange(
              groups,
              rules.map((r) => (r.id === rule.id ? { ...r, ...patch } : r))
            );
          return (
            <div key={rule.id} className="nocturne-panel rounded-xl p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
                <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) => patchRule({ enabled: e.target.checked })}
                    className="accent-[#c9a26b] w-4 h-4"
                  />
                  <input
                    type="text"
                    value={rule.name}
                    onChange={(e) => patchRule({ name: e.target.value })}
                    className="font-display text-sm font-semibold bg-transparent outline-none flex-1"
                    style={{ color: 'var(--fg-primary)' }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={rule.scope}
                    onChange={(e) => patchRule({ scope: e.target.value as 'display' | 'prompt' })}
                    className="px-2.5 py-1 text-xs rounded border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  >
                    <option value="display">仅显示渲染</option>
                    <option value="prompt">仅发送改写</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDuplicateRule(rule)}
                    className="p-1.5 cursor-pointer"
                    style={{ color: 'var(--brass)' }}
                    title="复制规则"
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(groups, rules.filter((r) => r.id !== rule.id))}
                    className="p-1.5 cursor-pointer"
                    style={{ color: 'var(--danger)' }}
                    title="删除规则"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                    匹配正则（Pattern）
                  </label>
                  <input
                    type="text"
                    value={rule.pattern}
                    onChange={(e) => patchRule({ pattern: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs font-mono-code rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                    修饰符
                  </label>
                  <input
                    type="text"
                    value={rule.flags}
                    onChange={(e) => patchRule({ flags: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs font-mono-code rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                  替换为（支持 $1、$2 捕获组与 ```html / ```svg 代码块）
                </label>
                <textarea
                  rows={4}
                  value={rule.replacement}
                  onChange={(e) => patchRule({ replacement: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono-code rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
