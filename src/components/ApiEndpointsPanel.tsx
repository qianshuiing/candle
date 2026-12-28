import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSignature,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Plus,
  RefreshCw,
  Save,
  Server,
  SlidersHorizontal,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ApiConnectionMode,
  ApiEndpointFormat,
  ApiEndpointProfile,
  ApiPurpose,
  ApiPurposeBinding,
  ModelConfig,
  UserProfile,
} from '../types/nocturne';
import {
  buildApiUrl,
  countAuthTokens,
  formatClientFetchError,
  readApiErrorMessage,
  sanitizeAuthToken,
  sanitizeRelayBaseUrl,
} from '../utils/apiClient';
import { testCustomEndpoint } from '../utils/directRelay';
import { generateId } from '../utils/storage';

const FORMAT_LABEL: Record<ApiEndpointFormat, string> = {
  auto: '自动识别',
  openai: 'OpenAI 兼容',
  anthropic: 'Anthropic (Claude)',
  'gemini-native': 'Gemini 原生',
};

const CONN_MODE_LABEL: Record<ApiConnectionMode, string> = {
  auto: '自动切换（推荐 · 代理受限改走直连）',
  proxy: '仅服务端代理',
  direct: '仅手机端直连',
};

const PURPOSE_META: Array<{
  id: ApiPurpose;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { id: 'chat', label: '聊天 API', desc: '主对话流式回复与扮演', icon: <MessageSquare size={17} /> },
  { id: 'image', label: '生图 API', desc: '角色立绘与场景配图通道', icon: <ImageIcon size={17} /> },
  { id: 'voice', label: '语音 API', desc: '角色台词朗读与 TTS 通道', icon: <Mic size={17} /> },
  { id: 'memory', label: '记忆总结 API', desc: '长期记忆压缩与剧情提炼', icon: <Brain size={17} /> },
];

const THINKING_LABEL: Record<ModelConfig['thinkingLevel'], string> = {
  minimal: '极简',
  low: '轻量',
  medium: '适中',
  high: '深入',
};

type ApiSubView =
  | { kind: 'hub' }
  | { kind: 'purpose'; purpose: ApiPurpose }
  | { kind: 'endpoint'; endpointId: string }
  | { kind: 'params' }
  | { kind: 'profile' };

interface ApiEndpointsPanelProps {
  endpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  profile: UserProfile;
  onChangeEndpoints: (endpoints: ApiEndpointProfile[]) => void;
  onChangeModelConfig: (patch: Partial<ModelConfig>) => void;
  onReplaySplash: () => void;
}

export function ApiEndpointsPanel({
  endpoints,
  modelConfig,
  profile,
  onChangeEndpoints,
  onChangeModelConfig,
  onReplaySplash,
}: ApiEndpointsPanelProps) {
  const [view, setView] = useState<ApiSubView>({ kind: 'hub' });
  const [health, setHealth] = useState<{
    checking: boolean;
    ok: boolean;
    configured: boolean;
    isStatic: boolean;
  }>({
    checking: false,
    ok: false,
    configured: false,
    isStatic: false,
  });
  const [testingId, setTestingId] = useState<string | null>(null);
  const [newModelInput, setNewModelInput] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [showToken, setShowToken] = useState(false);

  useEffect(() => {
    let alive = true;
    setHealth((h) => ({ ...h, checking: true }));
    fetch(buildApiUrl('/api/health'), { headers: { Accept: 'application/json' } })
      .then(async (r) => {
        const ct = (r.headers.get('content-type') || '').toLowerCase();
        if (!r.ok || !ct.includes('application/json')) {
          if (!alive) return;
          setHealth({ checking: false, ok: false, configured: false, isStatic: true });
          return;
        }
        const data = (await r.json().catch(() => ({}))) as { ok?: boolean; configured?: boolean };
        if (!alive) return;
        setHealth({
          checking: false,
          ok: Boolean(data.ok),
          configured: Boolean(data.configured),
          isStatic: !data.ok,
        });
      })
      .catch(() => {
        if (!alive) return;
        setHealth({ checking: false, ok: false, configured: false, isStatic: true });
      });
    return () => {
      alive = false;
    };
  }, []);

  const currentBindings: Record<ApiPurpose, ApiPurposeBinding> = {
    chat: modelConfig.apiBindings?.chat?.endpointId
      ? modelConfig.apiBindings.chat
      : { endpointId: modelConfig.activeEndpointId, modelId: modelConfig.activeModelId },
    image: modelConfig.apiBindings?.image || { endpointId: '', modelId: '' },
    voice: modelConfig.apiBindings?.voice || { endpointId: '', modelId: '' },
    memory: modelConfig.apiBindings?.memory?.endpointId
      ? modelConfig.apiBindings.memory
      : {
          endpointId:
            endpoints.find((e) => e.providerType === 'builtin-gemini')?.id || endpoints[0]?.id || '',
          modelId: 'gemini-3.5-flash-lite',
        },
  };

  const updatePurposeBinding = (purpose: ApiPurpose, patch: Partial<ApiPurposeBinding>) => {
    const nextBinding: ApiPurposeBinding = { ...currentBindings[purpose], ...patch };
    const nextBindings: Record<ApiPurpose, ApiPurposeBinding> = {
      ...currentBindings,
      [purpose]: nextBinding,
    };
    const configPatch: Partial<ModelConfig> = { apiBindings: nextBindings };
    if (purpose === 'chat') {
      configPatch.activeEndpointId = nextBinding.endpointId;
      configPatch.activeModelId = nextBinding.modelId;
      if (nextBinding.modelId === 'gemini-helium' || nextBinding.modelId === 'gemini-3.5-flash-lite') {
        configPatch.model = nextBinding.modelId;
      }
    }
    onChangeModelConfig(configPatch);
  };

  const updateEndpoint = (id: string, patch: Partial<ApiEndpointProfile>) => {
    onChangeEndpoints(endpoints.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const toggleEndpointPurpose = (ep: ApiEndpointProfile, purpose: ApiPurpose) => {
    const curr = Array.isArray(ep.purposes) ? ep.purposes : [];
    const next = curr.includes(purpose) ? curr.filter((p) => p !== purpose) : [...curr, purpose];
    updateEndpoint(ep.id, { purposes: next });
  };

  const handleAddEndpoint = () => {
    const newProfile: ApiEndpointProfile = {
      id: generateId('ep'),
      name: `自定义地址 ${endpoints.length}`,
      providerType: 'openai-compatible',
      apiFormat: 'auto',
      connectionMode: 'auto',
      baseUrl: 'https://api.openai.com/v1',
      authToken: '',
      models: [],
      favoriteModels: [],
      antiBlankRetry: true,
      enablePromptCache: true,
    };
    onChangeEndpoints([...endpoints, newProfile]);
    setSaveNotice('已新建地址草稿，填写地址与模型后点击「保存并测试」。');
    setView({ kind: 'endpoint', endpointId: newProfile.id });
  };

  const handleDeleteEndpoint = (id: string) => {
    const target = endpoints.find((e) => e.id === id);
    if (!target || target.providerType === 'builtin-gemini') return;
    const next = endpoints.filter((e) => e.id !== id);
    onChangeEndpoints(next);
    if (modelConfig.activeEndpointId === id) {
      const builtin = next.find((e) => e.providerType === 'builtin-gemini') || next[0];
      if (builtin) {
        onChangeModelConfig({
          activeEndpointId: builtin.id,
          activeModelId: builtin.favoriteModels[0] || builtin.models[0] || 'gemini-helium',
        });
      }
    }
    setSaveNotice(`已删除接口地址「${target.name}」。`);
    setView({ kind: 'hub' });
  };

  const handleTestEndpoint = async (ep: ApiEndpointProfile, probeModelId?: string) => {
    setTestingId(ep.id);
    setSaveNotice('');
    try {
      if (ep.providerType === 'builtin-gemini') {
        const healthUrl = buildApiUrl('/api/health');
        const res = await fetch(healthUrl, { headers: { Accept: 'application/json' } });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !ct.includes('application/json')) {
          const errMsg = !ct.includes('application/json')
            ? '当前为纯静态部署（如 Netlify 静态上传），内置官方通道需服务端支持；请使用下方自定义接口并保持「自动切换 / 手机端直连」。'
            : await readApiErrorMessage(res, `检测失败（${res.status}）`, '/api/health');
          updateEndpoint(ep.id, {
            lastTestedAt: new Date().toISOString(),
            lastTestOk: false,
            lastTestMessage: errMsg,
          });
          setSaveNotice(errMsg);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; configured?: boolean };
        const ok = Boolean(data.ok && data.configured);
        updateEndpoint(ep.id, {
          lastTestedAt: new Date().toISOString(),
          lastTestOk: ok,
          lastTestMessage: ok ? '官方代理连接正常，随时可用。' : '未检测到服务端 GEMINI_API_KEY。',
        });
        setSaveNotice(ok ? '已保存并验证官方代理可用。' : '官方代理尚未配置密钥，请检查 Settings > Secrets。');
        return;
      }

      const cleanedUrl = sanitizeRelayBaseUrl(ep.baseUrl);
      const cleanedToken = sanitizeAuthToken(ep.authToken);
      if (cleanedUrl !== ep.baseUrl || cleanedToken !== ep.authToken) {
        updateEndpoint(ep.id, {
          baseUrl: cleanedUrl || ep.baseUrl,
          authToken: cleanedToken,
        });
      }

      const data = await testCustomEndpoint(
        {
          ...ep,
          baseUrl: cleanedUrl || ep.baseUrl,
          authToken: cleanedToken,
        },
        probeModelId
      );
      if (!data.ok) {
        const errMsg = data.error || '测试失败，请检查地址与密钥。';
        updateEndpoint(ep.id, {
          lastTestedAt: new Date().toISOString(),
          lastTestOk: false,
          lastTestMessage: errMsg,
        });
        setSaveNotice(errMsg);
        return;
      }

      const mergedModels = Array.from(
        new Set([...(Array.isArray(data.models) ? data.models : []), ...ep.models])
      );
      updateEndpoint(ep.id, {
        ...(data.resolvedBaseUrl ? { baseUrl: data.resolvedBaseUrl } : cleanedUrl ? { baseUrl: cleanedUrl } : {}),
        ...(cleanedToken !== ep.authToken ? { authToken: cleanedToken } : {}),
        models: mergedModels,
        lastTestedAt: new Date().toISOString(),
        lastTestOk: true,
        lastTestMessage: data.message || '连接成功。',
      });
      setSaveNotice(data.message || '地址已保存并测试成功。');
    } catch (err) {
      const errMsg = formatClientFetchError(err, '连接测试');
      updateEndpoint(ep.id, {
        lastTestedAt: new Date().toISOString(),
        lastTestOk: false,
        lastTestMessage: errMsg,
      });
      setSaveNotice(errMsg);
    } finally {
      setTestingId(null);
    }
  };

  const handleToggleFavorite = (ep: ApiEndpointProfile, modelId: string) => {
    const exists = ep.favoriteModels.includes(modelId);
    const nextFavs = exists
      ? ep.favoriteModels.filter((m) => m !== modelId)
      : [...ep.favoriteModels, modelId];
    updateEndpoint(ep.id, { favoriteModels: nextFavs });
  };

  const handleAddManualModel = (ep: ApiEndpointProfile) => {
    const id = newModelInput.trim();
    if (!id) return;
    const nextModels = ep.models.includes(id) ? ep.models : [...ep.models, id];
    const nextFavs = ep.favoriteModels.includes(id) ? ep.favoriteModels : [...ep.favoriteModels, id];
    updateEndpoint(ep.id, { models: nextModels, favoriteModels: nextFavs });
    setNewModelInput('');
  };

  const activeEndpoint =
    view.kind === 'endpoint' ? endpoints.find((e) => e.id === view.endpointId) || null : null;

  const NoticeBanner = saveNotice ? (
    <div
      className="px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-brass)',
        color: 'var(--fg-secondary)',
      }}
    >
      <span>{saveNotice}</span>
      <button
        type="button"
        onClick={() => setSaveNotice('')}
        className="underline cursor-pointer shrink-0"
        style={{ color: 'var(--brass)' }}
      >
        关闭
      </button>
    </div>
  ) : null;

  const BackToHubBar = ({ title, desc }: { title: string; desc: string }) => (
    <div
      className="flex flex-col gap-1 pb-4 border-b"
      style={{ borderColor: 'var(--border-brass)' }}
    >
      <button
        type="button"
        onClick={() => {
          setSaveNotice('');
          setView({ kind: 'hub' });
        }}
        className="self-start inline-flex items-center gap-1.5 text-xs mb-1 hover:opacity-80 cursor-pointer"
        style={{ color: 'var(--brass)' }}
      >
        <ArrowLeft size={14} />
        <span>返回 API 总览</span>
      </button>
      <h2 className="font-display text-lg sm:text-xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
        {title}
      </h2>
      <p className="text-xs sm:text-sm" style={{ color: 'var(--fg-secondary)' }}>
        {desc}
      </p>
    </div>
  );

  // ============ 卡片总览首页（点击任意卡片进入独立配置页） ============
  if (view.kind === 'hub') {
    return (
      <div className="flex flex-col gap-7 animate-fade-rise">
        {NoticeBanner}

        {/* 区域一：四类用途 API 分配卡片 */}
        <section className="flex flex-col gap-3.5">
          <div>
            <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
              API 用途分配
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
              点击对应卡片进入独立页面，为聊天、生图、语音和记忆总结分别绑定接口与模型。
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PURPOSE_META.map((meta) => {
              const binding = currentBindings[meta.id];
              const boundEp = endpoints.find((e) => e.id === binding.endpointId);
              return (
                <button
                  key={meta.id}
                  type="button"
                  onClick={() => {
                    setSaveNotice('');
                    setView({ kind: 'purpose', purpose: meta.id });
                  }}
                  className="group nocturne-panel nocturne-feature-card rounded-xl p-5 text-left flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className="nocturne-feature-card-icon w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--brass-glow)',
                        color: 'var(--brass)',
                        borderColor: 'var(--border-brass)',
                      }}
                    >
                      {meta.icon}
                    </span>
                    <ArrowRight
                      size={15}
                      style={{ color: 'var(--brass)' }}
                      className="transition-transform group-hover:translate-x-1 shrink-0 mt-1"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="font-display text-sm font-semibold"
                      style={{ color: 'var(--fg-primary)' }}
                    >
                      {meta.label}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--fg-secondary)' }}>
                      {meta.desc}
                    </p>
                    <p
                      className="text-[11px] font-mono-code truncate mt-2.5 pt-2 border-t"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                    >
                      {boundEp
                        ? `${boundEp.name}${binding.modelId ? ` · ${binding.modelId}` : ''}`
                        : '暂未绑定接口'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 区域二：已保存的接口地址卡片 */}
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                接口地址分组（{endpoints.length}）
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                点击地址卡片进入独立详情页，编辑地址、测试连通性与收藏模型。
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddEndpoint}
              className="nocturne-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border shrink-0 cursor-pointer hover:opacity-90"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--brass-glow)',
                color: 'var(--brass)',
              }}
            >
              <Plus size={14} />
              <span>新增地址</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {endpoints.map((ep) => {
              const isCurrentChat = modelConfig.activeEndpointId === ep.id;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => {
                    setSaveNotice('');
                    setView({ kind: 'endpoint', endpointId: ep.id });
                  }}
                  className="group nocturne-panel rounded-xl p-5 text-left flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--brass)',
                        borderColor: 'var(--border-brass)',
                      }}
                    >
                      <Server size={16} />
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ep.lastTestOk === true && (
                        <CheckCircle2 size={15} style={{ color: 'var(--success)' }} />
                      )}
                      {ep.lastTestOk === false && (
                        <XCircle size={15} style={{ color: 'var(--danger)' }} />
                      )}
                      <ArrowRight
                        size={15}
                        style={{ color: 'var(--brass)' }}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="font-display text-sm font-semibold truncate"
                      style={{ color: 'var(--fg-primary)' }}
                    >
                      {ep.name}
                    </h3>
                    <p
                      className="text-[11px] font-mono-code truncate mt-1"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      {ep.providerType === 'builtin-gemini' ? '服务端托管 · Gemini' : ep.baseUrl}
                    </p>
                    <p className="text-[11px] mt-2" style={{ color: 'var(--fg-secondary)' }}>
                      收藏 {ep.favoriteModels.length} 个模型
                      {isCurrentChat ? ' · 当前聊天分组' : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 区域三：回复参数与署名档案卡片 */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
            通用偏好与档案
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                setSaveNotice('');
                setView({ kind: 'params' });
              }}
              className="group nocturne-panel rounded-xl p-5 text-left flex items-center justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--brass)',
                    borderColor: 'var(--border-brass)',
                  }}
                >
                  <SlidersHorizontal size={17} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                    回复节奏与思考偏好
                  </h3>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--fg-secondary)' }}>
                    思考深度：{THINKING_LABEL[modelConfig.thinkingLevel]} ·{' '}
                    {modelConfig.streamEnabled ? '流式输出' : '整段输出'}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={15}
                style={{ color: 'var(--brass)' }}
                className="transition-transform group-hover:translate-x-1 shrink-0"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setSaveNotice('');
                setView({ kind: 'profile' });
              }}
              className="group nocturne-panel rounded-xl p-5 text-left flex items-center justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--brass)',
                    borderColor: 'var(--border-brass)',
                  }}
                >
                  <FileSignature size={17} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                    入夜署名档案
                  </h3>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--fg-secondary)' }}>
                    当前署名：{profile.signatureName}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={15}
                style={{ color: 'var(--brass)' }}
                className="transition-transform group-hover:translate-x-1 shrink-0"
              />
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ============ 独立子页 1：某类 API 用途分配 ============
  if (view.kind === 'purpose') {
    const meta = PURPOSE_META.find((m) => m.id === view.purpose) || PURPOSE_META[0];
    const binding = currentBindings[meta.id];
    const boundEp = endpoints.find((e) => e.id === binding.endpointId);
    const suggestedModels = boundEp
      ? Array.from(new Set([...boundEp.favoriteModels, ...boundEp.models]))
      : [];

    return (
      <div className="flex flex-col gap-5 animate-fade-rise max-w-2xl">
        <BackToHubBar title={meta.label} desc={meta.desc} />
        {NoticeBanner}

        <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
              绑定接口地址分组
            </label>
            <select
              value={binding.endpointId}
              onChange={(e) => {
                const nextEpId = e.target.value;
                const nextEp = endpoints.find((item) => item.id === nextEpId);
                const fallbackModel = nextEp?.favoriteModels[0] || nextEp?.models[0] || '';
                updatePurposeBinding(meta.id, {
                  endpointId: nextEpId,
                  modelId: nextEpId ? fallbackModel : '',
                });
              }}
              className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            >
              {(meta.id === 'image' || meta.id === 'voice') && (
                <option value="">暂不绑定（待启用）</option>
              )}
              {endpoints.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.name}
                </option>
              ))}
            </select>
          </div>

          {binding.endpointId && (
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                使用模型名称
              </label>
              <input
                type="text"
                list={`models-${meta.id}`}
                value={binding.modelId}
                onChange={(e) => updatePurposeBinding(meta.id, { modelId: e.target.value })}
                placeholder={
                  meta.id === 'image'
                    ? '如 dall-e-3 / flux'
                    : meta.id === 'voice'
                    ? '如 tts-1'
                    : '选择或输入模型名'
                }
                className="w-full px-3 py-2.5 text-sm font-mono-code rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
              <datalist id={`models-${meta.id}`}>
                {suggestedModels.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>

              {suggestedModels.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {suggestedModels.slice(0, 12).map((m) => {
                    const selectedModel = binding.modelId === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updatePurposeBinding(meta.id, { modelId: m })}
                        className="px-2.5 py-1 text-[11px] font-mono-code rounded-md border cursor-pointer"
                        style={{
                          borderColor: selectedModel ? 'var(--accent)' : 'var(--border-brass)',
                          backgroundColor: selectedModel ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                          color: selectedModel ? 'var(--brass)' : 'var(--fg-secondary)',
                        }}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {boundEp && (
            <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-brass)' }}>
              <span className="text-xs truncate" style={{ color: 'var(--fg-muted)' }}>
                当前来源：{boundEp.name}
              </span>
              <button
                type="button"
                onClick={() => setView({ kind: 'endpoint', endpointId: boundEp.id })}
                className="inline-flex items-center gap-1 text-xs cursor-pointer shrink-0"
                style={{ color: 'var(--brass)' }}
              >
                <span>编辑此地址详情</span>
                <ArrowRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============ 独立子页 2：某个接口地址详情 ============
  if (view.kind === 'endpoint' && activeEndpoint) {
    return (
      <div className="flex flex-col gap-5 animate-fade-rise">
        <BackToHubBar
          title={activeEndpoint.name}
          desc={
            activeEndpoint.providerType === 'builtin-gemini'
              ? '平台服务端托管的 Gemini 官方代理通道'
              : activeEndpoint.baseUrl || '自定义 OpenAI 兼容接口地址'
          }
        />
        {NoticeBanner}

        <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-5">
          <div
            className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
            style={{ borderColor: 'var(--border-brass)' }}
          >
            <div className="flex items-center gap-2">
              <Server size={16} style={{ color: 'var(--brass)' }} />
              <span className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                连接配置与状态
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeEndpoint.providerType !== 'builtin-gemini' &&
                (activeEndpoint.favoriteModels[0] || activeEndpoint.models[0]) && (
                  <button
                    type="button"
                    disabled={testingId === activeEndpoint.id}
                    onClick={() =>
                      void handleTestEndpoint(
                        activeEndpoint,
                        (modelConfig.activeEndpointId === activeEndpoint.id
                          ? modelConfig.activeModelId
                          : '') ||
                          activeEndpoint.favoriteModels[0] ||
                          activeEndpoint.models[0]
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer disabled:opacity-60"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--brass)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                    title="额外发送一条极短消息验证实际对话通道与缓存命中"
                  >
                    <span>对话探针</span>
                  </button>
                )}
              <button
                type="button"
                disabled={testingId === activeEndpoint.id}
                onClick={() => void handleTestEndpoint(activeEndpoint)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <RefreshCw
                  size={13}
                  className={testingId === activeEndpoint.id ? 'animate-spin' : ''}
                />
                <span>{testingId === activeEndpoint.id ? '测试中…' : '保存并测试'}</span>
              </button>
              {activeEndpoint.providerType !== 'builtin-gemini' && (
                <button
                  type="button"
                  onClick={() => handleDeleteEndpoint(activeEndpoint.id)}
                  className="p-2 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                  title="删除此地址"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {activeEndpoint.providerType === 'builtin-gemini' ? (
            <div
              className="p-4 rounded-lg border"
              style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                  官方代理连接状态
                </span>
                <span
                  className="text-xs font-mono-code"
                  style={{
                    color: health.checking
                      ? 'var(--fg-muted)'
                      : health.ok && health.configured
                      ? 'var(--success)'
                      : 'var(--danger)',
                  }}
                >
                  {health.checking ? '检测中' : health.ok && health.configured ? '已就绪' : '未检测到密钥'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                此分组通过平台服务端自动注入与保护 Gemini 密钥，无需手动填写令牌。你可以直接在下方星标收藏常用模型，或在聊天输入框上方快速切换。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                    分组名称
                  </label>
                  <input
                    type="text"
                    value={activeEndpoint.name}
                    onChange={(e) => updateEndpoint(activeEndpoint.id, { name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                    接口协议类型
                  </label>
                  <select
                    value={activeEndpoint.apiFormat || 'auto'}
                    onChange={(e) =>
                      updateEndpoint(activeEndpoint.id, {
                        apiFormat: e.target.value as ApiEndpointFormat,
                      })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  >
                    {(Object.keys(FORMAT_LABEL) as ApiEndpointFormat[]).map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {FORMAT_LABEL[fmt]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  连接通道（手机端如遇代理拦截或无法连接，可保持「自动切换」或切换「仅手机端直连」）
                </label>
                <select
                  value={activeEndpoint.connectionMode || 'auto'}
                  onChange={(e) =>
                    updateEndpoint(activeEndpoint.id, {
                      connectionMode: e.target.value as ApiConnectionMode,
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  {(Object.keys(CONN_MODE_LABEL) as ApiConnectionMode[]).map((cm) => (
                    <option key={cm} value={cm}>
                      {CONN_MODE_LABEL[cm]}
                    </option>
                  ))}
                </select>
                {health.isStatic && (
                  <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--brass)' }}>
                    检测到当前为纯静态托管环境（如 Netlify 静态上传），自动模式会直接从手机/浏览器直连你的接口；若中转站无跨域允许，可用 Git 方式重新部署以启用内置 Netlify Functions 代理。
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  接口地址（支持 OpenAI 兼容 / Anthropic / Gemini 原生，自动适配路径）
                </label>
                <input
                  type="text"
                  inputMode="url"
                  value={activeEndpoint.baseUrl}
                  onChange={(e) => updateEndpoint(activeEndpoint.id, { baseUrl: e.target.value })}
                  onBlur={() => {
                    const cleaned = sanitizeRelayBaseUrl(activeEndpoint.baseUrl);
                    if (cleaned && cleaned !== activeEndpoint.baseUrl) {
                      updateEndpoint(activeEndpoint.id, { baseUrl: cleaned });
                    }
                  }}
                  placeholder="https://api.example.com/v1"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full px-3 py-2 text-sm font-mono-code rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  支持直接粘贴 OneAPI / NewAPI、Claude 或 Gemini 中转地址（自动去除多余斜杠、接口后缀与重复的 Bearer 前缀）。
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs" style={{ color: 'var(--fg-secondary)' }}>
                    访问令牌（API Key，支持换行或逗号分隔多个备用 Key 自动轮询）
                  </label>
                  {countAuthTokens(activeEndpoint.authToken) > 1 && (
                    <span className="text-[11px] font-mono-code shrink-0" style={{ color: 'var(--brass)' }}>
                      已载入 {countAuthTokens(activeEndpoint.authToken)} 个 Key
                    </span>
                  )}
                </div>
                <div className="relative flex items-start">
                  {showToken ? (
                    <textarea
                      rows={Math.min(4, Math.max(2, countAuthTokens(activeEndpoint.authToken)))}
                      value={activeEndpoint.authToken}
                      onChange={(e) => updateEndpoint(activeEndpoint.id, { authToken: e.target.value })}
                      placeholder="sk-...（每行一个 Key 可在 401/429 时自动轮询切换）"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full pl-3 pr-10 py-2 text-sm font-mono-code rounded-lg border outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  ) : (
                    <input
                      type="password"
                      value={activeEndpoint.authToken}
                      onChange={(e) => updateEndpoint(activeEndpoint.id, { authToken: e.target.value })}
                      placeholder="sk-...（若需多 Key 轮询，可点右侧眼睛展开多行粘贴）"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full pl-3 pr-10 py-2 text-sm font-mono-code rounded-lg border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    aria-label={showToken ? '隐藏密钥' : '显示密钥'}
                    title={showToken ? '隐藏密钥' : '显示密钥并支持多行 Key 池'}
                    className="absolute right-2.5 top-2 p-1 cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div
                className="rounded-lg border p-3.5 flex flex-col gap-3"
                style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                  <label
                    className="inline-flex items-center gap-2 text-xs cursor-pointer"
                    style={{ color: 'var(--fg-primary)' }}
                  >
                    <input
                      type="checkbox"
                      checked={activeEndpoint.antiBlankRetry !== false}
                      onChange={(e) =>
                        updateEndpoint(activeEndpoint.id, { antiBlankRetry: e.target.checked })
                      }
                      className="accent-[#c9a26b] w-3.5 h-3.5"
                    />
                    <span>防空回自动重试（流式空回时回退非流式补全）</span>
                  </label>
                  <label
                    className="inline-flex items-center gap-2 text-xs cursor-pointer"
                    style={{ color: 'var(--fg-primary)' }}
                  >
                    <input
                      type="checkbox"
                      checked={activeEndpoint.enablePromptCache !== false}
                      onChange={(e) =>
                        updateEndpoint(activeEndpoint.id, { enablePromptCache: e.target.checked })
                      }
                      className="accent-[#c9a26b] w-3.5 h-3.5"
                    />
                    <span>前缀缓存省用量（Anthropic 自动标记缓存）</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                      温度 Temperature（留空则跟随中转默认，兼容推理模型）
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2}
                      step={0.05}
                      value={
                        typeof activeEndpoint.temperature === 'number'
                          ? activeEndpoint.temperature
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        updateEndpoint(activeEndpoint.id, {
                          temperature: raw === '' ? undefined : Math.min(2, Math.max(0, Number(raw))),
                        });
                      }}
                      placeholder="默认不强制传参"
                      className="w-full px-2.5 py-1.5 text-xs font-mono-code rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                      最大输出 Max Tokens（留空则使用服务端默认）
                    </label>
                    <input
                      type="number"
                      min={64}
                      max={32768}
                      step={64}
                      value={
                        typeof activeEndpoint.maxTokens === 'number'
                          ? activeEndpoint.maxTokens
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        updateEndpoint(activeEndpoint.id, {
                          maxTokens:
                            raw === '' ? undefined : Math.min(32768, Math.max(64, Math.round(Number(raw)))),
                        });
                      }}
                      placeholder="例如 4096"
                      className="w-full px-2.5 py-1.5 text-xs font-mono-code rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeEndpoint.lastTestMessage && (
            <div
              className="rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed break-words"
              style={{
                borderColor: activeEndpoint.lastTestOk
                  ? 'rgba(139, 184, 147, 0.45)'
                  : 'rgba(217, 107, 107, 0.45)',
                backgroundColor: activeEndpoint.lastTestOk
                  ? 'rgba(53, 94, 59, 0.08)'
                  : 'rgba(158, 42, 43, 0.08)',
                color: activeEndpoint.lastTestOk ? 'var(--success)' : 'var(--danger)',
              }}
            >
              最近测试：{activeEndpoint.lastTestMessage}
            </div>
          )}

          <div
            className="pt-3 border-t flex flex-wrap items-center gap-4"
            style={{ borderColor: 'var(--border-brass)' }}
          >
            <span className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
              适用用途标记：
            </span>
            {PURPOSE_META.map((meta) => {
              const checked = Array.isArray(activeEndpoint.purposes)
                ? activeEndpoint.purposes.includes(meta.id)
                : false;
              return (
                <label
                  key={meta.id}
                  className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  style={{ color: checked ? 'var(--fg-primary)' : 'var(--fg-muted)' }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEndpointPurpose(activeEndpoint, meta.id)}
                    className="accent-[#c9a26b] w-3.5 h-3.5"
                  />
                  <span>{meta.label}</span>
                </label>
              );
            })}
          </div>

          <div className="pt-3 border-t" style={{ borderColor: 'var(--border-brass)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                模型列表与星标收藏（已收藏 {activeEndpoint.favoriteModels.length} 个）
              </span>
              {activeEndpoint.providerType !== 'builtin-gemini' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newModelInput}
                    onChange={(e) => setNewModelInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddManualModel(activeEndpoint);
                      }
                    }}
                    placeholder="手动添加模型名"
                    className="px-2.5 py-1.5 text-xs font-mono-code rounded border outline-none w-44"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddManualModel(activeEndpoint)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                  >
                    <Save size={12} />
                    <span>添加</span>
                  </button>
                </div>
              )}
            </div>

            {activeEndpoint.models.length === 0 ? (
              <p className="text-xs py-3" style={{ color: 'var(--fg-muted)' }}>
                暂无模型，请点击上方「保存并测试」自动拉取，或手动输入模型名添加。
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                {activeEndpoint.models.map((modelId) => {
                  const starred = activeEndpoint.favoriteModels.includes(modelId);
                  const isActive =
                    modelConfig.activeEndpointId === activeEndpoint.id &&
                    modelConfig.activeModelId === modelId;
                  return (
                    <div
                      key={modelId}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border"
                      style={{
                        borderColor: isActive ? 'var(--accent)' : 'var(--border-brass)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onChangeModelConfig({
                            activeEndpointId: activeEndpoint.id,
                            activeModelId: modelId,
                            ...(activeEndpoint.providerType === 'builtin-gemini' &&
                            (modelId === 'gemini-helium' || modelId === 'gemini-3.5-flash-lite')
                              ? { model: modelId }
                              : {}),
                          });
                          setSaveNotice(`已切换当前聊天模型为「${modelId}」。`);
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-xs font-mono-code truncate" style={{ color: 'var(--fg-primary)' }}>
                          {modelId}
                        </p>
                        {isActive && (
                          <p className="text-[10px]" style={{ color: 'var(--success)' }}>
                            当前使用中
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(activeEndpoint, modelId)}
                        title={starred ? '取消收藏' : '收藏到聊天模型快捷选择器'}
                        className="p-1 cursor-pointer shrink-0"
                        style={{ color: starred ? 'var(--brass)' : 'var(--fg-muted)' }}
                      >
                        <Star size={14} fill={starred ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============ 独立子页 3：回复节奏与思考偏好 ============
  if (view.kind === 'params') {
    return (
      <div className="flex flex-col gap-5 animate-fade-rise max-w-2xl">
        <BackToHubBar
          title="回复节奏与思考偏好"
          desc="控制模型思考深度、流式输出方式以及默认篇幅倾向。"
        />
        <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                思考深度（Gemini 频道生效）
              </label>
              <select
                value={modelConfig.thinkingLevel}
                onChange={(e) =>
                  onChangeModelConfig({
                    thinkingLevel: e.target.value as ModelConfig['thinkingLevel'],
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              >
                <option value="minimal">极简（最快响应）</option>
                <option value="low">轻量（推荐 · 平衡速度与共情）</option>
                <option value="medium">适中（更细腻的剧情推演）</option>
                <option value="high">深入（复杂世界观与长线扮演）</option>
              </select>
            </div>
            <label
              className="inline-flex items-center gap-2 text-xs cursor-pointer sm:mt-5"
              style={{ color: 'var(--fg-primary)' }}
            >
              <input
                type="checkbox"
                checked={modelConfig.streamEnabled}
                onChange={(e) => onChangeModelConfig({ streamEnabled: e.target.checked })}
                className="accent-[#c9a26b] w-4 h-4"
              />
              <span>启用流式逐字显现回复</span>
            </label>
          </div>
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
              篇幅偏好指引
            </label>
            <textarea
              rows={3}
              value={modelConfig.responseLengthHint}
              onChange={(e) => onChangeModelConfig({ responseLengthHint: e.target.value })}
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
    );
  }

  // ============ 独立子页 4：入夜署名档案 ============
  if (view.kind === 'profile') {
    return (
      <div className="flex flex-col gap-5 animate-fade-rise max-w-xl">
        <BackToHubBar
          title="入夜署名档案"
          desc="查看你当前的入夜署名笔迹，或重新打开开屏页签写。"
        />
        <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
          {profile.signatureDataUrl && (
            <div
              className="rounded-lg p-3 border"
              style={{ backgroundColor: '#f4e8d3', borderColor: 'var(--border-brass)' }}
            >
              <img
                src={profile.signatureDataUrl}
                alt="署名"
                className="w-full h-24 object-contain"
              />
            </div>
          )}
          <p className="text-sm" style={{ color: 'var(--fg-primary)' }}>
            当前署名：{profile.signatureName}
          </p>
          <button
            type="button"
            onClick={onReplaySplash}
            className="self-start px-4 py-2 text-xs rounded-lg border cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--brass-glow)',
              color: 'var(--brass)',
            }}
          >
            重签开屏
          </button>
        </div>
      </div>
    );
  }

  // 兜底：若目标地址已被移除则返回总览
  return (
    <div className="flex flex-col gap-4">
      <BackToHubBar title="API 总览" desc="目标接口地址不存在，请返回重新选择。" />
    </div>
  );
}
