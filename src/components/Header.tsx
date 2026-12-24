import { RefreshCw, Settings } from 'lucide-react';
import { WifiBars } from './WifiBars';
import { cn } from '../lib/cn';
import type { ConnectionMode } from '../types/telemetry';

interface HeaderProps {
  sensorOk: boolean;
  deviceOnline: boolean;
  wsConnected?: boolean;
  rssi: number;
  fw: string;
  mode: ConnectionMode;
  isFetching: boolean;
  lastUpdatedText: string;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

export function Header({
  sensorOk,
  deviceOnline,
  wsConnected = false,
  rssi,
  fw,
  mode,
  isFetching,
  lastUpdatedText,
  onRefresh,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-[#334155] bg-[#1E293B]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-5 lg:px-6">
        {/* Left: Brand Title matching ESP32 header */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#334155] bg-[#0F172A] sm:size-9">
            <svg viewBox="0 0 32 32" className="size-5 sm:size-6" aria-hidden="true">
              <path
                d="M7 22 A11 11 0 1 1 25 22"
                fill="none"
                stroke="#334155"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M7 22 A11 11 0 0 1 21 6.8"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="16" cy="17" r="2.8" fill="#34D399" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-extrabold tracking-wide text-[#F8FAFC] sm:text-base lg:text-lg">
                BSF INCUBATOR
              </h1>
              {fw && (
                <span className="hidden rounded border border-[#334155] bg-[#0F172A] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8] sm:inline-flex">
                  v{fw}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#94A3B8] sm:text-xs">
              {mode === 'demo' ? 'โหมดตัวอย่าง (Preview)' : `อัปเดตล่าสุด: ${lastUpdatedText}`}
            </p>
          </div>
        </div>

        {/* Right: Status badges + Wi-Fi 4-bar + Refresh + Settings */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* LIVE / DEMO / OFFLINE Pill */}
          <span
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-full border px-2 text-[11px] font-bold tracking-wide sm:h-8 sm:px-2.5 sm:text-xs',
              mode === 'live' && deviceOnline
                ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]'
                : mode === 'live' && !deviceOnline
                  ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#F87171]'
                  : mode === 'demo'
                    ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#F87171]',
            )}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                mode === 'live' && deviceOnline
                  ? 'animate-esp-live bg-[#34D399]'
                  : mode === 'demo'
                    ? 'bg-[#FBBF24]'
                    : 'bg-[#F87171]',
              )}
            />
            <span className="hidden min-[420px]:inline">
              {mode === 'live'
                ? deviceOnline
                  ? wsConnected
                    ? 'LIVE WS'
                    : 'LIVE'
                  : 'OFFLINE'
                : mode === 'demo'
                  ? 'DEMO'
                  : 'ERROR'}
            </span>
          </span>

          {/* SHT Sensor Badge (matches lbl_sensor_badge) */}
          <span
            className={cn(
              'hidden font-mono text-xs font-bold sm:inline-flex',
              sensorOk ? 'text-[#34D399]' : 'text-[#F87171]',
            )}
          >
            {sensorOk ? 'SHT: OK' : 'SHT: ERR!'}
          </span>

          {/* Wi-Fi 4-bar Indicator */}
          <div className="hidden rounded-lg border border-[#334155] bg-[#0F172A]/70 px-2 py-1.5 min-[380px]:flex">
            <WifiBars rssi={rssi} online={mode === 'demo' || deviceOnline} />
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            title="ดึงข้อมูลล่าสุดทันที"
            aria-label="รีเฟรชข้อมูล"
            className="inline-flex size-9 items-center justify-center rounded-lg border border-[#334155] bg-[#0F172A]/80 text-[#CBD5E1] transition-all duration-200 hover:border-[#38BDF8] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:opacity-60 sm:size-10"
          >
            <RefreshCw className={cn('size-4', isFetching && 'animate-spin text-[#38BDF8]')} />
          </button>

          {/* Settings / Data Source Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="ศูนย์การตั้งค่าอุปกรณ์"
            aria-label="ศูนย์การตั้งค่าอุปกรณ์"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#334155] bg-[#334155] px-2.5 text-xs font-bold text-[#F8FAFC] transition-all duration-200 hover:bg-[#475569] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:h-10 sm:px-3.5 sm:text-sm"
          >
            <Settings className="size-4" />
            <span className="hidden md:inline">ตั้งค่า</span>
          </button>
        </div>
      </div>
    </header>
  );
}
