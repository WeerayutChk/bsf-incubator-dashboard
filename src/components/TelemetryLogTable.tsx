import { useMemo, useState } from 'react';
import { Download, Terminal } from 'lucide-react';
import { cn } from '../lib/cn';
import { formatThaiDateTime, getStateTagStyle, isValidHum, isValidTemp } from '../lib/theme';
import type { TelemetryPoint } from '../types/telemetry';

interface TelemetryLogTableProps {
  rows: TelemetryPoint[];
  totalRows: number;
}

const STATE_FILTERS = ['ALL', 'HEAT_ON', 'HEAT_REST', 'COOL', 'DEFROST', 'IDLE', 'WAIT_HEAT', 'WAIT_COOL', 'PAUSED'] as const;

export function TelemetryLogTable({ rows, totalRows }: TelemetryLogTableProps) {
  const [stateFilter, setStateFilter] = useState<string>('ALL');

  const displayRows = useMemo(() => {
    const rev = [...rows].reverse();
    const filtered = stateFilter === 'ALL' ? rev : rev.filter((r) => r.st === stateFilter);
    return filtered.slice(0, 80);
  }, [rows, stateFilter]);

  const handleExportCsv = () => {
    const header = 'Timestamp,Uptime_s,FW,Temp_C,Hum_RH,Target_T,Target_H,State,Heat_On,Cool_On,Humid_On,RSSI_dBm,Exhaust_On,Humid_Lvl,dT_cpm,dH_rpm,Wait_s';
    const lines = rows.map((r) =>
      [
        r.ts,
        r.up,
        r.fw,
        r.t,
        r.h,
        r.t_set,
        r.h_set,
        r.st,
        r.heat ? 1 : 0,
        r.cool ? 1 : 0,
        r.humid ? 1 : 0,
        r.rssi,
        r.exh ? 1 : 0,
        r.h_lvl ?? 0,
        r.dt ?? '',
        r.dh ?? '',
        r.wait_s ?? 0,
      ].join(','),
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bsf-incubator-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="บันทึกการทำงานล่าสุดจาก Google Sheet"
      className="flex flex-col gap-3 rounded-2xl border border-[#334155] bg-[#1E293B] p-3.5 shadow-lg shadow-black/25 sm:p-5"
    >
      {/* Header matching ESP32 Debug/Task Manager */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-[#4ADE80]" />
          <h2 className="text-sm font-extrabold tracking-wider text-[#F8FAFC] sm:text-base">
            TELEMETRY LOG
          </h2>
          <span className="rounded-md border border-[#334155] bg-[#0F172A] px-2 py-0.5 font-mono text-[11px] font-medium text-[#94A3B8] tabular-nums">
            {totalRows.toLocaleString()} แถวในชีต
          </span>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={rows.length === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0F172A] px-3 text-xs font-bold text-[#CBD5E1] transition-all hover:border-[#38BDF8] hover:text-white active:scale-[0.98] disabled:opacity-50"
        >
          <Download className="size-3.5" />
          Export CSV
        </button>
      </div>

      {/* State Filter Pills */}
      <div className="esp-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATE_FILTERS.map((f) => {
          const active = stateFilter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setStateFilter(f)}
              className={cn(
                'shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition-colors',
                active
                  ? 'bg-[#0284C7] text-white'
                  : 'border border-[#334155] bg-[#0F172A] text-[#94A3B8] hover:text-[#F8FAFC]',
              )}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* Dark Console Table Container (#020617 matches ESP32 console_box) */}
      <div className="esp-scroll max-h-[340px] overflow-auto rounded-xl border border-[#334155] bg-[#020617]">
        <table className="w-full min-w-[680px] border-collapse text-left font-mono text-xs">
          <thead className="sticky top-0 z-10 border-b border-[#334155] bg-[#0F172A] text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <tr>
              <th className="px-3 py-2.5">เวลา</th>
              <th className="px-3 py-2.5">อุณหภูมิ</th>
              <th className="px-3 py-2.5">ความชื้น</th>
              <th className="px-3 py-2.5">เป้าหมาย</th>
              <th className="px-3 py-2.5">สถานะ</th>
              <th className="px-3 py-2.5 text-center">Heat</th>
              <th className="px-3 py-2.5 text-center">Cool</th>
              <th className="px-3 py-2.5 text-center">Humid</th>
              <th className="px-3 py-2.5 text-center">Exh</th>
              <th className="px-3 py-2.5 text-center">Lvl</th>
              <th className="px-3 py-2.5 text-right">RSSI</th>
              <th className="px-3 py-2.5 text-right">FW</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E293B] tabular-nums">
            {displayRows.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-4 py-8 text-center text-[#64748B]">
                  ไม่มีรายการข้อมูลสำหรับตัวกรองนี้
                </td>
              </tr>
            ) : (
              displayRows.map((row, idx) => {
                const tag = getStateTagStyle(row.st);
                const tOk = isValidTemp(row.t);
                const hOk = isValidHum(row.h);
                return (
                  <tr
                    key={`${row.ts}-${idx}`}
                    className={cn(
                      'transition-colors hover:bg-[#1E293B]/60',
                      idx % 2 === 0 ? 'bg-transparent' : 'bg-[#0B1120]/60',
                    )}
                  >
                    <td className="whitespace-nowrap px-3 py-2 text-[#CBD5E1]">
                      {formatThaiDateTime(row.ts)}
                    </td>
                    <td className={cn('whitespace-nowrap px-3 py-2 font-bold', tOk ? 'text-[#F59E0B]' : 'text-[#F87171]')}>
                      {tOk ? `${row.t.toFixed(2)} °C` : 'ERR'}
                    </td>
                    <td className={cn('whitespace-nowrap px-3 py-2 font-bold', hOk ? 'text-[#38BDF8]' : 'text-[#F87171]')}>
                      {hOk ? `${row.h.toFixed(2)} %` : 'ERR'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[#94A3B8]">
                      {row.t_set.toFixed(1)}° / {Math.round(row.h_set)}%
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span
                        style={{
                          backgroundColor: tag.bg,
                          color: tag.text,
                          borderColor: tag.border,
                        }}
                        className="inline-flex rounded border px-2 py-0.5 text-[10px] font-bold"
                      >
                        {row.st}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={cn(
                          'inline-block size-2.5 rounded-full',
                          row.heat ? 'bg-[#EA580C]' : 'bg-[#334155]',
                        )}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={cn(
                          'inline-block size-2.5 rounded-full',
                          row.cool ? 'bg-[#0284C7]' : 'bg-[#334155]',
                        )}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={cn(
                          'inline-block size-2.5 rounded-full',
                          row.humid ? 'bg-[#06B6D4]' : 'bg-[#334155]',
                        )}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={cn(
                          'inline-block size-2.5 rounded-full',
                          row.exh ? 'bg-[#7C3AED]' : 'bg-[#334155]',
                        )}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-center text-[#94A3B8]">
                      {row.h_lvl ? `L${row.h_lvl}` : '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-[#CBD5E1]">{row.rssi} dBm</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-[#64748B]">{row.fw}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
