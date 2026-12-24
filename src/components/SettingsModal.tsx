import { useEffect, useMemo, useRef, useState } from 'react';
import { Droplets, Flame, RotateCcw, Save, Settings, Thermometer, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { DEFAULT_DEVICE_CONFIG, type DeviceTuningConfig } from '../types/telemetry';

interface SettingsModalProps {
  open: boolean;
  deviceCfg: DeviceTuningConfig | null;
  deviceOnline: boolean;
  wsConnected: boolean;
  saving: boolean;
  onClose: () => void;
  onSaveDeviceCfg: (cfg: DeviceTuningConfig) => void;
}

type TabId = 'climate' | 'heater' | 'humid';

interface NumFieldProps {
  label: string;
  hint?: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

function NumField({ label, hint, unit, value, min, max, step, onChange }: NumFieldProps) {
  const [text, setText] = useState(() => String(value));
  const focusedRef = useRef(false);
  const isInt = Number.isInteger(step);
  const decimals = isInt ? 0 : (String(step).split('.')[1]?.length ?? 1);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(String(value));
    }
  }, [value]);

  const commitText = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      setText(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const clamped = Number(Math.max(min, Math.min(max, parsed)).toFixed(decimals));
    if (clamped !== value) {
      onChange(clamped);
    }
    setText(String(clamped));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const base = Number.isFinite(Number(text)) && text.trim() !== '' ? Number(text) : value;
    const next = base + (e.key === 'ArrowUp' ? step : -step);
    const clamped = Number(Math.max(min, Math.min(max, next)).toFixed(decimals));
    onChange(clamped);
    setText(String(clamped));
  };

  const allowedPattern = isInt
    ? min < 0
      ? /^-?\d*$/
      : /^\d*$/
    : min < 0
      ? /^-?\d*\.?\d*$/
      : /^\d*\.?\d*$/;

  return (
    <div className="rounded-xl border border-[#334155] bg-[#1E293B]/60 p-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label className="text-xs font-bold text-[#F8FAFC]">{label}</label>
        <span className="font-mono text-[10px] text-[#64748B]">
          {min}–{max} {unit}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          inputMode={isInt ? 'numeric' : 'decimal'}
          value={text}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onChange={(e) => {
            const raw = e.target.value;
            if (!allowedPattern.test(raw)) return;
            setText(raw);
            if (raw === '' || raw === '-' || raw.endsWith('.')) return;
            const v = Number(raw);
            if (Number.isFinite(v)) onChange(v);
          }}
          onKeyDown={handleKeyDown}
          onBlur={(e) => {
            focusedRef.current = false;
            commitText(e.target.value);
          }}
          className="w-full rounded-lg border border-[#334155] bg-[#020617] px-3 py-2 font-mono text-sm font-bold text-[#F8FAFC] tabular-nums focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
        />
        <span className="shrink-0 font-mono text-xs font-semibold text-[#94A3B8]">{unit}</span>
      </div>
      {hint && <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">{hint}</p>}
    </div>
  );
}

export function SettingsModal({
  open,
  deviceCfg,
  deviceOnline,
  wsConnected,
  saving,
  onClose,
  onSaveDeviceCfg,
}: SettingsModalProps) {
  const [tab, setTab] = useState<TabId>('climate');
  const [draft, setDraft] = useState<DeviceTuningConfig>(deviceCfg ?? DEFAULT_DEVICE_CONFIG);
  const [isDirty, setIsDirty] = useState(false);
  const wasOpenRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(deviceCfg ?? DEFAULT_DEVICE_CONFIG);
      setIsDirty(false);
      wasOpenRef.current = true;
      dialogRef.current?.focus();
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [open, deviceCfg]);

  useEffect(() => {
    if (open && !isDirty && deviceCfg) {
      setDraft(deviceCfg);
    }
  }, [open, isDirty, deviceCfg]);

  const farDuty = useMemo(() => {
    const total = draft.hf_on + draft.hf_rst;
    return total > 0 ? Math.round((draft.hf_on / total) * 100) : 0;
  }, [draft.hf_on, draft.hf_rst]);

  const nearDuty = useMemo(() => {
    const total = draft.hn_on + draft.hn_rst;
    return total > 0 ? Math.round((draft.hn_on / total) * 100) : 0;
  }, [draft.hn_on, draft.hn_rst]);

  if (!open) return null;

  const update = <K extends keyof DeviceTuningConfig>(key: K, val: number) => {
    setDraft((prev) => {
      if (prev[key] === val) return prev;
      return { ...prev, [key]: val };
    });
    setIsDirty(true);
  };

  const clampDraft = (c: DeviceTuningConfig): DeviceTuningConfig => {
    const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    return {
      t_set: Number(cl(c.t_set, 15, 48).toFixed(1)),
      t_hys: Number(cl(c.t_hys, 0.2, 3.0).toFixed(1)),
      h_set: Math.round(cl(c.h_set, 20, 95)),
      h_hys: Math.round(cl(c.h_hys, 1, 15)),
      dead_s: Math.round(cl(c.dead_s, 2, 30)),
      hf_gap: Number(cl(c.hf_gap, 0.5, 6.0).toFixed(1)),
      hf_on: Math.round(cl(c.hf_on, 10, 60)),
      hf_rst: Math.round(cl(c.hf_rst, 10, 90)),
      hn_on: Math.round(cl(c.hn_on, 10, 45)),
      hn_rst: Math.round(cl(c.hn_rst, 15, 120)),
      h_mon: Math.round(cl(c.h_mon, 10, 45)),
      h_roff: Math.round(cl(c.h_roff, 20, 180)),
      hm_gap: Number(cl(c.hm_gap, 0.3, 5.0).toFixed(1)),
      hm_rat: Number(cl(c.hm_rat, 0.05, 1.0).toFixed(2)),
      hm_pc: Math.round(cl(c.hm_pc, 15, 300)),
      hm_ph: Math.round(cl(c.hm_ph, 10, 180)),
      hm_cf: Math.round(cl(c.hm_cf, 0, 60)),
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDeviceCfg(clampDraft(draft));
  };

  const synced = Boolean(deviceCfg);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-contain bg-[#020617]/80 p-2 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Settings className="size-4 shrink-0 text-[#38BDF8]" />
              <h2 id="settings-modal-title" className="truncate text-sm font-extrabold text-[#F8FAFC] sm:text-base">
                ศูนย์การตั้งค่าอุปกรณ์
              </h2>
              {isDirty && (
                <span className="shrink-0 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold text-[#FBBF24]">
                  ยังไม่บันทึก
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              {wsConnected && deviceOnline
                ? synced
                  ? 'ซิงก์ค่าปัจจุบันจาก ESP32-S3 แล้ว — บันทึกแล้วมีผลทันที'
                  : 'ออนไลน์ผ่าน WebSocket — กำลังรอซิงก์ค่าจากอุปกรณ์ (อัปเดตเป็น v1.0.25)'
                : 'ออฟไลน์ชั่วคราว — แสดงค่าล่าสุด/ค่าเริ่มต้น'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#334155] hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-[#334155] bg-[#1E293B]/60 px-3 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('climate')}
            className={cn(
              'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition-colors sm:text-xs',
              tab === 'climate'
                ? 'bg-[#10B981] text-white'
                : 'text-[#94A3B8] hover:bg-[#334155] hover:text-white',
            )}
          >
            <Thermometer className="size-3.5 shrink-0" />
            <span className="truncate">อุณหภูมิ/ชื้น</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('heater')}
            className={cn(
              'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition-colors sm:text-xs',
              tab === 'heater'
                ? 'bg-[#EA580C] text-white'
                : 'text-[#94A3B8] hover:bg-[#334155] hover:text-white',
            )}
          >
            <Flame className="size-3.5 shrink-0" />
            <span className="truncate">ฮีตเตอร์</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('humid')}
            className={cn(
              'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition-colors sm:text-xs',
              tab === 'humid'
                ? 'bg-[#0891B2] text-white'
                : 'text-[#94A3B8] hover:bg-[#334155] hover:text-white',
            )}
          >
            <Droplets className="size-3.5 shrink-0" />
            <span className="truncate">พ่นหมอก IDLE</span>
          </button>
        </div>

        {/* Body */}
        <form
          id="device-settings-form"
          data-modal-scroll
          onSubmit={handleSubmit}
          className="esp-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-5"
        >
          {tab === 'climate' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <NumField
                  label="อุณหภูมิเป้าหมาย"
                  hint="ค่ากลางที่ต้องการควบคุมภายในตู้"
                  unit="°C"
                  value={draft.t_set}
                  min={15}
                  max={48}
                  step={0.1}
                  onChange={(v) => update('t_set', v)}
                />
                <NumField
                  label="กรอบอุณหภูมิ (±Hys)"
                  hint="ช่วงที่ยอมรับได้รอบเป้าหมาย"
                  unit="°C"
                  value={draft.t_hys}
                  min={0.2}
                  max={3}
                  step={0.1}
                  onChange={(v) => update('t_hys', v)}
                />
                <NumField
                  label="ความชื้นเป้าหมาย"
                  hint="ค่าความชื้นสัมพัทธ์ที่ต้องการ"
                  unit="%RH"
                  value={draft.h_set}
                  min={20}
                  max={95}
                  step={1}
                  onChange={(v) => update('h_set', v)}
                />
                <NumField
                  label="กรอบความชื้น (±Hys)"
                  hint="ช่วงที่ยอมรับได้รอบเป้าหมายความชื้น"
                  unit="%RH"
                  value={draft.h_hys}
                  min={1}
                  max={15}
                  step={1}
                  onChange={(v) => update('h_hys', v)}
                />
              </div>
              <NumField
                label="Dead-time หน่วงสลับโหมดพื้นฐาน"
                hint="เวลารอขั้นต่ำก่อนสลับทิศทาง HEAT ↔ COOL"
                unit="s"
                value={draft.dead_s}
                min={2}
                max={30}
                step={1}
                onChange={(v) => update('dead_s', v)}
              />
            </div>
          )}

          {tab === 'heater' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#EA580C]/35 bg-[#EA580C]/10 p-3 text-xs">
                <div>
                  <p className="text-[11px] text-[#FDBA74]">โซนไกล (ห่าง &gt; {draft.hf_gap.toFixed(1)}°C)</p>
                  <p className="font-mono font-extrabold text-white">
                    {draft.hf_on}s ON / {draft.hf_rst}s REST ({farDuty}%)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#FDBA74]">โซนใกล้ (≤ {draft.hf_gap.toFixed(1)}°C)</p>
                  <p className="font-mono font-extrabold text-white">
                    {draft.hn_on}s ON / {draft.hn_rst}s REST ({nearDuty}%)
                  </p>
                </div>
              </div>

              <NumField
                label="ระยะแบ่งโซนไกล/ใกล้ (Far Gap)"
                hint="ถ้าอุณหภูมิต่ำกว่าเป้าเกินค่านี้จะใช้รอบโซนไกล"
                unit="°C"
                value={draft.hf_gap}
                min={0.5}
                max={6}
                step={0.1}
                onChange={(v) => update('hf_gap', v)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <NumField
                  label="โซนไกล: เวลาเปิด (ON)"
                  unit="s"
                  value={draft.hf_on}
                  min={10}
                  max={60}
                  step={1}
                  onChange={(v) => update('hf_on', v)}
                />
                <NumField
                  label="โซนไกล: เวลาพัก (REST)"
                  unit="s"
                  value={draft.hf_rst}
                  min={10}
                  max={90}
                  step={1}
                  onChange={(v) => update('hf_rst', v)}
                />
                <NumField
                  label="โซนใกล้: เวลาเปิด (ON)"
                  unit="s"
                  value={draft.hn_on}
                  min={10}
                  max={45}
                  step={1}
                  onChange={(v) => update('hn_on', v)}
                />
                <NumField
                  label="โซนใกล้: เวลาพัก (REST)"
                  unit="s"
                  value={draft.hn_rst}
                  min={15}
                  max={120}
                  step={1}
                  onChange={(v) => update('hn_rst', v)}
                />
                <NumField
                  label="เวลาเปิดขั้นต่ำต่อรอบ (Min ON)"
                  hint="กันรีเลย์สับถี่และลดสัญญาณรบกวน EMI"
                  unit="s"
                  value={draft.h_mon}
                  min={10}
                  max={45}
                  step={1}
                  onChange={(v) => update('h_mon', v)}
                />
                <NumField
                  label="พักขั้นต่ำก่อนเปิดรอบใหม่"
                  hint="หลังออกจากโหมด HEAT ต้องพักอย่างน้อยเท่านี้"
                  unit="s"
                  value={draft.h_roff}
                  min={20}
                  max={180}
                  step={5}
                  onChange={(v) => update('h_roff', v)}
                />
              </div>
            </div>
          )}

          {tab === 'humid' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#0891B2]/35 bg-[#0891B2]/10 p-3 text-xs leading-relaxed text-[#CFFAFE]">
                เครื่องพ่นหมอกจะเปิดทำงานอัตโนมัติเฉพาะเมื่ออยู่ในสถานะ <strong className="text-white">IDLE</strong>,
                อุณหภูมิใกล้เป้า, นิ่งแล้ว และรอให้คอยล์คลายความชื้นคืนกลับครบเวลาที่กำหนด
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <NumField
                  label="ระยะห่างอุณหภูมิที่อนุญาต"
                  hint="|T − Set| ต้องไม่เกินค่านี้ (หรือ Hys + 0.7°C)"
                  unit="°C"
                  value={draft.hm_gap}
                  min={0.3}
                  max={5}
                  step={0.1}
                  onChange={(v) => update('hm_gap', v)}
                />
                <NumField
                  label="อัตราแกว่งอุณหภูมิสูงสุด"
                  hint="|dT/dt| ต้องไม่เกินค่านี้ถึงจะพ่น (ตัดทันทีถ้าเกิน +0.15)"
                  unit="°C/m"
                  value={draft.hm_rat}
                  min={0.05}
                  max={1}
                  step={0.05}
                  onChange={(v) => update('hm_rat', v)}
                />
                <NumField
                  label="หน่วงหลัง COOL ดับ"
                  hint="รอให้คอยล์เย็นคลายความชื้นกลับคืน"
                  unit="s"
                  value={draft.hm_pc}
                  min={15}
                  max={300}
                  step={5}
                  onChange={(v) => update('hm_pc', v)}
                />
                <NumField
                  label="หน่วงหลัง HEAT ดับ"
                  hint="รอให้อากาศผสมและค่า %RH นิ่งก่อน"
                  unit="s"
                  value={draft.hm_ph}
                  min={10}
                  max={180}
                  step={5}
                  onChange={(v) => update('hm_ph', v)}
                />
              </div>
              <NumField
                label="หน่วงยืนยันความชื้นต่ำก่อนพ่น"
                hint="ความชื้นต้องต่ำกว่าขอบล่างต่อเนื่องตามเวลานี้"
                unit="s"
                value={draft.hm_cf}
                min={0}
                max={60}
                step={5}
                onChange={(v) => update('hm_cf', v)}
              />
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#334155] bg-[#1E293B] px-3 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_DEVICE_CONFIG);
              setIsDirty(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#475569] bg-[#0F172A] px-3 text-xs font-bold text-[#CBD5E1] transition-colors hover:bg-[#334155] hover:text-white"
          >
            <RotateCcw className="size-3.5" />
            ค่าเริ่มต้น
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg border border-[#475569] bg-transparent px-3.5 text-xs font-bold text-[#CBD5E1] transition-colors hover:bg-[#334155] hover:text-white"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="device-settings-form"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#059669] disabled:opacity-60"
            >
              <Save className="size-3.5" />
              {saving ? 'กำลังส่ง...' : 'บันทึกไปยังอุปกรณ์'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
