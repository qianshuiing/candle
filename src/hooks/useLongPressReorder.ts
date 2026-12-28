import { useCallback, useEffect, useRef, useState } from 'react';

export type DropPosition = 'before' | 'after';

interface UseLongPressReorderOptions {
  /** 是否启用拖拽排序（如搜索筛选时可禁用） */
  enabled?: boolean;
  /** 长按触发毫秒数，默认 280ms 避免误触滚动 */
  holdMs?: number;
  /** 移动完成回调 */
  onReorder: (fromId: string, toId: string, position: DropPosition) => void;
}

const INTERACTIVE_SELECTOR = 'input, textarea, select, button, a, label, [data-no-drag="true"]';

/**
 * 通用长按拖拽排序 Hook：同时兼容桌面鼠标与移动端触控。
 * 长按 280ms（且期间位移不超过 10px）才激活拖拽，不影响日常点击与列表滚动。
 */
export function useLongPressReorder({
  enabled = true,
  holdMs = 280,
  onReorder,
}: UseLongPressReorderOptions) {
  const [draggingId, setDraggingId] = useState<string>('');
  const [overId, setOverId] = useState<string>('');
  const [dropPosition, setDropPosition] = useState<DropPosition>('after');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const pendingIdRef = useRef<string>('');
  const draggingIdRef = useRef<string>('');
  const overIdRef = useRef<string>('');
  const dropPosRef = useRef<DropPosition>('after');
  const suppressClickRef = useRef(false);
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetDrag = useCallback(() => {
    clearTimer();
    pendingIdRef.current = '';
    startPosRef.current = null;
    draggingIdRef.current = '';
    overIdRef.current = '';
    setDraggingId('');
    setOverId('');
  }, [clearTimer]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      // 长按倒计时阶段：位移超过 10px 说明用户在滚动，取消拖拽准备
      if (!draggingIdRef.current) {
        if (pendingIdRef.current && startPosRef.current) {
          const dx = e.clientX - startPosRef.current.x;
          const dy = e.clientY - startPosRef.current.y;
          if (Math.hypot(dx, dy) > 10) {
            clearTimer();
            pendingIdRef.current = '';
            startPosRef.current = null;
          }
        }
        return;
      }

      e.preventDefault();
      const container = containerRef.current;
      if (!container) return;

      const items = Array.from(
        container.querySelectorAll<HTMLElement>('[data-reorder-id]')
      );
      if (items.length === 0) return;

      let matchedId = '';
      let matchedPos: DropPosition = 'after';
      let minDist = Infinity;

      for (const el of items) {
        const rect = el.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          matchedId = el.dataset.reorderId || '';
          matchedPos = e.clientY < midY ? 'before' : 'after';
          break;
        }
        const dist = Math.abs(e.clientY - midY);
        if (dist < minDist) {
          minDist = dist;
          matchedId = el.dataset.reorderId || '';
          matchedPos = e.clientY < midY ? 'before' : 'after';
        }
      }

      if (matchedId) {
        overIdRef.current = matchedId;
        dropPosRef.current = matchedPos;
        setOverId(matchedId);
        setDropPosition(matchedPos);
      }

      // 靠近视口上下边缘时自动平滑滚动（优先滚动固定壳内的主滚动容器）
      const edge = 72;
      const scrollHost = document.getElementById('nocturne_main_scroll');
      if (e.clientY < edge) {
        if (scrollHost) scrollHost.scrollBy(0, -10);
        else window.scrollBy(0, -10);
      } else if (e.clientY > window.innerHeight - edge) {
        if (scrollHost) scrollHost.scrollBy(0, 10);
        else window.scrollBy(0, 10);
      }
    };

    const handleEnd = () => {
      if (draggingIdRef.current) {
        const fromId = draggingIdRef.current;
        const toId = overIdRef.current;
        const pos = dropPosRef.current;
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        resetDrag();
        if (toId && fromId !== toId) {
          onReorderRef.current(fromId, toId, pos);
        }
      } else {
        resetDrag();
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
    return () => {
      clearTimer();
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };
  }, [clearTimer, resetDrag]);

  const startLongPress = useCallback(
    (id: string, e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      const isHandle = Boolean(target?.closest('[data-drag-handle="true"]'));
      if (!isHandle && target?.closest(INTERACTIVE_SELECTOR)) return;

      clearTimer();
      pendingIdRef.current = id;
      startPosRef.current = { x: e.clientX, y: e.clientY };

      const delay = isHandle ? Math.min(120, holdMs) : holdMs;
      timerRef.current = window.setTimeout(() => {
        draggingIdRef.current = id;
        overIdRef.current = id;
        dropPosRef.current = 'after';
        setDraggingId(id);
        setOverId(id);
        setDropPosition('after');
        try {
          navigator.vibrate?.(18);
        } catch {
          // 忽略不支持震动的浏览器
        }
      }, delay);
    },
    [enabled, holdMs, clearTimer]
  );

  const shouldSuppressClick = useCallback(() => suppressClickRef.current, []);

  return {
    containerRef,
    draggingId,
    overId,
    dropPosition,
    isDragging: Boolean(draggingId),
    startLongPress,
    shouldSuppressClick,
  };
}

/** 按 fromId -> toId (before/after) 重排任意数组 */
export function reorderArrayById<T extends { id: string }>(
  list: T[],
  fromId: string,
  toId: string,
  position: DropPosition
): T[] {
  const fromIdx = list.findIndex((item) => item.id === fromId);
  const toIdx = list.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return list;

  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  let targetIdx = copy.findIndex((item) => item.id === toId);
  if (targetIdx === -1) return list;
  if (position === 'after') targetIdx += 1;
  copy.splice(targetIdx, 0, moved);
  return copy;
}
