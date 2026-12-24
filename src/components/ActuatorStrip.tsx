import { Droplets, Flame, Loader2, Lock, Pause, Play, Settings, Snowflake, Wifi } from 'lucide-react';
import { cn } from '../lib/cn';
import { formatUptime, getWifiBars } from '../lib/theme';
import type { PendingCommand, RemoteCommand, TelemetryPoint, TelemetryStats } from '../types/telemetry';

interface ActuatorStripProps {
  latest: TelemetryPoint | null;
  stats: TelemetryStats;
  deviceOnline: boolean;
  isDemo: boolean;
  pendingCmd: PendingCommand | null;
  hasSessionPin: boolean;
  onSendCommand: (cmd: RemoteCommand, label: string) => void;
  onOpenDeviceInfo: () => void;
  onOpenSettings: () => void;
  onBlockedManual: () => void;
}

export function ActuatorStrip({
  latest,
  stats,
  deviceOnline,
  isDemo,
  pendingCmd,
  hasSessionPin,
  onSendCommand,
  onOpenDeviceInfo,
  onOpenSettings,
  onBlockedManual,
}: ActuatorStripProps) {
  const state = latest?.st ?? 'PAUSED';
  const isRunning = state !== 'PAUSED' && state !== 'SENS_ERR' && state !== 'TEST' && latest !== null;
  const heatOn = Boolean(latest?.heat);
  const coolOn = Boolean(latest?.cool);
  const humidOn = Boolean(latest?.humid);
  const rssi = latest?.rssi ?? 0;
  const wifi = getWifiBars(rssi, isDemo || deviceOnline);

  const isPendingSystem = pendingCmd?.type === 'set_run';
  const isPendingHeat = pendingCmd?.type === 'manual' && pendingCmd.target === 'heat';
  const isPendingCool = pendingCmd?.type === 'manual' && pendingCmd.target === 'cool';
  const isPendingHumid = pendingCmd?.type === 'manual' && pendingCmd.target === 'humid';

  const handleSystemClick = () => {
    const nextRun = !isRunning;
    onSendCommand(
      { type: 'set_run', value: nextRun ? 1 : 0 },
      nextRun ? 'SYSTEM → RUNNING (เริ่มทำงานอัตโนมัติ)' : 'SYSTEM → PAUSED (หยุดชั่วคราว)',
    );
  };

  const handleManualClick = (target: 'heat' | 'cool' | 'humid', currentOn: boolean) => {
    if (isRunning) {
      onBlockedManual();
      return;
    }
    const nextOn = !currentOn;
    const names = { heat: 'HEATER', cool: 'COMPRESSOR', humid: 'HUMIDIFIER' };
    onSendCommand(
      { type: 'manual', target, value: nextOn ? 1 : 0 },
      `MANUAL ${names[target]} → ${nextOn ? 'ON' : 'OFF'}`,
    );
  };

  return (
    <section
      aria-label="ปุ่มควบคุมและสถานะการทำงานของอุปกรณ์"
      className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:gap-3 xl:grid-cols-6"
    >
      {/* 1. System Mode Button (RUNNING / PAUSED) */}
      <button
        type="button"
        onClick={handleSystemClick}
        disabled={Boolean(pendingCmd)}
        title={isRunning ? 'กดเพื่อหยุดระบบชั่วคราว (PAUSED)' : 'กดเพื่อเริ่มระบบอัตโนมัติ (RUNNING)'}
        className={cn(
          'group col-span-2 flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:cursor-wait disabled:opacity-80 md:col-span-1 xl:px-3',
          isRunning
            ? 'border-[#10B981]/50 bg-[#10B981]/15 hover:border-[#10B981] hover:bg-[#10B981]/22'
            : 'border-[#EF4444]/50 bg-[#EF4444]/15 hover:border-[#EF4444] hover:bg-[#EF4444]/22',
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-transform group-hover:scale-105',
              isRunning ? 'bg-[#10B981]' : 'bg-[#EF4444]',
            )}
          >
            {isPendingSystem ? (
              <Loader2 className="size-5 animate-spin" />
            ) : isRunning ? (
              <Play className="size-5 fill-current" />
            ) : (
              <Pause className="size-5 fill-current" />
            )}
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              SYSTEM
              {!hasSessionPin && !isDemo && <Lock className="size-2.5 opacity-70" />}
            </p>
            <p
              className={cn(
                'truncate text-sm font-extrabold tracking-wide sm:text-base',
                isRunning ? 'text-[#34D399]' : 'text-[#F87171]',
              )}
            >
              {isPendingSystem
                ? 'กำลังส่ง...'
                : isRunning
                  ? 'RUNNING'
                  : state === 'SENS_ERR'
                    ? 'SENS ERR'
                    : 'PAUSED'}
            </p>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#CBD5E1] tabular-nums md:hidden">
          UP {formatUptime(latest?.up ?? 0)}
        </span>
      </button>

      {/* 2. Heater Relay Button */}
      <button
        type="button"
        onClick={() => handleManualClick('heat', heatOn)}
        disabled={Boolean(pendingCmd)}
        title={isRunning ? 'ต้องกด PAUSED ที่ SYSTEM ก่อนเพื่อทดสอบรีเลย์' : 'กดเพื่อสลับ Heater ON/OFF'}
        className={cn(
          'group flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] disabled:cursor-wait disabled:opacity-80 sm:px-4 xl:gap-2.5 xl:px-3',
          heatOn
            ? 'border-[#EA580C]/70 bg-[#EA580C]/15 shadow-sm shadow-[#EA580C]/10 hover:border-[#EA580C]'
            : 'border-[#334155] bg-[#1E293B] hover:border-[#EA580C]/60 hover:bg-[#243247]',
          isRunning && 'opacity-90',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            heatOn ? 'animate-esp-peltier bg-[#EA580C] text-white' : 'bg-[#0F172A] text-[#64748B] group-hover:text-[#FB923C]',
          )}
        >
          {isPendingHeat ? <Loader2 className="size-5 animate-spin text-[#FB923C]" /> : <Flame className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            HEATER
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', heatOn ? 'text-[#FB923C]' : 'text-[#CBD5E1]')}>
              {isPendingHeat ? '...' : heatOn ? 'ON' : state === 'HEAT_REST' ? 'REST' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.heatPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </button>

      {/* 3. Compressor / Cool Relay Button */}
      <button
        type="button"
        onClick={() => handleManualClick('cool', coolOn)}
        disabled={Boolean(pendingCmd)}
        title={isRunning ? 'ต้องกด PAUSED ที่ SYSTEM ก่อนเพื่อทดสอบรีเลย์' : 'กดเพื่อสลับ Compressor ON/OFF'}
        className={cn(
          'group flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] disabled:cursor-wait disabled:opacity-80 sm:px-4 xl:gap-2.5 xl:px-3',
          coolOn
            ? 'border-[#0284C7]/70 bg-[#0284C7]/15 shadow-sm shadow-[#0284C7]/10 hover:border-[#0284C7]'
            : 'border-[#334155] bg-[#1E293B] hover:border-[#0284C7]/60 hover:bg-[#243247]',
          isRunning && 'opacity-90',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            coolOn ? 'animate-esp-peltier bg-[#0284C7] text-white' : 'bg-[#0F172A] text-[#64748B] group-hover:text-[#38BDF8]',
          )}
        >
          {isPendingCool ? <Loader2 className="size-5 animate-spin text-[#38BDF8]" /> : <Snowflake className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            COMPRESSOR
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', coolOn ? 'text-[#38BDF8]' : 'text-[#CBD5E1]')}>
              {isPendingCool ? '...' : coolOn ? 'ON' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.coolPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </button>

      {/* 4. Humidifier Relay Button */}
      <button
        type="button"
        onClick={() => handleManualClick('humid', humidOn)}
        disabled={Boolean(pendingCmd)}
        title={isRunning ? 'ต้องกด PAUSED ที่ SYSTEM ก่อนเพื่อทดสอบรีเลย์' : 'กดเพื่อสลับเครื่องพ่นหมอก ON/OFF'}
        className={cn(
          'group flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0891B2] disabled:cursor-wait disabled:opacity-80 sm:px-4 xl:gap-2.5 xl:px-3',
          humidOn
            ? 'border-[#0891B2]/70 bg-[#0891B2]/15 shadow-sm shadow-[#0891B2]/10 hover:border-[#0891B2]'
            : 'border-[#334155] bg-[#1E293B] hover:border-[#0891B2]/60 hover:bg-[#243247]',
          isRunning && 'opacity-90',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            humidOn ? 'animate-esp-humid bg-[#0891B2] text-white' : 'bg-[#0F172A] text-[#64748B] group-hover:text-[#22D3EE]',
          )}
        >
          {isPendingHumid ? <Loader2 className="size-5 animate-spin text-[#22D3EE]" /> : <Droplets className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            HUMIDIFIER
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', humidOn ? 'text-[#22D3EE]' : 'text-[#CBD5E1]')}>
              {isPendingHumid ? '...' : humidOn ? 'ON' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.humidPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </button>

      {/* 5. Uptime & Wi-Fi Signal Button (Opens Device Diagnostics) */}
      <button
        type="button"
        onClick={onOpenDeviceInfo}
        title="กดเพื่อดูข้อมูลอุปกรณ์และสถานะรีโมท ESP32-S3"
        className="group flex cursor-pointer items-center gap-3 rounded-xl border border-[#334155] bg-[#1E293B] px-3.5 py-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#38BDF8]/60 hover:bg-[#243247] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:px-4 xl:gap-2.5 xl:px-3"
      >
        <div
          style={{ color: wifi.color === '#334155' ? '#64748B' : wifi.color }}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] transition-transform group-hover:scale-105"
        >
          <Wifi className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            SIGNAL / UP
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className="truncate font-mono text-sm font-extrabold text-[#F8FAFC] tabular-nums sm:text-base">
              {latest && latest.rssi !== 0 ? `${latest.rssi}dBm` : '--'}
            </span>
            <span className="hidden font-mono text-[11px] text-[#94A3B8] tabular-nums 2xl:inline">
              {formatUptime(latest?.up ?? 0)}
            </span>
          </div>
        </div>
      </button>

      {/* 6. Device Settings Center Button */}
      <button
        type="button"
        onClick={onOpenSettings}
        title="เปิดศูนย์การตั้งค่าอุปกรณ์ (ช่วงอุณหภูมิ · ฮีตเตอร์ · พ่นหมอก)"
        aria-label="ศูนย์การตั้งค่าอุปกรณ์"
        className="group col-span-2 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#334155] bg-[#1E293B] px-3.5 py-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#38BDF8]/60 hover:bg-[#243247] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:px-4 md:col-span-1 xl:gap-2.5 xl:px-3"
      >
        <div className="flex min-w-0 items-center gap-3 xl:gap-2.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-[#38BDF8] transition-colors group-hover:bg-[#38BDF8]/15 group-hover:text-[#7DD3FC]">
            <Settings className="size-5 transition-transform duration-300 group-hover:rotate-45" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              SETTINGS
            </p>
            <p className="truncate text-sm font-extrabold text-[#F8FAFC] sm:text-base">
              ตั้งค่าอุปกรณ์
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[11px] font-medium text-[#94A3B8] md:hidden">
          อุณหภูมิ · ฮีตเตอร์ · หมอก
        </span>
      </button>
    </section>
  );
}
