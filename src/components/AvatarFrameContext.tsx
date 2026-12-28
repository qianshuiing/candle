import { createContext, useContext } from 'react';
import type { AvatarFrameBinding } from '../types/nocturne';

const AvatarFrameContext = createContext<AvatarFrameBinding | undefined>(undefined);

export const AvatarFrameProvider = AvatarFrameContext.Provider;

export function useAvatarFrame(): AvatarFrameBinding | undefined {
  return useContext(AvatarFrameContext);
}

interface FramedAvatarProps {
  target: 'user' | 'char';
  children: React.ReactNode;
  className?: string;
}

/**
 * 在头像外层叠加真实 <img> 透明框层（避免 img::after 伪元素在浏览器中不渲染的问题）
 * 手机端与桌面端均按头像尺寸等比缩放外扩。
 */
export function FramedAvatar({ target, children, className = '' }: FramedAvatarProps) {
  const binding = useAvatarFrame();
  const active =
    Boolean(binding?.enabled && binding?.url) &&
    (target === 'user' ? binding?.applyToUser !== false : binding?.applyToChar !== false);

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 overflow-visible ${className}`}>
      {children}
      {active && binding && (
        <img
          src={binding.url}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="nocturne-avatar-frame-overlay pointer-events-none select-none max-w-none"
          style={{
            position: 'absolute',
            top: `${binding.insetPercent + binding.offsetYPercent}%`,
            right: `${binding.insetPercent}%`,
            bottom: `${binding.insetPercent - binding.offsetYPercent}%`,
            left: `${binding.insetPercent}%`,
            width: `${100 - binding.insetPercent * 2}%`,
            height: `${100 - binding.insetPercent * 2}%`,
            objectFit: 'contain',
            opacity: binding.opacity,
            zIndex: 6,
          }}
        />
      )}
    </span>
  );
}
