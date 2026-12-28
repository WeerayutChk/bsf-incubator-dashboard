import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface PinControlModalProps {
  open: boolean;
  actionLabel: string;
  errorMsg: string | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (pin: string) => void;
}

export function PinControlModal({
  open,
  actionLabel,
  errorMsg,
  submitting,
  onClose,
  onSubmit,
}: PinControlModalProps) {
  const [pin, setPin] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open) {
      setPin('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || submitting) return;
    onSubmit(pin.trim());
  };

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden overscroll-contain bg-[#020617]/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3">
          <div className="flex items-center gap-2">
            <Lock className="size-4 text-[#F59E0B]" />
            <h2 id="pin-modal-title" className="text-sm font-extrabold text-[#F8FAFC]">
              ยืนยันรหัส PIN ควบคุมตู้ฟัก
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#334155] hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <form data-modal-scroll onSubmit={handleSubmit} className="esp-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
          <div className="rounded-xl border border-[#334155] bg-[#1E293B]/70 px-3 py-2.5 text-xs text-[#CBD5E1]">
            <span className="text-[#94A3B8]">คำสั่งที่กำลังจะส่ง: </span>
            <strong className="font-bold text-[#F8FAFC]">{actionLabel}</strong>
          </div>

          <div>
            <label htmlFor="control-pin-input" className="mb-1.5 block text-xs font-bold text-[#CBD5E1]">
              รหัส PIN (CONTROL_PIN ใน Apps Script)
            </label>
            <input
              ref={inputRef}
              id="control-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="กรอกรหัส PIN"
              className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2.5 text-center font-mono text-lg font-bold tracking-[0.25em] text-[#F8FAFC] placeholder:text-sm placeholder:tracking-normal placeholder:text-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
            />
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#94A3B8]">
              <ShieldCheck className="size-3.5 shrink-0 text-[#34D399]" />
              ระบบจะจำรหัสเฉพาะในแท็บนี้จนกว่าจะปิดหน้าหรือกดล็อก
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-2 text-xs font-medium text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg bg-[#334155] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#475569]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={!pin.trim() || submitting}
              className="h-10 rounded-lg bg-[#10B981] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#059669] disabled:opacity-50"
            >
              {submitting ? 'กำลังส่งคำสั่ง...' : 'ยืนยันส่งคำสั่ง'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
