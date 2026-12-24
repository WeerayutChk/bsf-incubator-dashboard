import { Droplets, Flame, Pause, Play, Snowflake, Wifi } from 'lucide-react';
import { cn } from '../lib/cn';
import { formatUptime, getWifiBars } from '../lib/theme';
import type { TelemetryPoint, TelemetryStats } from '../types/telemetry';

interface ActuatorStripProps {
  latest: TelemetryPoint | null;
  stats: TelemetryStats;
  deviceOnline: boolean;
  isDemo: boolean;
}

export function ActuatorStrip({ latest, stats, deviceOnline, isDemo }: ActuatorStripProps) {
  const state = latest?.st ?? 'PAUSED';
  const isRunning = state !== 'PAUSED' && state !== 'SENS_ERR' && state !== 'TEST' && latest !== null;
  const heatOn = Boolean(latest?.heat);
  const coolOn = Boolean(latest?.cool);
  const humidOn = Boolean(latest?.humid);
  const rssi = latest?.rssi ?? 0;
  const wifi = getWifiBars(rssi, isDemo || deviceOnline);

  return (
    <section
      aria-label="สถานะการทำงานของอุปกรณ์"
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5"
    >
      {/* System Mode (matches btn_run green RUNNING / red PAUSED) */}
      <div
        className={cn(
          'col-span-2 flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-colors lg:col-span-1',
          isRunning
            ? 'border-[#10B981]/50 bg-[#10B981]/15'
            : 'border-[#EF4444]/50 bg-[#EF4444]/15',
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm',
              isRunning ? 'bg-[#10B981]' : 'bg-[#EF4444]',
            )}
          >
            {isRunning ? <Play className="size-5 fill-current" /> : <Pause className="size-5 fill-current" />}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              SYSTEM
            </p>
            <p
              className={cn(
                'truncate text-sm font-extrabold tracking-wide sm:text-base',
                isRunning ? 'text-[#34D399]' : 'text-[#F87171]',
              )}
            >
              {isRunning ? 'RUNNING' : state === 'SENS_ERR' ? 'SENS ERR' : 'PAUSED'}
            </p>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#CBD5E1] tabular-nums lg:hidden">
          UP {formatUptime(latest?.up ?? 0)}
        </span>
      </div>

      {/* Heater Relay */}
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all sm:px-4',
          heatOn
            ? 'border-[#EA580C]/60 bg-[#EA580C]/15 shadow-sm shadow-[#EA580C]/10'
            : 'border-[#334155] bg-[#1E293B]',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            heatOn ? 'animate-esp-peltier bg-[#EA580C] text-white' : 'bg-[#0F172A] text-[#64748B]',
          )}
        >
          <Flame className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            HEATER
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', heatOn ? 'text-[#FB923C]' : 'text-[#CBD5E1]')}>
              {heatOn ? 'ON' : state === 'HEAT_REST' ? 'REST' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.heatPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Compressor / Cool Relay */}
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all sm:px-4',
          coolOn
            ? 'border-[#0284C7]/60 bg-[#0284C7]/15 shadow-sm shadow-[#0284C7]/10'
            : 'border-[#334155] bg-[#1E293B]',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            coolOn ? 'animate-esp-peltier bg-[#0284C7] text-white' : 'bg-[#0F172A] text-[#64748B]',
          )}
        >
          <Snowflake className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            COMPRESSOR
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', coolOn ? 'text-[#38BDF8]' : 'text-[#CBD5E1]')}>
              {coolOn ? 'ON' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.coolPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Humidifier Relay */}
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all sm:px-4',
          humidOn
            ? 'border-[#0891B2]/60 bg-[#0891B2]/15 shadow-sm shadow-[#0891B2]/10'
            : 'border-[#334155] bg-[#1E293B]',
        )}
      >
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            humidOn ? 'animate-esp-humid bg-[#0891B2] text-white' : 'bg-[#0F172A] text-[#64748B]',
          )}
        >
          <Droplets className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            HUMIDIFIER
          </p>
          <div className="flex items-baseline justify-between gap-1">
            <span className={cn('text-sm font-extrabold sm:text-base', humidOn ? 'text-[#22D3EE]' : 'text-[#CBD5E1]')}>
              {humidOn ? 'ON' : 'OFF'}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {stats.humidPct.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Uptime & Wi-Fi RSSI */}
      <div className="flex items-center gap-3 rounded-xl border border-[#334155] bg-[#1E293B] px-3.5 py-3 sm:px-4">
        <div
          style={{ color: wifi.color === '#334155' ? '#64748B' : wifi.color }}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A]"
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
            <span className="hidden font-mono text-[11px] text-[#94A3B8] tabular-nums xl:inline">
              {formatUptime(latest?.up ?? 0)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
