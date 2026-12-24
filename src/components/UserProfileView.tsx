import { ArrowLeft, Camera, Plus, Trash2, UserRound, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { NocturneDatabase, UserMask, UserProfile } from '../types/nocturne';
import { generateId } from '../utils/storage';

interface UserProfileViewProps {
  profile: UserProfile;
  masks: UserMask[];
  onBack: () => void;
  onUpdateDb: (updater: (prev: NocturneDatabase) => NocturneDatabase) => void;
}

export function UserProfileView({
  profile,
  masks,
  onBack,
  onUpdateDb,
}: UserProfileViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState(
    profile.avatarUrl && !profile.avatarUrl.startsWith('data:') ? profile.avatarUrl : ''
  );
  const [notice, setNotice] = useState('');
  const [avatarBroken, setAvatarBroken] = useState(false);

  const activeMask = masks.find((m) => m.id === profile.activeMaskId) || masks[0];
  const displayName = activeMask?.callName || profile.signatureName || '夜游者';

  const handleUploadAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('请选择图片文件（PNG / JPG / WebP）。');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      // 轻度压缩大图片，避免存档过大
      const img = new Image();
      img.onload = () => {
        const maxDim = 280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onUpdateDb((prev) => ({
            ...prev,
            profile: { ...prev.profile, avatarUrl: dataUrl },
          }));
          setAvatarBroken(false);
          setNotice('已更新用户头像。');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/webp', 0.86);
        onUpdateDb((prev) => ({
          ...prev,
          profile: { ...prev.profile, avatarUrl: compressed },
        }));
        setAvatarUrlInput('');
        setAvatarBroken(false);
        setNotice('已上传并更新用户头像。');
      };
      img.onerror = () => {
        setNotice('图片解析失败，请更换其他图片。');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyAvatarUrl = () => {
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) {
      onUpdateDb((prev) => ({
        ...prev,
        profile: { ...prev.profile, avatarUrl: '' },
      }));
      setAvatarBroken(false);
      setNotice('已恢复默认文字头像。');
      return;
    }
    onUpdateDb((prev) => ({
      ...prev,
      profile: { ...prev.profile, avatarUrl: trimmed },
    }));
    setAvatarBroken(false);
    setNotice('已应用头像链接。');
  };

  const handleAddMask = () => {
    const mask: UserMask = {
      id: generateId('mask'),
      name: '新设定面具',
      callName: displayName || '旅人',
      identity: '在此填写该面具下的身份背景与性格特征。',
      preferences: '偏好温柔自然的交流方式。',
      boundaries: '',
    };
    onUpdateDb((prev) => ({ ...prev, masks: [...prev.masks, mask] }));
    setNotice('已新建 User 设定面具。');
  };

  return (
    <div className="w-full max-w-[1060px] mx-auto px-4 sm:px-6 py-7 sm:py-10 animate-fade-rise">
      {/* 页头 */}
      <div className="mb-6 sm:mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs mb-2 hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--brass)' }}
        >
          <ArrowLeft size={14} />
          <span>返回资料库</span>
        </button>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
          用户档案与面具设定
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
          管理侧边栏头像、署名与多套 User 身份面具（支持与各角色分支存档独立绑定）
        </p>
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
            className="underline cursor-pointer shrink-0"
            style={{ color: 'var(--brass)' }}
          >
            关闭
          </button>
        </div>
      )}

      {/* 个人头像与署名卡片 */}
      <div className="nocturne-panel nocturne-card rounded-2xl p-5 sm:p-6 mb-7 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="relative shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUploadAvatar}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="点击上传自定义头像"
            className="relative w-20 h-20 rounded-full border-2 overflow-hidden flex items-center justify-center cursor-pointer group"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            {profile.avatarUrl && !avatarBroken ? (
              <img
                src={profile.avatarUrl}
                alt="用户头像"
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-semibold" style={{ color: 'var(--brass)' }}>
                {displayName.slice(0, 1)}
              </span>
            )}
            <span
              className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ backgroundColor: 'rgba(10, 6, 12, 0.58)', color: '#fff' }}
            >
              <Camera size={18} />
            </span>
          </button>
        </div>

        <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              <span>默认署名 / 昵称</span>
              <input
                type="text"
                value={profile.signatureName}
                onChange={(e) =>
                  onUpdateDb((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, signatureName: e.target.value },
                  }))
                }
                placeholder="例如：夜游者"
                className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </label>

            <div className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              <span>头像图片链接（可选，或点击左侧头像本地上传）</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleApplyAvatarUrl}
                  className="nocturne-btn px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--brass)',
                  }}
                >
                  应用
                </button>
                {profile.avatarUrl && (
                  <button
                    type="button"
                    title="移除头像"
                    onClick={() => {
                      onUpdateDb((prev) => ({
                        ...prev,
                        profile: { ...prev.profile, avatarUrl: '' },
                      }));
                      setAvatarUrlInput('');
                      setAvatarBroken(false);
                      setNotice('已清除自定义头像。');
                    }}
                    className="p-1.5 rounded-lg border cursor-pointer shrink-0"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-muted)',
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--brass)' }}>
              <UserRound size={12} />
              <span>当前默认面具：{activeMask?.name || '未设置'}</span>
            </span>
            <span>·</span>
            <span>共 {masks.length} 套面具</span>
          </div>
        </div>
      </div>

      {/* User 面具设定 */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--fg-primary)' }}>
            User 设定面具
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
            创建与切换多套用户身份、称呼、偏好与边界
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddMask}
          className="nocturne-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer shrink-0"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} />
          <span>新建面具</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {masks.map((mask) => {
          const isActive = mask.id === profile.activeMaskId;
          const patchMask = (patch: Partial<UserMask>) =>
            onUpdateDb((prev) => ({
              ...prev,
              masks: prev.masks.map((m) => (m.id === mask.id ? { ...m, ...patch } : m)),
            }));

          return (
            <div
              key={mask.id}
              className="nocturne-panel nocturne-card rounded-xl p-5 flex flex-col gap-3"
              style={{ borderColor: isActive ? 'var(--accent)' : 'var(--border-brass)' }}
            >
              <div
                className="flex items-center justify-between gap-2 pb-2 border-b"
                style={{ borderColor: 'var(--border-brass)' }}
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDb((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, activeMaskId: mask.id },
                    }))
                  }
                  className="text-xs font-medium cursor-pointer"
                  style={{ color: isActive ? 'var(--success)' : 'var(--brass)' }}
                >
                  {isActive ? '当前全局默认' : '设为全局默认'}
                </button>
                {masks.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDb((prev) => {
                        const nextMasks = prev.masks.filter((m) => m.id !== mask.id);
                        return {
                          ...prev,
                          masks: nextMasks,
                          profile: {
                            ...prev.profile,
                            activeMaskId:
                              prev.profile.activeMaskId === mask.id
                                ? nextMasks[0]?.id || ''
                                : prev.profile.activeMaskId,
                          },
                        };
                      })
                    }
                    className="p-1 cursor-pointer"
                    style={{ color: 'var(--danger)' }}
                    title="删除此面具"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                    面具名称
                  </label>
                  <input
                    type="text"
                    value={mask.name}
                    onChange={(e) => patchMask({ name: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                    希望被称呼为
                  </label>
                  <input
                    type="text"
                    value={mask.callName}
                    onChange={(e) => patchMask({ callName: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none"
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
                  身份与性格设定
                </label>
                <textarea
                  rows={2}
                  value={mask.identity}
                  onChange={(e) => patchMask({ identity: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                  聊天偏好
                </label>
                <textarea
                  rows={2}
                  value={mask.preferences}
                  onChange={(e) => patchMask({ preferences: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                  交流边界 / 忌讳
                </label>
                <input
                  type="text"
                  value={mask.boundaries}
                  onChange={(e) => patchMask({ boundaries: e.target.value })}
                  placeholder="可选"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none"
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
