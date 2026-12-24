import { useEffect, useRef } from 'react';
import { Cpu, Lock, LockOpen, Settings, Wifi, X } from 'lucide-react';
import { WifiBars } from './WifiBars';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatRelativeTime, formatThaiDateTime, formatUptime, getWifiBars } from '../lib/theme';
import type { PendingCommand, TelemetryPoint } from '../types/telemetry';

interface DeviceInfoModalProps {
  open: boolean;
  latest: TelemetryPoint | null;
  deviceOnline: boolean;
  sensorOk: boolean;
  pinConfigured?: boolean;
  hasSessionPin: boolean;
  pendingCmd: PendingCommand | null;
  onClose: () => void;
  onLockPin: () => void;
  onOpenSettings: () => void;
}

export function DeviceInfoModal({
  open,
  latest,
  deviceOnline,
  sensorOk,
  pinConfigured,
  hasSessionPin,
  pendingCmd,
  onClose,
  onLockPin,
  onOpenSettings,
}: DeviceInfoModalProps) {
  const ref = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  if (!open) return null;

  const rssi = latest?.rssi ?? 0;
  const wifi = getWifiBars(rssi, deviceOnline);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-contain bg-[#020617]/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-info-title"
      onClick={onClose}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3">
          <div className="flex items-center gap-2">
            <Cpu className="size-4 text-[#38BDF8]" />
            <h2 id="device-info-title" className="text-sm font-extrabold text-[#F8FAFC]">
              ข้อมูลอุปกรณ์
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

        <div data-modal-scroll className="esp-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
          {/* Wi-Fi Strength Hero */}
          <div className="flex items-center justify-between rounded-xl border border-[#334155] bg-[#1E293B] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-[#0F172A]">
                <Wifi className="size-5" style={{ color: wifi.color === '#334155' ? '#64748B' : wifi.color }} />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  สัญญาณ Wi-Fi
                </p>
                <p className="font-mono text-base font-extrabold text-[#F8FAFC] tabular-nums">
                  {rssi !== 0 ? `${rssi} dBm` : '--'} <span className="text-xs font-medium text-[#94A3B8]">({wifi.label})</span>
                </p>
              </div>
            </div>
            <WifiBars rssi={rssi} online={deviceOnline} />
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-3">
              <p className="text-[#94A3B8]">สถานะเชื่อมต่อ</p>
              <p className={`mt-0.5 font-bold ${deviceOnline ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                {deviceOnline ? 'ออนไลน์' : 'ออฟไลน์'}
              </p>
            </div>
            <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-3">
              <p className="text-[#94A3B8]">Uptime</p>
              <p className="mt-0.5 font-mono font-bold text-[#F8FAFC] tabular-nums">
                {formatUptime(latest?.up ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-3">
              <p className="text-[#94A3B8]">เซนเซอร์ SHT</p>
              <p className={`mt-0.5 font-mono font-bold ${sensorOk ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                {sensorOk ? 'OK (ปกติ)' : 'ERR! (ขาดการติดต่อ)'}
              </p>
            </div>
            <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-3">
              <p className="text-[#94A3B8]">รีโมทควบคุม (PIN)</p>
              <p className="mt-0.5 font-bold text-[#F8FAFC]">
                {pinConfigured === false ? (
                  <span className="text-[#FBBF24]">ยังไม่ตั้งค่า</span>
                ) : hasSessionPin ? (
                  <span className="inline-flex items-center gap-1 text-[#34D399]">
                    <LockOpen className="size-3.5" /> ปลดล็อกอยู่
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                    <Lock className="size-3.5" /> ล็อกอยู่
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#334155] bg-[#0B1120] px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">อัปเดตล่าสุด</span>
              <span className="font-mono text-[#CBD5E1]">
                {latest?.ts ? formatRelativeTime(latest.ts) : '--'}
                {latest?.fw ? (
                  <span className="ml-1.5 rounded border border-[#334155] bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                    v{latest.fw}
                  </span>
                ) : null}
              </span>
            </div>
            {latest?.ts && (
              <p className="mt-0.5 text-right font-mono text-[11px] text-[#64748B]">
                {formatThaiDateTime(latest.ts)}
              </p>
            )}
          </div>

          {pendingCmd && (
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FDE68A]">
              มีคำสั่งค้างรอ ESP32 ดึงไปทำงาน:{' '}
              <strong className="font-mono">
                {pendingCmd.type === 'set_run'
                  ? pendingCmd.value ? 'SYSTEM RUNNING' : 'SYSTEM PAUSED'
                  : pendingCmd.type === 'set_cfg'
                    ? 'อัปเดตตั้งค่าอุณหภูมิ/ความชื้น'
                    : pendingCmd.type === 'set_wifi'
                      ? `เปลี่ยน Wi-Fi → ${pendingCmd.ssid ?? ''}`
                      : pendingCmd.type === 'scan_wifi'
                        ? 'สแกนหาเครือข่าย Wi-Fi'
                        : `MANUAL ${pendingCmd.target?.toUpperCase()} ${pendingCmd.value ? 'ON' : 'OFF'}`}
              </strong>
            </div>
          )}

          {latest?.fw && latest.fw < '1.0.18' && (
            <div className="rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-2 text-[11px] leading-relaxed text-[#BAE6FD]">
              เฟิร์มแวร์ปัจจุบันคือ <strong className="font-mono">v{latest.fw}</strong> — ต้องอัปเดตเป็น <strong className="font-mono">v1.0.18+</strong> เพื่อให้ ESP32 รับคำสั่งเปิด/ปิดจากหน้าเว็บได้ครับ
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#334155] bg-[#1E293B] px-4 py-3">
          <div className="flex items-center gap-2">
            {hasSessionPin && (
              <button
                type="button"
                onClick={onLockPin}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0F172A] px-3 text-xs font-bold text-[#FCA5A5] transition-colors hover:border-[#EF4444]/50"
              >
                <Lock className="size-3.5" />
                ล็อก PIN
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0F172A] px-3 text-xs font-bold text-[#CBD5E1] transition-colors hover:text-white"
            >
              <Settings className="size-3.5" />
              ตั้งค่า
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-[#334155] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#475569]"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
