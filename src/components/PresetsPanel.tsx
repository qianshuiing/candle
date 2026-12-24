import {
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Plus,
  ScrollText,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChatPreset, PresetEntry } from '../types/nocturne';
import { downloadJsonFile, generateId } from '../utils/storage';
import { exportPresetToTavern, importPresetFromJson } from '../utils/tavernAssets';

interface PresetsPanelProps {
  presets: ChatPreset[];
  activePresetId: string;
  onChangePresets: (next: ChatPreset[]) => void;
  onSetDefaultPreset: (presetId: string) => void;
}

export function PresetsPanel({
  presets,
  activePresetId,
  onChangePresets,
  onSetDefaultPreset,
}: PresetsPanelProps) {
  const [activeId, setActiveId] = useState<string>('');
  const [notice, setNotice] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const selected = presets.find((p) => p.id === activeId) || null;

  const updatePreset = (id: string, patch: Partial<ChatPreset>) => {
    onChangePresets(presets.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleAddGroup = () => {
    const created: ChatPreset = {
      id: generateId('preset'),
      name: `新预设组 · ${presets.length + 1}`,
      description: '可容纳多条可开关、可排序、可复制的提示词条目，并兼容酒馆预设导入导出。',
      systemPrompt: '你是夜游 NOCTURNE 中的陪伴角色，保持真诚细腻的互动。',
      styleGuide: '语言温和克制，富有画面感。',
      formatGuide:
        '使用 <scenario>...</scenario> 描写场景，<message>...</message> 描写对话，结尾附带 [状态|心境|场景|温度]。',
      entries: [],
    };
    onChangePresets([created, ...presets]);
    setActiveId(created.id);
    setNotice('已新建预设组。');
  };

  const handleDuplicateGroup = (preset: ChatPreset) => {
    const copied: ChatPreset = {
      ...preset,
      id: generateId('preset'),
      name: `${preset.name}（副本）`,
      entries: (preset.entries || []).map((e) => ({ ...e, id: generateId('pe') })),
    };
    onChangePresets([copied, ...presets]);
    setNotice(`已复制预设组「${copied.name}」。`);
  };

  const handleDeleteGroup = (id: string) => {
    if (presets.length <= 1) return;
    const next = presets.filter((p) => p.id !== id);
    onChangePresets(next);
    if (activePresetId === id && next[0]) onSetDefaultPreset(next[0].id);
    if (activeId === id) setActiveId('');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const { preset, formatLabel } = importPresetFromJson(parsed);
      onChangePresets([preset, ...presets]);
      setActiveId(preset.id);
      setNotice(`已导入 ${formatLabel}「${preset.name}」（共 ${preset.entries?.length || 0} 条子条目）。`);
    } catch (err) {
      setNotice(`导入失败：${err instanceof Error ? err.message : '请确认文件格式正确。'}`);
    } finally {
      e.target.value = '';
    }
  };

  const addEntry = (preset: ChatPreset) => {
    const list = preset.entries || [];
    const maxOrder = list.reduce((m, e) => Math.max(m, e.order), 0);
    const created: PresetEntry = {
      id: generateId('pe'),
      name: `新条目 ${list.length + 1}`,
      role: 'system',
      content: '在此编写该条提示词内容（支持 {{user}} 与 {{char}} 宏）。',
      enabled: true,
      order: maxOrder + 10,
    };
    updatePreset(preset.id, { entries: [...list, created] });
  };

  const duplicateEntry = (preset: ChatPreset, entry: PresetEntry) => {
    const list = preset.entries || [];
    const copy: PresetEntry = {
      ...entry,
      id: generateId('pe'),
      name: `${entry.name}（副本）`,
      order: entry.order + 5,
    };
    updatePreset(preset.id, {
      entries: [...list, copy].sort((a, b) => a.order - b.order),
    });
  };

  const moveEntry = (preset: ChatPreset, entryId: string, dir: -1 | 1) => {
    const sorted = [...(preset.entries || [])].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((e) => e.id === entryId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return;
    [sorted[idx], sorted[targetIdx]] = [sorted[targetIdx], sorted[idx]];
    const reindexed = sorted.map((e, i) => ({ ...e, order: (i + 1) * 10 }));
    updatePreset(preset.id, { entries: reindexed });
  };

  // ==================== 视图一：预设组卡片总览 ====================
  if (!selected) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
            与世界书一样按「预设组 → 多条提示词条目」管理，兼容酒馆 Chat Completion 预设导入导出。
          </p>
          <div className="flex items-center gap-2">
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg border cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--fg-primary)',
              }}
            >
              <Upload size={13} />
              <span>导入预设（酒馆/夜游）</span>
            </button>
            <button
              type="button"
              onClick={handleAddGroup}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus size={14} />
              <span>新建预设组</span>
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
          {presets.map((preset) => {
            const isDefault = preset.id === activePresetId;
            const entriesCount = preset.entries?.length || 0;
            const enabledCount = (preset.entries || []).filter((e) => e.enabled).length;
            return (
              <div
                key={preset.id}
                className="group nocturne-panel rounded-xl p-5 flex flex-col justify-between gap-4"
                style={{ borderColor: isDefault ? 'var(--accent)' : 'var(--border-brass)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--brass-glow)',
                        color: 'var(--brass)',
                        border: '1px solid var(--border-brass)',
                      }}
                    >
                      <ScrollText size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                        {preset.name}
                      </h3>
                      <p className="text-[11px] font-mono-code mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                        {enabledCount}/{entriesCount} 条子条目启用
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetDefaultPreset(preset.id)}
                    className="text-[11px] shrink-0 cursor-pointer"
                    style={{ color: isDefault ? 'var(--success)' : 'var(--brass)' }}
                  >
                    {isDefault ? '全局默认' : '设为默认'}
                  </button>
                </div>

                <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--fg-secondary)' }}>
                  {preset.description || '点击进入编辑该预设组内的核心设定与多条提示词条目。'}
                </p>

                <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-brass)' }}>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDuplicateGroup(preset)}
                      title="复制预设组"
                      className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadJsonFile(
                          `tavern-preset-${preset.name}.json`,
                          exportPresetToTavern(preset)
                        );
                        setNotice(`已导出酒馆格式预设「${preset.name}」。`);
                      }}
                      title="导出酒馆预设 JSON"
                      className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                    >
                      <Download size={12} />
                      <span>酒馆</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadJsonFile(`nocturne-preset-${preset.name}.json`, preset);
                        setNotice(`已导出夜游预设「${preset.name}」。`);
                      }}
                      title="导出夜游原生预设 JSON"
                      className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                    >
                      <Download size={12} />
                      <span>夜游</span>
                    </button>
                    {presets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(preset.id)}
                        title="删除预设组"
                        className="p-1.5 rounded cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveId(preset.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--brass)' }}
                  >
                    <span>打开条目</span>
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

  // ==================== 视图二：预设组详情（主字段 + 条目列表） ====================
  const sortedEntries = [...(selected.entries || [])].sort((a, b) => a.order - b.order);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveId('')}
          className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
          style={{ color: 'var(--brass)' }}
        >
          <ArrowLeft size={14} />
          <span>返回预设组列表</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDuplicateGroup(selected)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
          >
            <Copy size={12} />
            <span>复制此组</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadJsonFile(
                `tavern-preset-${selected.name}.json`,
                exportPresetToTavern(selected)
              )
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
          >
            <Download size={12} />
            <span>导出酒馆 JSON</span>
          </button>
          <button
            type="button"
            onClick={() => addEntry(selected)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={13} />
            <span>新增条目</span>
          </button>
        </div>
      </div>

      {/* 基础说明 */}
      <div className="nocturne-panel rounded-xl p-5 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
              预设组名称
            </label>
            <input
              type="text"
              value={selected.name}
              onChange={(e) => updatePreset(selected.id, { name: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
              简介备注
            </label>
            <input
              type="text"
              value={selected.description}
              onChange={(e) => updatePreset(selected.id, { description: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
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
            主系统提示词
          </label>
          <textarea
            rows={2}
            value={selected.systemPrompt}
            onChange={(e) => updatePreset(selected.id, { systemPrompt: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
              文风与情绪指导
            </label>
            <textarea
              rows={2}
              value={selected.styleGuide}
              onChange={(e) => updatePreset(selected.id, { styleGuide: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
              HTML / SVG 标签输出协议
            </label>
            <textarea
              rows={2}
              value={selected.formatGuide}
              onChange={(e) => updatePreset(selected.id, { formatGuide: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>
        </div>
      </div>

      {/* 子条目列表 */}
      <div className="flex flex-col gap-3">
        <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
          组内提示词条目（{sortedEntries.length}）
        </h3>
        {sortedEntries.length === 0 ? (
          <div className="nocturne-panel rounded-xl p-8 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
            暂无附加条目，点击上方「新增条目」添加可独立开关、复制、排序的提示词块。
          </div>
        ) : (
          sortedEntries.map((entry, idx) => {
            const patchEntry = (patch: Partial<PresetEntry>) =>
              updatePreset(selected.id, {
                entries: (selected.entries || []).map((e) =>
                  e.id === entry.id ? { ...e, ...patch } : e
                ),
              });
            return (
              <div
                key={entry.id}
                className="nocturne-panel rounded-xl p-4 flex flex-col gap-2.5"
                style={{ opacity: entry.enabled ? 1 : 0.68 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <input
                      type="checkbox"
                      checked={entry.enabled}
                      onChange={(e) => patchEntry({ enabled: e.target.checked })}
                      className="accent-[#c9a26b] w-4 h-4"
                    />
                    <input
                      type="text"
                      value={entry.name}
                      onChange={(e) => patchEntry({ name: e.target.value })}
                      className="font-display text-sm font-semibold bg-transparent outline-none flex-1"
                      style={{ color: 'var(--fg-primary)' }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={entry.role}
                      onChange={(e) =>
                        patchEntry({ role: e.target.value as PresetEntry['role'] })
                      }
                      className="px-2 py-1 text-[11px] rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    >
                      <option value="system">System</option>
                      <option value="user">User</option>
                      <option value="assistant">Assistant</option>
                    </select>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveEntry(selected, entry.id, -1)}
                      className="p-1 cursor-pointer disabled:opacity-30"
                      style={{ color: 'var(--fg-secondary)' }}
                      title="上移"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedEntries.length - 1}
                      onClick={() => moveEntry(selected, entry.id, 1)}
                      className="p-1 cursor-pointer disabled:opacity-30"
                      style={{ color: 'var(--fg-secondary)' }}
                      title="下移"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateEntry(selected, entry)}
                      className="p-1 cursor-pointer"
                      style={{ color: 'var(--brass)' }}
                      title="复制条目"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePreset(selected.id, {
                          entries: (selected.entries || []).filter((e) => e.id !== entry.id),
                        })
                      }
                      className="p-1 cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                      title="删除条目"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={entry.content}
                  onChange={(e) => patchEntry({ content: e.target.value })}
                  className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
