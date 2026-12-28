import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Plus, X } from 'lucide-react';
import { cn } from '../lib/cn';

const ITEM_H = 44;
const PAD_ITEMS = 2; // 5 visible rows total (2 above + 1 center + 2 below)

interface NumberWheelPickerProps {
  open: boolean;
  label: string;
  hint?: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent?: 'amber' | 'cyan';
  onClose: () => void;
  onConfirm: (val: number) => void;
}

export function NumberWheelPicker({
  open,
  label,
  hint,
  unit,
  value,
  min,
  max,
  step,
  accent = 'cyan',
  onClose,
  onConfirm,
}: NumberWheelPickerProps) {
  const isInt = Number.isInteger(step);
  const decimals = isInt ? 0 : (String(step).split('.')[1]?.length ?? 1);

  const items = useMemo<number[]>(() => {
    const scale = Math.pow(10, decimals);
    const minI = Math.round(min * scale);
    const maxI = Math.round(max * scale);
    const stepI = Math.max(1, Math.round(step * scale));
    const arr: number[] = [];
    for (let v = minI; v <= maxI; v += stepI) {
      arr.push(Number((v / scale).toFixed(decimals)));
    }
    return arr;
  }, [min, max, step, decimals]);

  const valueToIndex = (v: number) => {
    if (items.length === 0) return 0;
    let best = 0;
    let bestDiff = Math.abs(items[0] - v);
    for (let i = 1; i < items.length; i++) {
      const d = Math.abs(items[i] - v);
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    }
    return best;
  };

  const [selectedIdx, setSelectedIdx] = useState(() => valueToIndex(value));
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartScrollRef = useRef(0);

  // Sync initial scroll position instantly when modal opens (no jump from top)
  useLayoutEffect(() => {
    if (!open) return;
    const idx = valueToIndex(value);
    setSelectedIdx(idx);
    const el = scrollerRef.current;
    if (el) {
      el.scrollTop = idx * ITEM_H;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value, min, max, step]);

  // Keyboard navigation (Esc close, Enter confirm, Up/Down nudge)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm(items[selectedIdx] ?? value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIdx(Math.max(0, selectedIdx - 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIdx(Math.min(items.length - 1, selectedIdx + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedIdx, items]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (!open) return null;

  const scrollToIdx = (idx: number, smooth = true) => {
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    setSelectedIdx(clamped);
    const el = scrollerRef.current;
    if (el) {
      el.scrollTo({ top: clamped * ITEM_H, behavior: smooth ? 'smooth' : 'auto' });
    }
  };

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = scrollerRef.current;
      if (!el) return;
      const idx = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_H)));
      setSelectedIdx((prev) => (prev === idx ? prev : idx));
    });
  };

  // Support desktop click-and-drag scrolling on the wheel
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    didDragRef.current = false;
    dragStartYRef.current = e.clientY;
    dragStartScrollRef.current = el.scrollTop;
    el.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dy = e.clientY - dragStartYRef.current;
    if (Math.abs(dy) > 4) didDragRef.current = true;
    el.scrollTop = dragStartScrollRef.current - dy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const el = scrollerRef.current;
    if (el) {
      el.releasePointerCapture(e.pointerId);
      const snapped = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_H)));
      scrollToIdx(snapped, true);
    }
  };

  const curVal = items[selectedIdx] ?? value;
  const formatVal = (v: number) => (decimals > 0 ? v.toFixed(decimals) : String(Math.round(v)));

  const accentBorder = accent === 'amber' ? 'border-[#F59E0B]/60' : 'border-[#38BDF8]/60';
  const accentBg = accent === 'amber' ? 'bg-[#F59E0B]/12' : 'bg-[#38BDF8]/12';
  const accentText = accent === 'amber' ? 'text-[#FBBF24]' : 'text-[#38BDF8]';
  const accentBtn =
    accent === 'amber'
      ? 'bg-[#F59E0B] text-[#0F172A] hover:bg-[#D97706]'
      : 'bg-[#0891B2] text-white hover:bg-[#0E7490]';

  const modal = (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden overscroll-contain bg-[#020617]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wheel-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3">
          <div className="min-w-0">
            <h3 id="wheel-picker-title" className="truncate text-sm font-extrabold text-[#F8FAFC]">
              {label}
            </h3>
            <p className="font-mono text-[10px] text-[#94A3B8]">
              ช่วง {min}–{max} {unit} (เลื่อนทีละ {step})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#334155] hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Live Selected Value + Quick +/- */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={() => scrollToIdx(selectedIdx - 1)}
            disabled={selectedIdx <= 0}
            aria-label="ลดค่า"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#334155] bg-[#1E293B] text-[#F8FAFC] transition-colors hover:bg-[#334155] active:scale-95 disabled:opacity-35"
          >
            <Minus className="size-4" />
          </button>

          <div className="flex min-w-0 items-baseline justify-center gap-1.5">
            <span className={cn('font-mono text-3xl font-extrabold tabular-nums', accentText)}>
              {formatVal(curVal)}
            </span>
            <span className="font-mono text-sm font-bold text-[#94A3B8]">{unit}</span>
          </div>

          <button
            type="button"
            onClick={() => scrollToIdx(selectedIdx + 1)}
            disabled={selectedIdx >= items.length - 1}
            aria-label="เพิ่มค่า"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#334155] bg-[#1E293B] text-[#F8FAFC] transition-colors hover:bg-[#334155] active:scale-95 disabled:opacity-35"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {/* Scroll-Snap Drum Wheel */}
        <div className="relative mx-4 my-2 select-none overflow-hidden rounded-xl border border-[#334155] bg-[#020617]">
          {/* Center selection bar */}
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-x-2 top-1/2 z-10 h-[44px] -translate-y-1/2 rounded-lg border',
              accentBorder,
              accentBg,
            )}
          />
          {/* Top / Bottom fade gradients */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[72px] bg-gradient-to-b from-[#020617] via-[#020617]/75 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[72px] bg-gradient-to-t from-[#020617] via-[#020617]/75 to-transparent"
          />

          <div
            ref={scrollerRef}
            onScroll={handleScroll}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative z-10 h-[220px] cursor-grab overflow-y-auto overscroll-contain snap-y snap-mandatory touch-pan-y active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{
              paddingTop: PAD_ITEMS * ITEM_H,
              paddingBottom: PAD_ITEMS * ITEM_H,
            }}
          >
            {items.map((item, idx) => {
              const dist = Math.abs(idx - selectedIdx);
              const isSelected = dist === 0;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    if (didDragRef.current) {
                      didDragRef.current = false;
                      return;
                    }
                    scrollToIdx(idx, true);
                  }}
                  style={{ height: ITEM_H }}
                  className={cn(
                    'flex w-full snap-center items-center justify-center font-mono tabular-nums transition-all duration-100',
                    isSelected
                      ? cn('text-2xl font-extrabold', accentText)
                      : dist === 1
                        ? 'text-lg font-semibold text-[#94A3B8]'
                        : 'text-sm font-medium text-[#475569]',
                  )}
                >
                  {formatVal(item)}
                </button>
              );
            })}
          </div>
        </div>

        {hint && (
          <p className="px-4 pb-2 text-center text-[11px] leading-snug text-[#94A3B8]">{hint}</p>
        )}

        {/* Footer Actions */}
        <div className="flex items-center gap-2 border-t border-[#334155] bg-[#1E293B] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[#475569] bg-transparent text-xs font-bold text-[#CBD5E1] transition-colors hover:bg-[#334155] hover:text-white"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => onConfirm(curVal)}
            className={cn(
              'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors active:scale-[0.98]',
              accentBtn,
            )}
          >
            <Check className="size-4" />
            ตกลง
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
