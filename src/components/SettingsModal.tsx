import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Fan,
  Flame,
  Loader2,
  Lock,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Snowflake,
  Thermometer,
  Wifi,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { DEFAULT_DEVICE_CONFIG, type DeviceTuningConfig, type WifiScanNetwork } from '../types/telemetry';
import { cn } from '../lib/cn';
import { getLearnEtaLabel } from './AiLearnBanner';
import { NumberWheelPicker } from './NumberWheelPicker';

interface SettingsModalProps {
  open: boolean;
  deviceCfg: DeviceTuningConfig | null;
  deviceOnline: boolean;
  wsConnected: boolean;
  saving: boolean;
  wifiScanResults: WifiScanNetwork[];
  wifiScanning: boolean;
  wifiScanTs: number;
  onClose: () => void;
  onSaveDeviceCfg: (cfg: DeviceTuningConfig) => void;
  onChangeWifi: (ssid: string, pass: string) => void;
  onScanWifi: () => void;
  onOpenOta: () => void;
  onLearnStart: () => void;
  onLearnStop: () => void;
}

interface NumFieldProps {
  label: string;
  hint?: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent?: 'amber' | 'cyan';
  isDesktop: boolean;
  onChange: (val: number) => void;
  onOpenPicker: () => void;
}

function NumField({
  label,
  hint,
  unit,
  value,
  min,
  max,
  step,
  accent = 'cyan',
  isDesktop,
  onChange,
  onOpenPicker,
}: NumFieldProps) {
  const isInt = Number.isInteger(step);
  const decimals = isInt ? 0 : (String(step).split('.')[1]?.length ?? 1);
  const formatted = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
  const [text, setText] = useState(formatted);
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(formatted);
    }
  }, [formatted]);

  const clampVal = (v: number) => Number(Math.max(min, Math.min(max, v)).toFixed(decimals));

  const commitText = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      setText(formatted);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setText(formatted);
      return;
    }
    const clamped = clampVal(parsed);
    if (clamped !== value) onChange(clamped);
    setText(decimals > 0 ? clamped.toFixed(decimals) : String(Math.round(clamped)));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const base = Number.isFinite(Number(text)) && text.trim() !== '' ? Number(text) : value;
    const next = clampVal(base + (e.key === 'ArrowUp' ? step : -step));
    onChange(next);
    setText(decimals > 0 ? next.toFixed(decimals) : String(Math.round(next)));
  };

  const allowedPattern = isInt ? /^\d*$/ : /^\d*\.?\d*$/;
  const valueColor = accent === 'amber' ? 'text-[#FBBF24]' : 'text-[#38BDF8]';
  const ringHover =
    accent === 'amber'
      ? 'hover:border-[#F59E0B]/60 focus-within:border-[#F59E0B] focus-within:ring-2 focus-within:ring-[#F59E0B]/40 focus-visible:ring-[#F59E0B]'
      : 'hover:border-[#38BDF8]/60 focus-within:border-[#38BDF8] focus-within:ring-2 focus-within:ring-[#38BDF8]/40 focus-visible:ring-[#38BDF8]';

  return (
    <div className="rounded-xl border border-[#334155] bg-[#1E293B]/60 p-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-[#F8FAFC]">{label}</span>
        <span className="font-mono text-[10px] text-[#64748B]">
          {min}–{max} {unit}
        </span>
      </div>

      {isDesktop ? (
        <label
          className={cn(
            'flex h-11 w-full cursor-text items-center justify-center gap-1 rounded-lg border border-[#334155] bg-[#020617] px-3 transition-all',
            ringHover,
          )}
        >
          <input
            type="text"
            inputMode={isInt ? 'numeric' : 'decimal'}
            aria-label={label}
            value={text}
            onFocus={(e) => {
              focusedRef.current = true;
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const raw = e.target.value;
              if (!allowedPattern.test(raw)) return;
              setText(raw);
              if (raw === '' || raw.endsWith('.')) return;
              const v = Number(raw);
              if (Number.isFinite(v)) onChange(v);
            }}
            onKeyDown={handleKeyDown}
            onBlur={(e) => {
              focusedRef.current = false;
              commitText(e.target.value);
            }}
            style={{ width: `${Math.max(3, text.length + 0.6)}ch` }}
            className={cn(
              'min-w-[3.2ch] max-w-[7ch] bg-transparent text-center font-mono text-lg font-extrabold tabular-nums focus:outline-none',
              valueColor,
            )}
          />
          <span className="shrink-0 font-mono text-xs font-semibold text-[#94A3B8]">{unit}</span>
        </label>
      ) : (
        <button
          type="button"
          onClick={onOpenPicker}
          aria-label={`เลื่อนเลือก${label}`}
          className={cn(
            'flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#334155] bg-[#020617] px-3 text-center transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2',
            ringHover,
          )}
        >
          <span className={cn('font-mono text-lg font-extrabold tabular-nums', valueColor)}>
            {formatted}
          </span>
          <span className="font-mono text-xs font-semibold text-[#94A3B8]">{unit}</span>
        </button>
      )}

      {hint && <p className="mt-1.5 text-center text-[11px] leading-snug text-[#94A3B8]">{hint}</p>}
    </div>
  );
}

export function SettingsModal({
  open,
  deviceCfg,
  deviceOnline,
  wsConnected,
  saving,
  wifiScanResults,
  wifiScanning,
  wifiScanTs,
  onClose,
  onSaveDeviceCfg,
  onChangeWifi,
  onScanWifi,
  onOpenOta,
  onLearnStart,
  onLearnStop,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<DeviceTuningConfig>(deviceCfg ?? DEFAULT_DEVICE_CONFIG);
  const [isDirty, setIsDirty] = useState(false);
  const [pickerKey, setPickerKey] = useState<null | 't_set' | 't_hys' | 'h_set' | 'h_hys'>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false,
  );
  const [wifiOpen, setWifiOpen] = useState(false);
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [showWifiPass, setShowWifiPass] = useState(false);
  const [wifiErr, setWifiErr] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const wifiPassInputRef = useRef<HTMLInputElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(deviceCfg ?? DEFAULT_DEVICE_CONFIG);
      setIsDirty(false);
      setPickerKey(null);
      setWifiSsid('');
      setWifiPass('');
      setShowWifiPass(false);
      setWifiErr(null);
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

  if (!open) return null;

  const lrnStTop = deviceCfg?.lrn_st ?? 0;
  const isLearningActive = (lrnStTop >= 1 && lrnStTop <= 3) || lrnStTop === 6;

  const update = (key: 't_set' | 't_hys' | 'h_set' | 'h_hys', val: number) => {
    if (isLearningActive) return;
    setDraft((prev) => {
      if (prev[key] === val) return prev;
      return { ...prev, [key]: val };
    });
    setIsDirty(true);
  };

  const toggleAutoEnable = (key: 'en_heat' | 'en_cool' | 'en_hum' | 'en_exh') => {
    if (isLearningActive) return;
    setDraft((prev) => ({
      ...prev,
      [key]: prev[key] === 0 ? 1 : 0,
    }));
    setIsDirty(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLearningActive) return;
    const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const base = deviceCfg ?? DEFAULT_DEVICE_CONFIG;
    onSaveDeviceCfg({
      t_set: Number(cl(draft.t_set, 5, 48).toFixed(1)),
      t_hys: Number(cl(draft.t_hys, 0.2, 3.0).toFixed(1)),
      h_set: Math.round(cl(draft.h_set, 20, 95)),
      h_hys: Math.round(cl(draft.h_hys, 1, 15)),
      dead_s: base.dead_s,
      hf_gap: base.hf_gap,
      hf_on: base.hf_on,
      hf_rst: base.hf_rst,
      hn_on: base.hn_on,
      hn_rst: base.hn_rst,
      h_mon: base.h_mon,
      h_roff: base.h_roff,
      hm_gap: base.hm_gap,
      hm_rat: base.hm_rat,
      hm_pc: base.hm_pc,
      hm_ph: base.hm_ph,
      hm_cf: base.hm_cf,
      en_heat: draft.en_heat === 0 ? 0 : 1,
      en_cool: draft.en_cool === 0 ? 0 : 1,
      en_hum: draft.en_hum === 0 ? 0 : 1,
      en_exh: draft.en_exh === 0 ? 0 : 1,
      am_en: draft.am_en === 0 ? 0 : 1,
      am_int: Math.round(cl(draft.am_int ?? 60, 10, 240)),
      am_dur: Math.round(cl(draft.am_dur ?? 3, 1, 15)),
    });
  };

  const handleWifiSubmit = () => {
    const ssid = wifiSsid.trim();
    if (!ssid) {
      setWifiErr('กรุณากรอกชื่อเครือข่าย Wi-Fi (SSID)');
      return;
    }
    if (ssid.length > 32) {
      setWifiErr('ชื่อ Wi-Fi (SSID) ต้องไม่เกิน 32 ตัวอักษร');
      return;
    }
    if (wifiPass.length > 63) {
      setWifiErr('รหัสผ่าน Wi-Fi ต้องไม่เกิน 63 ตัวอักษร');
      return;
    }
    setWifiErr(null);
    onChangeWifi(ssid, wifiPass);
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
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Settings className="size-4 shrink-0 text-[#38BDF8]" />
              <h2 id="settings-modal-title" className="truncate text-sm font-extrabold text-[#F8FAFC] sm:text-base">
                ตั้งค่าอุณหภูมิและความชื้น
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
                  ? 'ซิงก์ค่าปัจจุบันจากอุปกรณ์แล้ว — บันทึกแล้วมีผลทันที'
                  : 'ออนไลน์ผ่าน WebSocket — กำลังรอซิงก์ค่าจากอุปกรณ์'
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

        {/* Body */}
        <form
          id="device-settings-form"
          data-modal-scroll
          onSubmit={handleSubmit}
          className="esp-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-5"
        >
          {isLearningActive && (
            <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3 py-2 text-xs font-semibold text-[#FDE68A]">
              <Lock className="size-4 shrink-0 text-[#FBBF24]" />
              <span>ล็อคการแก้ไขชั่วคราวระหว่าง AI Learning — ต้องกด &ldquo;หยุด &amp; คืนค่าที่ดีสุด&rdquo; ก่อนแก้ไขหรือสั่งงานอื่น</span>
            </div>
          )}

          <fieldset
            disabled={isLearningActive}
            className={cn('space-y-3 border-0 p-0', isLearningActive && 'pointer-events-none opacity-50')}
          >
          <div className="flex items-center gap-2 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#A7F3D0]">
            <Thermometer className="size-4 shrink-0 text-[#34D399]" />
            <span>
              {isDesktop
                ? 'คลิกที่ตัวเลขเพื่อพิมพ์ค่าได้ทันที (หรือกดลูกศร ↑ / ↓ บนคีย์บอร์ด)'
                : 'แตะที่ตัวเลขเพื่อเปิดวงล้อ แล้วเลื่อนนิ้วขึ้น–ลงเพื่อปรับค่าได้ทันที'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField
              label="อุณหภูมิเป้าหมาย"
              hint="ค่ากลางที่ต้องการควบคุมภายในตู้"
              unit="°C"
              accent="amber"
              isDesktop={isDesktop}
              value={draft.t_set}
              min={5}
              max={48}
              step={0.1}
              onChange={(v) => update('t_set', v)}
              onOpenPicker={() => setPickerKey('t_set')}
            />
            <NumField
              label="กรอบอุณหภูมิ (±Hys)"
              hint="ช่วงที่ยอมรับได้รอบเป้าหมาย"
              unit="°C"
              accent="amber"
              isDesktop={isDesktop}
              value={draft.t_hys}
              min={0.2}
              max={3}
              step={0.1}
              onChange={(v) => update('t_hys', v)}
              onOpenPicker={() => setPickerKey('t_hys')}
            />
            <NumField
              label="ความชื้นเป้าหมาย"
              hint="ค่าความชื้นสัมพัทธ์ที่ต้องการ"
              unit="%RH"
              accent="cyan"
              isDesktop={isDesktop}
              value={draft.h_set}
              min={20}
              max={95}
              step={1}
              onChange={(v) => update('h_set', v)}
              onOpenPicker={() => setPickerKey('h_set')}
            />
            <NumField
              label="กรอบความชื้น (±Hys)"
              hint="ช่วงที่ยอมรับได้รอบเป้าหมายความชื้น"
              unit="%RH"
              accent="cyan"
              isDesktop={isDesktop}
              value={draft.h_hys}
              min={1}
              max={15}
              step={1}
              onChange={(v) => update('h_hys', v)}
              onOpenPicker={() => setPickerKey('h_hys')}
            />
          </div>

          {/* Per-Actuator AUTO Mode Enable/Disable Toggles (for research experiments) */}
          <div className="space-y-2.5 rounded-xl border border-[#334155] bg-[#1E293B]/50 p-3.5">
            <div className="flex items-start gap-2">
              <Power className="mt-0.5 size-4 shrink-0 text-[#38BDF8]" />
              <div>
                <h3 className="text-xs font-extrabold text-[#F8FAFC]">
                  เปิดใช้งานอุปกรณ์ในโหมดอัตโนมัติ (AUTO)
                </h3>
                <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">
                  ปิดอุปกรณ์ที่ไม่ต้องการให้ทำงานระหว่างการทดลอง — โหมด Manual ยังทดสอบได้ตามปกติ
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                {
                  key: 'en_heat' as const,
                  label: 'ฮีตเตอร์ (HEAT)',
                  sub: 'ทำความร้อนเมื่อต่ำกว่าเป้า',
                  icon: Flame,
                  activeCard: 'border-[#EA580C]/60 bg-[#EA580C]/12',
                  activeIcon: 'bg-[#EA580C] text-white',
                  activePill: 'bg-[#EA580C] text-white',
                  activeSwitch: 'bg-[#EA580C]',
                },
                {
                  key: 'en_cool' as const,
                  label: 'คอมเพรสเซอร์ (COOL)',
                  sub: 'ทำความเย็นเมื่อสูงกว่าเป้า',
                  icon: Snowflake,
                  activeCard: 'border-[#0284C7]/60 bg-[#0284C7]/12',
                  activeIcon: 'bg-[#0284C7] text-white',
                  activePill: 'bg-[#0284C7] text-white',
                  activeSwitch: 'bg-[#0284C7]',
                },
                {
                  key: 'en_hum' as const,
                  label: 'เพิ่มความชื้น (HUMID)',
                  sub: 'พ่นหมอกเมื่อความชื้นต่ำ',
                  icon: Droplets,
                  activeCard: 'border-[#0891B2]/60 bg-[#0891B2]/12',
                  activeIcon: 'bg-[#0891B2] text-white',
                  activePill: 'bg-[#0891B2] text-white',
                  activeSwitch: 'bg-[#0891B2]',
                },
                {
                  key: 'en_exh' as const,
                  label: 'ลดความชื้น (EXHAUST)',
                  sub: 'ดูดอากาศเมื่อความชื้นสูง',
                  icon: Fan,
                  activeCard: 'border-[#7C3AED]/60 bg-[#7C3AED]/12',
                  activeIcon: 'bg-[#7C3AED] text-white',
                  activePill: 'bg-[#7C3AED] text-white',
                  activeSwitch: 'bg-[#7C3AED]',
                },
              ]).map((item) => {
                const enabled = draft[item.key] !== 0;
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleAutoEnable(item.key)}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.99]',
                      enabled
                        ? item.activeCard
                        : 'border-[#334155] bg-[#0F172A]/80 opacity-80 hover:border-[#475569]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                          enabled ? item.activeIcon : 'bg-[#1E293B] text-[#64748B]',
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className={cn('truncate text-xs font-extrabold', enabled ? 'text-[#F8FAFC]' : 'text-[#94A3B8]')}>
                          {item.label}
                        </p>
                        <p className="truncate text-[10px] text-[#94A3B8]">
                          {enabled ? item.sub : 'ปิดไว้ในโหมดอัตโนมัติ'}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={cn(
                        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
                        enabled ? item.activeSwitch : 'bg-[#334155]',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block size-3.5 rounded-full bg-white shadow transition-transform',
                          enabled ? 'translate-x-[18px]' : 'translate-x-[3px]',
                        )}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Anti-Mold Idle Ventilation Card (active while PAUSED) */}
          <div className="space-y-2.5 rounded-xl border border-[#0D9488]/40 bg-[#0D9488]/10 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Fan className={cn('size-4 shrink-0', draft.am_en !== 0 ? 'text-[#2DD4BF]' : 'text-[#64748B]')} />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#F8FAFC]">โหมดป้องกันเชื้อรา (Anti-Mold)</p>
                  <p className="text-[10px] text-[#94A3B8]">ดูดอากาศอัตโนมัติเป็นรอบ ๆ ช่วงที่ไม่ได้ใช้งาน (PAUSED)</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.am_en !== 0}
                onClick={() => {
                  setDraft((prev) => ({ ...prev, am_en: prev.am_en === 0 ? 1 : 0 }));
                  setIsDirty(true);
                }}
                className={cn(
                  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                  draft.am_en !== 0 ? 'bg-[#0D9488]' : 'bg-[#334155]',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-3.5 rounded-full bg-white shadow transition-transform',
                    draft.am_en !== 0 ? 'translate-x-[18px]' : 'translate-x-[3px]',
                  )}
                />
              </button>
            </div>

            {draft.am_en !== 0 && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-[#CBD5E1]">ทุกกี่นาที (10–240)</span>
                    <input
                      type="number"
                      min={10}
                      max={240}
                      step={5}
                      value={draft.am_int ?? 60}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) {
                          setDraft((prev) => ({ ...prev, am_int: v }));
                          setIsDirty(true);
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-[#334155] bg-[#0B1120] px-2.5 text-center font-mono text-sm font-bold text-[#2DD4BF] outline-none focus:border-[#0D9488]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-[#CBD5E1]">ดูดนานกี่นาที (1–15)</span>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      step={1}
                      value={draft.am_dur ?? 3}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) {
                          setDraft((prev) => ({ ...prev, am_dur: v }));
                          setIsDirty(true);
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-[#334155] bg-[#0B1120] px-2.5 text-center font-mono text-sm font-bold text-[#2DD4BF] outline-none focus:border-[#0D9488]"
                    />
                  </label>
                </div>
                <p className="text-[10px] leading-relaxed text-[#99F6E4]/85">
                  หากความชื้น ≥ 75%RH จะเพิ่มความถี่เป็นทุก ≤30 นาที (อย่างน้อย 5 นาที/รอบ) อัตโนมัติ
                </p>
              </>
            )}
          </div>

          {/* Collapsible Remote Wi-Fi Change Section */}
          <div className="overflow-hidden rounded-xl border border-[#334155] bg-[#1E293B]/50">
            <button
              type="button"
              onClick={() => setWifiOpen((v) => !v)}
              aria-expanded={wifiOpen}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#334155]/40"
            >
              <span className="inline-flex items-center gap-2">
                <Wifi className="size-4 text-[#38BDF8]" />
                เปลี่ยนเครือข่าย Wi-Fi ของอุปกรณ์
              </span>
              {wifiOpen ? (
                <ChevronUp className="size-4 text-[#94A3B8]" />
              ) : (
                <ChevronDown className="size-4 text-[#94A3B8]" />
              )}
            </button>

            {wifiOpen && (
              <div className="space-y-3 border-t border-[#334155] p-3.5">
                <p className="text-[11px] leading-relaxed text-[#FDE68A]">
                  ต้องยืนยันรหัส PIN ก่อนสั่งสแกน/เปลี่ยน — หากเชื่อมต่อ Wi-Fi ใหม่ไม่สำเร็จ บอร์ดจะสลับกลับเครือข่ายเดิมอัตโนมัติ (เฟิร์มแวร์ v1.0.30+ รองรับสแกนจากแดชบอร์ด)
                </p>

                {/* Scan Button & Results List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#CBD5E1]">
                      เครือข่าย Wi-Fi ใกล้เคียง
                    </span>
                    <button
                      type="button"
                      disabled={wifiScanning || saving || !deviceOnline}
                      onClick={onScanWifi}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#0284C7]/60 bg-[#0284C7]/20 px-2.5 text-[11px] font-bold text-[#7DD3FC] transition-colors hover:bg-[#0284C7]/35 disabled:opacity-50"
                    >
                      {wifiScanning ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="size-3.5" />
                      )}
                      {wifiScanning ? 'กำลังสแกน...' : 'สแกนหา Wi-Fi'}
                    </button>
                  </div>

                  {wifiScanResults.length > 0 ? (
                    <div className="esp-scroll max-h-40 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-[#334155] bg-[#0B1120] p-1.5">
                      {wifiScanResults.map((net) => {
                        const selected = wifiSsid === net.ssid;
                        const sigColor =
                          net.rssi >= -67
                            ? 'text-[#34D399]'
                            : net.rssi >= -78
                              ? 'text-[#FBBF24]'
                              : 'text-[#F87171]';
                        return (
                          <button
                            key={net.ssid}
                            type="button"
                            onClick={() => {
                              setWifiSsid(net.ssid);
                              setWifiErr(null);
                              if (net.enc) {
                                window.setTimeout(() => wifiPassInputRef.current?.focus(), 40);
                              }
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors',
                              selected
                                ? 'bg-[#0284C7]/25 text-white ring-1 ring-[#38BDF8]/60'
                                : 'text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white',
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Wifi className={cn('size-3.5 shrink-0', sigColor)} />
                              <span className="truncate font-semibold">{net.ssid}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[#94A3B8]">
                              {net.enc && <Lock className="size-3 text-[#64748B]" />}
                              <span className={sigColor}>{net.rssi} dBm</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-[#334155] bg-[#0B1120]/60 px-3 py-2 text-center text-[11px] text-[#64748B]">
                      {wifiScanning
                        ? 'กำลังสั่ง ESP32-S3 สแกนเครือข่ายใกล้เคียง (~3–5 วินาที)...'
                        : wifiScanTs > 0
                          ? 'ไม่พบเครือข่าย Wi-Fi 2.4GHz ในบริเวณนี้'
                          : 'กดปุ่ม "สแกนหา Wi-Fi" แล้วคลิกเลือกชื่อเพื่อกรอก SSID อัตโนมัติ'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="remote-wifi-ssid" className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    ชื่อ Wi-Fi (SSID)
                  </label>
                  <input
                    id="remote-wifi-ssid"
                    type="text"
                    maxLength={32}
                    autoComplete="off"
                    value={wifiSsid}
                    onChange={(e) => {
                      setWifiSsid(e.target.value);
                      if (wifiErr) setWifiErr(null);
                    }}
                    placeholder="กรอกชื่อ Wi-Fi หรือคลิกเลือกจากรายการด้านบน"
                    className="w-full rounded-lg border border-[#334155] bg-[#020617] px-3 py-2 text-sm font-medium text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                  />
                </div>

                <div>
                  <label htmlFor="remote-wifi-pass" className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    รหัสผ่าน Wi-Fi
                  </label>
                  <div className="relative">
                    <input
                      ref={wifiPassInputRef}
                      id="remote-wifi-pass"
                      type={showWifiPass ? 'text' : 'password'}
                      maxLength={63}
                      autoComplete="new-password"
                      value={wifiPass}
                      onChange={(e) => {
                        setWifiPass(e.target.value);
                        if (wifiErr) setWifiErr(null);
                      }}
                      placeholder="เว้นว่างไว้ถ้าเป็น Wi-Fi ไม่มีรหัส"
                      className="w-full rounded-lg border border-[#334155] bg-[#020617] py-2 pr-10 pl-3 text-sm font-medium text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowWifiPass((v) => !v)}
                      aria-label={showWifiPass ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[#94A3B8] hover:text-white"
                    >
                      {showWifiPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                {wifiErr && (
                  <p className="text-[11px] font-medium text-[#FCA5A5]">{wifiErr}</p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleWifiSubmit}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-60"
                  >
                    <Wifi className="size-3.5" />
                    เปลี่ยน Wi-Fi
                  </button>
                </div>
              </div>
            )}
          </div>
          </fieldset>
          {/* Learning Adjust: Temp / Humid Auto-Tune Wizard */}
          {(() => {
            const lrnSt = deviceCfg?.lrn_st ?? 0;
            const lrnPct = Math.max(0, Math.min(100, Math.round(deviceCfg?.lrn_pct ?? 0)));
            const lrnOk = deviceCfg?.lrn_ok === 1;
            const lrnObs = deviceCfg?.lrn_obs ?? 0;
            const lrnEp = deviceCfg?.lrn_ep ?? 0;
            const lrnMx = deviceCfg?.lrn_mx ?? 8;
            const lrnBst = deviceCfg?.lrn_bst ?? 0;
            const lrnCur = deviceCfg?.lrn_cur ?? 0;
            const lrnTsw = deviceCfg?.lrn_tsw ?? 0;
            const lrnHsw = deviceCfg?.lrn_hsw ?? 0;
            const lrnImp = deviceCfg?.lrn_imp ?? 0;
            const lrnRes = deviceCfg?.lrn_res ?? 0;
            const lrnStl = deviceCfg?.lrn_stl === 1;
            const isAiLoop = lrnSt === 6;
            const isLearning = (lrnSt >= 1 && lrnSt <= 3) || isAiLoop;
            const isDone = lrnSt === 4;
            const resText =
              lrnRes === 1 ? 'ใช้ค่าใหม่ (ดีขึ้น)' : lrnRes === 2 ? 'ย้อนกลับค่าเดิม' : 'วัดฐานเดิม';
            const stageLabel =
              lrnSt === 1
                ? `Phase A 1/3 · 32°C (${lrnObs}/2 รอบ)`
                : lrnSt === 2
                  ? `Phase A 2/3 · 20°C (${lrnObs}/2 รอบ)`
                  : lrnSt === 3
                    ? `Phase A 3/3 · 12°C (${lrnObs}/2 รอบ)`
                    : isAiLoop
                      ? `AI ${lrnStl ? 'Settling' : 'Evaluating'} · รอบ ${lrnEp}/${lrnMx} (${resText})`
                      : isDone
                        ? `เสถียรสูงสุดแล้ว ✓${lrnBst > 0 ? ` Best ${lrnBst.toFixed(1)}%` : ''}`
                        : lrnSt === 5
                          ? 'ยกเลิกแล้ว — คืนค่าตั้งเดิมและค่าที่ดีที่สุด'
                          : lrnOk
                            ? `พร้อมใช้งาน${lrnBst > 0 ? ` (Best ${lrnBst.toFixed(1)}%)` : ''}`
                            : 'ยังไม่เคยเทรนปรับจูนอัตโนมัติ';
            return (
              <div
                className={cn(
                  'space-y-2.5 rounded-xl border p-3.5',
                  isAiLoop
                    ? 'border-[#8B5CF6]/60 bg-[#8B5CF6]/10'
                    : isLearning
                      ? 'border-[#0284C7]/60 bg-[#0284C7]/10'
                      : isDone || lrnOk
                        ? 'border-[#10B981]/50 bg-[#10B981]/10'
                        : 'border-[#334155] bg-[#1E293B]/50',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <RefreshCw
                      className={cn(
                        'size-4 shrink-0',
                        isAiLoop
                          ? 'animate-spin text-[#C4B5FD]'
                          : isLearning
                            ? 'animate-spin text-[#38BDF8]'
                            : isDone || lrnOk
                              ? 'text-[#34D399]'
                              : 'text-[#2DD4BF]',
                      )}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#F8FAFC]">
                        AI Learning Adjust: Temp / Humid
                      </p>
                      <p className="text-[11px] text-[#CBD5E1]">{stageLabel}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={saving || !deviceOnline}
                    onClick={isLearning ? onLearnStop : onLearnStart}
                    className={cn(
                      'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11px] font-extrabold transition-colors disabled:opacity-50',
                      isLearning
                        ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                        : 'bg-[#0F766E] text-white hover:bg-[#115E59]',
                    )}
                  >
                    {isLearning ? 'หยุด & คืนค่าที่ดีสุด' : isDone ? 'เทรนใหม่' : 'เริ่ม AI Auto-Tune'}
                  </button>
                </div>

                {(isLearning || isDone || lrnPct > 0) && (
                  <div className="space-y-1">
                    <div className="relative h-4 w-full overflow-hidden rounded-full border border-[#334155]/70 bg-[#0B1120]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          isDone ? 'bg-[#10B981]' : isAiLoop ? 'bg-[#8B5CF6]' : 'bg-[#38BDF8]',
                        )}
                        style={{ width: `${isDone ? 100 : Math.max(2, lrnPct)}%` }}
                      />
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
                        {isDone ? '100%' : `${lrnPct}%`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[10px] text-[#94A3B8]">
                      <span>32°→20°→12°C → AI Train/Test ({lrnMx} รอบ)</span>
                      <span className="flex items-center gap-2 tabular-nums">
                        {isLearning && getLearnEtaLabel(deviceCfg) && (
                          <span className="text-[#FDE68A]">{getLearnEtaLabel(deviceCfg)}</span>
                        )}
                        <span className="font-bold text-[#F8FAFC]">{isDone ? '100%' : `${lrnPct}%`}</span>
                      </span>
                    </div>
                  </div>
                )}

                {(lrnBst > 0 || lrnCur > 0) && (
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#334155]/70 bg-[#0B1120]/70 px-2.5 py-1.5 text-center font-mono text-[10px] text-[#CBD5E1]">
                    <div>
                      <span className="text-[#64748B]">Best </span>
                      <strong className="text-[#34D399]">{lrnBst > 0 ? `${lrnBst.toFixed(1)}%` : '--'}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">Last </span>
                      <strong className="text-[#C4B5FD]">{lrnCur > 0 ? `${lrnCur.toFixed(1)}%` : '--'}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">ดีขึ้น </span>
                      <strong className="text-[#FBBF24]">{lrnImp} ครั้ง</strong>
                    </div>
                  </div>
                )}

                {deviceCfg?.lrn_hk !== undefined && (
                  <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#334155]/70 bg-[#0B1120]/70 px-2 py-1.5 text-center font-mono text-[10px] text-[#CBD5E1]">
                    <div>
                      <span className="text-[#64748B]">HK </span>
                      <strong className="text-[#FBBF24]">{deviceCfg.lrn_hk.toFixed(2)}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">CK </span>
                      <strong className="text-[#38BDF8]">{(deviceCfg.lrn_ck ?? 0).toFixed(2)}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">CS </span>
                      <strong className="text-[#A78BFA]">{(deviceCfg.lrn_cs ?? 0.45).toFixed(2)}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">Hum </span>
                      <strong className="text-[#2DD4BF]">{(deviceCfg.lrn_hr ?? 0).toFixed(1)}</strong>
                    </div>
                  </div>
                )}

                {lrnBst > 0 && (lrnTsw > 0 || lrnHsw > 0) && (
                  <p className="text-center font-mono text-[10px] text-[#94A3B8]">
                    Best Swing: T {lrnTsw.toFixed(2)}°C | H {lrnHsw.toFixed(1)}%RH
                  </p>
                )}
              </div>
            );
          })()}

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#334155] bg-[#1E293B]/50 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <Download className="size-4 shrink-0 text-[#38BDF8]" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F8FAFC]">อัปเดตเฟิร์มแวร์ (OTA)</p>
                <p className="truncate text-[10px] text-[#94A3B8]">ตรวจสอบเวอร์ชันล่าสุดและสั่งอัปเดตระยะไกล</p>
              </div>
            </div>
            <button
              type="button"
              disabled={isLearningActive}
              onClick={() => {
                onClose();
                onOpenOta();
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#0284C7]/60 bg-[#0284C7]/20 px-2.5 text-[11px] font-bold text-[#7DD3FC] transition-colors hover:bg-[#0284C7]/35 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="size-3.5" />
              เช็ก / อัปเดต
            </button>
          </div>
        </form>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#334155] bg-[#1E293B] px-3 py-3 sm:px-5">
          <button
            type="button"
            disabled={isLearningActive}
            onClick={() => {
              setDraft((prev) => ({
                ...prev,
                t_set: DEFAULT_DEVICE_CONFIG.t_set,
                t_hys: DEFAULT_DEVICE_CONFIG.t_hys,
                h_set: DEFAULT_DEVICE_CONFIG.h_set,
                h_hys: DEFAULT_DEVICE_CONFIG.h_hys,
                en_heat: 1,
                en_cool: 1,
                en_hum: 1,
                en_exh: 1,
              }));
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
              disabled={saving || isLearningActive}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="size-3.5" />
              {saving ? 'กำลังส่ง...' : 'บันทึกไปยังอุปกรณ์'}
            </button>
          </div>
        </div>
      </div>

      {pickerKey && (() => {
        const meta: Record<
          't_set' | 't_hys' | 'h_set' | 'h_hys',
          { label: string; hint: string; unit: string; min: number; max: number; step: number; accent: 'amber' | 'cyan' }
        > = {
          t_set: { label: 'อุณหภูมิเป้าหมาย', hint: 'ค่ากลางที่ต้องการควบคุมภายในตู้', unit: '°C', min: 5, max: 48, step: 0.1, accent: 'amber' },
          t_hys: { label: 'กรอบอุณหภูมิ (±Hys)', hint: 'ช่วงที่ยอมรับได้รอบเป้าหมาย', unit: '°C', min: 0.2, max: 3, step: 0.1, accent: 'amber' },
          h_set: { label: 'ความชื้นเป้าหมาย', hint: 'ค่าความชื้นสัมพัทธ์ที่ต้องการ', unit: '%RH', min: 20, max: 95, step: 1, accent: 'cyan' },
          h_hys: { label: 'กรอบความชื้น (±Hys)', hint: 'ช่วงที่ยอมรับได้รอบเป้าหมายความชื้น', unit: '%RH', min: 1, max: 15, step: 1, accent: 'cyan' },
        };
        const m = meta[pickerKey];
        return (
          <NumberWheelPicker
            open={true}
            label={m.label}
            hint={m.hint}
            unit={m.unit}
            value={draft[pickerKey]}
            min={m.min}
            max={m.max}
            step={m.step}
            accent={m.accent}
            onClose={() => setPickerKey(null)}
            onConfirm={(v) => {
              update(pickerKey, v);
              setPickerKey(null);
            }}
          />
        );
      })()}
    </div>
  );
}
