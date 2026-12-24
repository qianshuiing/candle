/**
 * 复古开屏拟真音效引擎（纯 Web Audio API 实时合成，零网络延迟）
 * - 羽毛笔在厚牛皮纸上摩擦的沙沙声（随笔尖瞬时速度动态调节频率与音量）
 * - 墨迹淡入时的轻微收笔纸风声
 * - 红色火漆印章落印桌面时的厚重闷响
 */

export interface QuillAudioController {
  update: (speed: number, progress: number) => void;
  stop: () => void;
}

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function createPaperNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // 偏暖的粉红/纸纤维颗粒噪声，模拟粗糙牛皮纸纹理
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    const grain = (Math.random() - 0.5) * 0.35;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.28 + grain) * 0.85));
  }
  return buffer;
}

/**
 * 开始羽毛笔摩擦书写音效
 */
export function startQuillScratchSound(muted: boolean): QuillAudioController {
  if (muted) {
    return { update: () => {}, stop: () => {} };
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return { update: () => {}, stop: () => {} };
  }

  const now = ctx.currentTime;
  const buffer = createPaperNoiseBuffer(ctx, 2.2);

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  // 主摩擦频段：模拟鹅毛硬笔尖刮过厚羊皮纸
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(1150, now);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(3400, now);
  bandpass.Q.setValueAtTime(2.6, now);

  // 轻微的第二高频泛音（笔尖开叉处细微嚓嚓感）
  const sheenFilter = ctx.createBiquadFilter();
  sheenFilter.type = 'bandpass';
  sheenFilter.frequency.setValueAtTime(5900, now);
  sheenFilter.Q.setValueAtTime(3.2, now);

  const sheenGain = ctx.createGain();
  sheenGain.gain.setValueAtTime(0.0, now);

  // 纸张纤维起伏包络（微抖）
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, now);
  masterGain.gain.linearRampToValueAtTime(0.055, now + 0.04);

  source.connect(highpass);
  highpass.connect(bandpass);
  bandpass.connect(masterGain);

  highpass.connect(sheenFilter);
  sheenFilter.connect(sheenGain);
  sheenGain.connect(masterGain);

  masterGain.connect(ctx.destination);
  source.start(now);

  // 落笔瞬间的轻轻“嗒”一声
  try {
    const tapOsc = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tapOsc.type = 'triangle';
    tapOsc.frequency.setValueAtTime(520, now);
    tapOsc.frequency.exponentialRampToValueAtTime(160, now + 0.025);
    tapGain.gain.setValueAtTime(0.045, now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    tapOsc.connect(tapGain);
    tapGain.connect(ctx.destination);
    tapOsc.start(now);
    tapOsc.stop(now + 0.04);
  } catch {
    // 忽略瞬态异常
  }

  let stopped = false;

  return {
    update: (speed: number, progress: number) => {
      if (stopped) return;
      const t = ctx.currentTime;
      // 归一化笔速，制造一顿一挫的真实手写呼吸感
      const norm = Math.max(0.15, Math.min(1.6, speed));
      const strokePulse = 0.72 + 0.28 * Math.sin(progress * Math.PI * 19);
      const liftFade = progress > 0.88 ? Math.max(0, 1 - (progress - 0.88) / 0.12) : 1;

      const targetFreq = 2500 + norm * 1650 + Math.sin(progress * Math.PI * 13) * 380;
      const targetGain = Math.min(0.16, (0.042 + norm * 0.062) * strokePulse * liftFade);

      bandpass.frequency.setTargetAtTime(targetFreq, t, 0.025);
      sheenFilter.frequency.setTargetAtTime(targetFreq * 1.65, t, 0.03);
      sheenGain.gain.setTargetAtTime(0.28 * liftFade, t, 0.03);
      masterGain.gain.setTargetAtTime(Math.max(0.0005, targetGain), t, 0.02);
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setTargetAtTime(0.0001, t, 0.04);
        source.stop(t + 0.16);
      } catch {
        // 忽略重复停止
      }
    },
  };
}

/**
 * 中式毛笔蘸墨在宣纸上行笔的柔润沙沙声（比羽毛笔更低沉顺滑）
 */
export function startBrushStrokeSound(muted: boolean): QuillAudioController {
  if (muted) {
    return { update: () => {}, stop: () => {} };
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return { update: () => {}, stop: () => {} };
  }

  const now = ctx.currentTime;
  const buffer = createPaperNoiseBuffer(ctx, 2.4);

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(360, now);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(1250, now);
  bandpass.Q.setValueAtTime(1.15, now);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, now);
  masterGain.gain.linearRampToValueAtTime(0.068, now + 0.08);

  source.connect(highpass);
  highpass.connect(bandpass);
  bandpass.connect(masterGain);
  masterGain.connect(ctx.destination);
  source.start(now);

  let stopped = false;

  return {
    update: (speed: number, progress: number) => {
      if (stopped) return;
      const t = ctx.currentTime;
      const norm = Math.max(0.2, Math.min(1.5, speed));
      const breath = 0.78 + 0.22 * Math.sin(progress * Math.PI * 11);
      const liftFade = progress > 0.87 ? Math.max(0, 1 - (progress - 0.87) / 0.13) : 1;

      const targetFreq = 920 + norm * 780 + Math.sin(progress * Math.PI * 9) * 160;
      const targetGain = Math.min(0.14, (0.048 + norm * 0.046) * breath * liftFade);

      bandpass.frequency.setTargetAtTime(targetFreq, t, 0.045);
      masterGain.gain.setTargetAtTime(Math.max(0.0005, targetGain), t, 0.035);
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setTargetAtTime(0.0001, t, 0.055);
        source.stop(t + 0.2);
      } catch {
        // 忽略重复停止
      }
    },
  };
}

/**
 * 签名淡出浮现时的轻微墨干纸风声
 */
export function playInkSettle(muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const buffer = createPaperNoiseBuffer(ctx, 0.45);
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + 0.36);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.04, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.42);
}

/**
 * 红色火漆印章盖下时的厚重落印闷响
 */
export function playWaxSealThud(muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 低频木桌共鸣闷响
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(148, now);
  osc.frequency.exponentialRampToValueAtTime(46, now + 0.19);
  oscGain.gain.setValueAtTime(0.28, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);

  // 火漆压平的短促纸张酥脆摩擦
  const buffer = createPaperNoiseBuffer(ctx, 0.2);
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1350, now);
  filter.Q.setValueAtTime(1.1, now);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.19);
}

/**
 * 赛博电子屏轻脆按键敲击音（带轻微随机音高变化）
 */
export function playCyberKeystroke(muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const baseFreq = 980 + Math.random() * 420;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + 0.032);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.042);

  // 轻微机械触点噪声
  const buffer = createPaperNoiseBuffer(ctx, 0.04);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(2800, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.045, now);
  ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.024);
  src.connect(hp);
  hp.connect(ng);
  ng.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.03);
}

/**
 * 赛博指纹扫描时的低缓升频谐振音
 */
export function startFingerprintScanSound(muted: boolean): { stop: () => void } {
  if (muted) return { stop: () => {} };
  const ctx = getAudioContext();
  if (!ctx) return { stop: () => {} };

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 1.0);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(420, now);
  osc2.frequency.exponentialRampToValueAtTime(1040, now + 1.0);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.18, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.08);

  osc.connect(gain);
  osc2.connect(g2);
  g2.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc2.start(now);

  let stopped = false;
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0.0001, t, 0.04);
        osc.stop(t + 0.14);
        osc2.stop(t + 0.14);
      } catch {
        // 忽略重复停止
      }
    },
  };
}

/**
 * 指纹验证通过后的清脆双音确认和弦
 */
export function playAccessGrantedChime(muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.065, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.46);
  });
}
