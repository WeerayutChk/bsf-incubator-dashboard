import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '../lib/cn';
import { formatThaiDateTime, formatThaiTime, isValidHum, isValidTemp } from '../lib/theme';
import type { ChartMode, TelemetryPoint, TelemetryStats, TimeRange } from '../types/telemetry';

interface HistoryChartCardProps {
  rows: TelemetryPoint[];
  latest: TelemetryPoint | null;
  stats: TelemetryStats;
  mode: ChartMode;
  range: TimeRange;
  onModeChange: (mode: ChartMode) => void;
  onRangeChange: (range: TimeRange) => void;
  loading?: boolean;
}

interface ChartDatum {
  ts: string;
  label: string;
  temp: number | null;
  hum: number | null;
  st: string;
}

const MODE_BUTTONS: { id: ChartMode; label: string; activeClass: string }[] = [
  { id: 'temp', label: 'TEMP', activeClass: 'bg-[#F59E0B] text-[#0F172A]' },
  { id: 'hum', label: 'HUM', activeClass: 'bg-[#0891B2] text-white' },
  { id: 'both', label: 'BOTH', activeClass: 'bg-[#10B981] text-white' },
];

const RANGE_BUTTONS: { id: TimeRange; label: string }[] = [
  { id: '1h', label: '1H' },
  { id: '6h', label: '6H' },
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
];

interface RefLabelProps {
  viewBox?: { x?: number; y?: number; width?: number; height?: number };
  text: string;
  bg: string;
  fg: string;
  side: 'left' | 'right' | 'insideLeft' | 'insideRight';
  border?: string;
  compact?: boolean;
  dy?: number;
  isLiveTag?: boolean;
}

function AxisPillLabel({
  viewBox,
  text,
  bg,
  fg,
  side,
  border,
  compact = false,
  dy = 0,
  isLiveTag = false,
}: RefLabelProps) {
  const vx = viewBox?.x ?? 0;
  const vy = viewBox?.y ?? 0;
  const vw = viewBox?.width ?? 0;
  const h = isLiveTag ? (compact ? 17 : 21) : compact ? 15 : 19;
  const w = isLiveTag
    ? compact
      ? 42
      : 56
    : Math.max(compact ? 38 : 56, text.length * (compact ? 5.3 : 6.7) + (compact ? 8 : 12));

  const labelY = vy + dy;
  let x = vx;
  if (side === 'left') x = vx - w - 2;
  else if (side === 'right') x = vx + vw + (isLiveTag ? 5 : 2);
  else if (side === 'insideLeft') x = vx + (compact ? 4 : 8);
  else if (side === 'insideRight') x = vx + vw - w - (compact ? 4 : 8);

  const rx = compact ? 4 : 5;
  const arrowX = vx + vw;

  return (
    <g>
      {isLiveTag && side === 'right' && (
        <>
          {Math.abs(dy) > 1 && (
            <line
              x1={arrowX}
              y1={vy}
              x2={x - 3}
              y2={labelY}
              stroke={bg}
              strokeWidth={1.3}
              strokeOpacity={0.9}
            />
          )}
          <polygon
            points={`${x - 4},${labelY} ${x + 0.5},${labelY - 3.8} ${x + 0.5},${labelY + 3.8}`}
            fill={bg}
          />
        </>
      )}
      <rect
        x={x}
        y={labelY - h / 2}
        width={w}
        height={h}
        rx={rx}
        fill={bg}
        fillOpacity={isLiveTag ? 1 : 0.92}
        stroke={border ?? (isLiveTag ? '#0F172A' : 'none')}
        strokeWidth={border || isLiveTag ? 1 : 0}
      />
      <text
        x={x + w / 2}
        y={labelY + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={fg}
        fontSize={isLiveTag ? (compact ? 9 : 11) : compact ? 8.5 : 10}
        fontWeight={isLiveTag ? 800 : 700}
        fontFamily="JetBrains Mono, monospace"
      >
        {text}
      </text>
    </g>
  );
}

interface EndpointDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  dataLength: number;
  color: string;
  value?: number | null;
}

function LastPointDot({ cx, cy, index, dataLength, color, value }: EndpointDotProps) {
  if (index !== dataLength - 1 || value === null || value === undefined || cx === undefined || cy === undefined) {
    return null;
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill={color} opacity={0.22} />
      <circle cx={cx} cy={cy} r={4.5} fill={color} stroke="#FFFFFF" strokeWidth={1.6} />
    </g>
  );
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: ChartDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#334155] bg-[#0F172A]/95 px-3 py-2.5 shadow-xl backdrop-blur-md">
      <p className="mb-1.5 font-mono text-[11px] font-medium text-[#94A3B8]">
        {formatThaiDateTime(d.ts)}
      </p>
      <div className="space-y-1 text-xs">
        {d.temp !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
              <span className="size-2 rounded-full bg-[#F59E0B]" />
              Temp
            </span>
            <span className="font-mono font-bold text-[#F59E0B] tabular-nums">
              {d.temp.toFixed(2)} °C
            </span>
          </div>
        )}
        {d.hum !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
              <span className="size-2 rounded-full bg-[#06B6D4]" />
              Hum
            </span>
            <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
              {d.hum.toFixed(2)} %RH
            </span>
          </div>
        )}
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-[#334155] pt-1">
          <span className="text-[#94A3B8]">State</span>
          <span className="font-mono font-semibold text-[#F8FAFC]">{d.st}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Matches ESP32 History Screen (build_graph_screen in ui_manager.h):
 * - Header: HISTORY + TEMP (#F59E0B) / HUM (#0891B2) / BOTH (#10B981)
 * - Plot: #0B1120 inner bg, #263449 grid, #F59E0B temp line, #06B6D4 hum line, #64748B ref line
 * - Stats Strip: NOW | SET | MIN | AVG | MAX
 * - Range selector: 1H / 6H / 24H / 7D (#0284C7 active)
 */
const TEMP_ACTIVE_DOT = { r: 4.5, fill: '#F59E0B', stroke: '#FFFFFF', strokeWidth: 1.5 };
const HUM_ACTIVE_DOT = { r: 4.5, fill: '#06B6D4', stroke: '#FFFFFF', strokeWidth: 1.5 };

export const HistoryChartCard = memo(function HistoryChartCard({
  rows,
  latest,
  stats,
  mode,
  range,
  onModeChange,
  onRangeChange,
  loading = false,
}: HistoryChartCardProps) {
  const showT = mode === 'temp' || mode === 'both';
  const showH = mode === 'hum' || mode === 'both';
  const includeDate = range === '24h' || range === '7d';

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const data = useMemo<ChartDatum[]>(() => {
    return rows.map((r) => ({
      ts: r.ts,
      label: formatThaiTime(r.ts, includeDate),
      temp: isValidTemp(r.t) ? Number(r.t.toFixed(2)) : null,
      hum: isValidHum(r.h) ? Number(r.h.toFixed(2)) : null,
      st: r.st,
    }));
  }, [rows, includeDate]);

  const tSet = latest?.t_set ?? 28;
  const hSet = latest?.h_set ?? 60;

  // Auto-scale Y axes using same padding algorithm as ui_manager.h
  const tDomain = useMemo<[number, number]>(() => {
    if (stats.validCount === 0) return [15, 45];
    const mn = Math.min(stats.tMin, tSet);
    const mx = Math.max(stats.tMax, tSet);
    const pad = Math.max(1.5, (mx - mn) * 0.15);
    let lo = Math.floor((mn - pad) * 10) / 10;
    let hi = Math.ceil((mx + pad) * 10) / 10;
    if (hi - lo < 4) {
      lo -= 2;
      hi += 2;
    }
    return [Number(lo.toFixed(1)), Number(hi.toFixed(1))];
  }, [stats.validCount, stats.tMin, stats.tMax, tSet]);

  const hDomain = useMemo<[number, number]>(() => {
    if (stats.validCount === 0) return [0, 100];
    const mn = Math.min(stats.hMin, hSet);
    const mx = Math.max(stats.hMax, hSet);
    const pad = Math.max(5, (mx - mn) * 0.15);
    let lo = Math.max(0, Math.floor(mn - pad));
    let hi = Math.min(100, Math.ceil(mx + pad));
    if (hi - lo < 10) {
      lo = Math.max(0, lo - 5);
      hi = Math.min(100, hi + 5);
    }
    return [lo, hi];
  }, [stats.validCount, stats.hMin, stats.hMax, hSet]);

  const chartMargin = useMemo(
    () =>
      isMobile
        ? { top: 10, right: showH ? 2 : 48, left: showT ? 0 : 4, bottom: 2 }
        : { top: 18, right: showH ? 8 : 66, left: showT ? 4 : 12, bottom: 10 },
    [isMobile, showH, showT],
  );

  const renderTempDot = useCallback(
    (props: { cx?: number; cy?: number; index?: number; payload?: ChartDatum }) => (
      <LastPointDot
        key={`t-dot-${props.index}`}
        cx={props.cx}
        cy={props.cy}
        index={props.index}
        dataLength={data.length}
        color="#F59E0B"
        value={props.payload?.temp}
      />
    ),
    [data.length],
  );

  const renderHumDot = useCallback(
    (props: { cx?: number; cy?: number; index?: number; payload?: ChartDatum }) => (
      <LastPointDot
        key={`h-dot-${props.index}`}
        cx={props.cx}
        cy={props.cy}
        index={props.index}
        dataLength={data.length}
        color="#06B6D4"
        value={props.payload?.hum}
      />
    ),
    [data.length],
  );

  const curTemp = latest && isValidTemp(latest.t) ? latest.t : stats.tAvg;
  const curHum = latest && isValidHum(latest.h) ? latest.h : stats.hAvg;

  // Compute gentle anti-overlap vertical offsets for right-side live badges & left-side SET pills
  const { tempLiveDy, humLiveDy, tempSetDy, humSetDy } = useMemo(() => {
    const plotH = isMobile ? 248 : 262;
    const minLiveGap = isMobile ? 20 : 24;
    const minSetGap = isMobile ? 17 : 21;
    const tSpan = Math.max(0.01, tDomain[1] - tDomain[0]);
    const hSpan = Math.max(0.01, hDomain[1] - hDomain[0]);

    const pairOffset = (yA: number, yB: number, minGap: number): [number, number] => {
      if (!showT || !showH) return [0, 0];
      const diff = yB - yA;
      const absDiff = Math.abs(diff);
      if (absDiff >= minGap) return [0, 0];
      const push = (minGap - absDiff) / 2;
      return diff >= 0 ? [-push, push] : [push, -push];
    };

    const yLiveT = ((tDomain[1] - curTemp) / tSpan) * plotH;
    const yLiveH = ((hDomain[1] - curHum) / hSpan) * plotH;
    const [tLive, hLive] = pairOffset(yLiveT, yLiveH, minLiveGap);

    const ySetT = ((tDomain[1] - tSet) / tSpan) * plotH;
    const ySetH = ((hDomain[1] - hSet) / hSpan) * plotH;
    const [tSetO, hSetO] = pairOffset(ySetT, ySetH, minSetGap);

    return { tempLiveDy: tLive, humLiveDy: hLive, tempSetDy: tSetO, humSetDy: hSetO };
  }, [isMobile, showT, showH, tDomain, hDomain, curTemp, curHum, tSet, hSet]);

  return (
    <section
      id="history-section"
      aria-label="กราฟประวัติอุณหภูมิและความชื้น"
      className="flex flex-col gap-2 rounded-2xl border border-[#334155] bg-[#1E293B] px-1.5 py-2.5 shadow-lg shadow-black/25 sm:gap-3 sm:p-5"
    >
      {/* Header Row: Title + TEMP / HUM / BOTH buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 sm:px-0">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-extrabold tracking-wider text-[#F8FAFC] sm:text-base">
            HISTORY
          </h2>
          <span className="rounded-md border border-[#334155] bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#94A3B8] tabular-nums sm:px-2 sm:text-[11px]">
            {rows.length} pts
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          {MODE_BUTTONS.map((b) => {
            const active = mode === b.id;
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={active}
                onClick={() => onModeChange(b.id)}
                className={cn(
                  'h-7 rounded-lg px-2.5 text-[11px] font-extrabold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:h-9 sm:px-4 sm:text-sm',
                  active
                    ? `${b.activeClass} shadow-sm`
                    : 'bg-[#334155] text-[#CBD5E1] hover:bg-[#475569] hover:text-white',
                )}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inner Plot Container (#0B1120 matches ESP32 chart_hist) */}
      <div className="relative h-[285px] w-full rounded-xl border border-[#334155] bg-[#0B1120] p-0.5 sm:h-[310px] sm:p-3 lg:h-[340px]">
        {loading && rows.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="h-6 w-40 animate-pulse rounded bg-[#1E293B]" />
          </div>
        ) : data.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-semibold text-[#64748B]">
              ไม่พบข้อมูลในช่วงเวลา {range.toUpperCase()}
            </p>
            <p className="text-xs text-[#475569]">
              ลองเลือกช่วงเวลา 24H หรือ 7D
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={chartMargin}>
              <CartesianGrid stroke="#263449" strokeDasharray="3 3" vertical={true} horizontal={true} />
              <XAxis
                dataKey="label"
                stroke="#475569"
                tick={{
                  fill: '#CBD5E1',
                  fontSize: isMobile ? 9 : 11,
                  fontFamily: 'JetBrains Mono, monospace',
                  dy: isMobile ? 3 : 6,
                }}
                height={isMobile ? 20 : 28}
                minTickGap={isMobile ? 34 : 42}
                tickLine={false}
              />
              {showT && (
                <YAxis
                  yAxisId="temp"
                  domain={tDomain}
                  tickCount={4}
                  stroke="#F59E0B"
                  tick={{
                    fill: '#F59E0B',
                    fontSize: isMobile ? 9 : 11,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                  tickFormatter={(v: number) => `${v.toFixed(isMobile ? 0 : 1)}`}
                  width={isMobile ? 30 : 42}
                  tickLine={false}
                />
              )}
              {showH && (
                <YAxis
                  yAxisId="hum"
                  orientation="right"
                  domain={hDomain}
                  tickCount={4}
                  stroke="#38BDF8"
                  tick={{
                    fill: '#38BDF8',
                    fontSize: isMobile ? 9 : 11,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                  tickFormatter={(v: number) => `${Math.round(v)}%`}
                  width={isMobile ? 48 : 64}
                  tickLine={false}
                />
              )}
              <Tooltip content={<CustomTooltip />} />

              {/* Target & live horizontal dashed lines (drawn BEHIND data curves) */}
              {showT && (
                <ReferenceLine
                  yAxisId="temp"
                  y={tSet}
                  stroke="#F59E0B"
                  strokeOpacity={mode === 'both' ? 0.55 : 0.75}
                  strokeDasharray="6 4"
                  strokeWidth={1.3}
                />
              )}
              {showH && (
                <ReferenceLine
                  yAxisId="hum"
                  y={hSet}
                  stroke="#06B6D4"
                  strokeOpacity={mode === 'both' ? 0.55 : 0.75}
                  strokeDasharray="6 4"
                  strokeWidth={1.3}
                />
              )}
              {showT && stats.validCount > 0 && (
                <ReferenceLine
                  yAxisId="temp"
                  y={curTemp}
                  stroke="#F59E0B"
                  strokeOpacity={0.5}
                  strokeDasharray="2 3"
                  strokeWidth={1.1}
                />
              )}
              {showH && stats.validCount > 0 && (
                <ReferenceLine
                  yAxisId="hum"
                  y={curHum}
                  stroke="#06B6D4"
                  strokeOpacity={0.5}
                  strokeDasharray="2 3"
                  strokeWidth={1.1}
                />
              )}

              {showT && (
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temp"
                  stroke="#F59E0B"
                  strokeWidth={isMobile ? 1.8 : 2.2}
                  dot={renderTempDot}
                  activeDot={TEMP_ACTIVE_DOT}
                  isAnimationActive={false}
                  connectNulls={false}
                />
              )}
              {showH && (
                <Line
                  yAxisId="hum"
                  type="monotone"
                  dataKey="hum"
                  stroke="#06B6D4"
                  strokeWidth={isMobile ? 1.8 : 2.2}
                  dot={renderHumDot}
                  activeDot={HUM_ACTIVE_DOT}
                  isAnimationActive={false}
                  connectNulls={false}
                />
              )}

              {/* SET & live value pill labels (isFront=true so lines never cover them!) */}
              {showT && (
                <ReferenceLine
                  yAxisId="temp"
                  y={tSet}
                  stroke="none"
                  isFront={true}
                  label={
                    <AxisPillLabel
                      text={isMobile ? `SET ${tSet.toFixed(1)}°` : `SET ${tSet.toFixed(1)}°C`}
                      bg="#0F172A"
                      fg="#FCD34D"
                      border="#F59E0B80"
                      side="insideLeft"
                      compact={isMobile}
                      dy={tempSetDy}
                    />
                  }
                />
              )}
              {showH && (
                <ReferenceLine
                  yAxisId="hum"
                  y={hSet}
                  stroke="none"
                  isFront={true}
                  label={
                    <AxisPillLabel
                      text={`SET ${Math.round(hSet)}%`}
                      bg="#0F172A"
                      fg="#67E8F9"
                      border="#06B6D480"
                      side="insideLeft"
                      compact={isMobile}
                      dy={humSetDy}
                    />
                  }
                />
              )}
              {showT && stats.validCount > 0 && (
                <ReferenceLine
                  yAxisId="temp"
                  y={curTemp}
                  stroke="none"
                  isFront={true}
                  label={
                    <AxisPillLabel
                      text={isMobile ? `${curTemp.toFixed(1)}°` : `${curTemp.toFixed(1)}°C`}
                      bg="#F59E0B"
                      fg="#0F172A"
                      side="right"
                      compact={isMobile}
                      dy={tempLiveDy}
                      isLiveTag={true}
                    />
                  }
                />
              )}
              {showH && stats.validCount > 0 && (
                <ReferenceLine
                  yAxisId="hum"
                  y={curHum}
                  stroke="none"
                  isFront={true}
                  label={
                    <AxisPillLabel
                      text={isMobile ? `${Math.round(curHum)}%` : `${curHum.toFixed(1)}%`}
                      bg="#0891B2"
                      fg="#FFFFFF"
                      side="right"
                      compact={isMobile}
                      dy={humLiveDy}
                      isLiveTag={true}
                    />
                  }
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Stats Strip (matches pnl_stat on ESP32) */}
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-xl border border-[#334155] bg-[#0F172A]/80 px-2 py-1.5 font-mono text-[10.5px] text-[#F8FAFC] tabular-nums sm:gap-x-4 sm:gap-y-1 sm:px-3 sm:py-2 sm:text-[13px]">
        {mode === 'temp' && (
          <>
            <span>NOW <strong className="text-[#F59E0B]">{curTemp.toFixed(1)}°C</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>SET <strong>{tSet.toFixed(1)}°C</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>MIN <strong>{stats.tMin.toFixed(1)}°C</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>AVG <strong>{stats.tAvg.toFixed(1)}°C</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>MAX <strong>{stats.tMax.toFixed(1)}°C</strong></span>
          </>
        )}
        {mode === 'hum' && (
          <>
            <span>NOW <strong className="text-[#38BDF8]">{curHum.toFixed(1)}%</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>SET <strong>{Math.round(hSet)}%</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>MIN <strong>{stats.hMin.toFixed(1)}%</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>AVG <strong>{stats.hAvg.toFixed(1)}%</strong></span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>MAX <strong>{stats.hMax.toFixed(1)}%</strong></span>
          </>
        )}
        {mode === 'both' && (
          <>
            <span>
              T <strong className="text-[#F59E0B]">{curTemp.toFixed(1)}°C</strong>{' '}
              <span className="text-[#94A3B8]">({stats.tMin.toFixed(1)}–{stats.tMax.toFixed(1)})</span>
            </span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span>
              H <strong className="text-[#38BDF8]">{Math.round(curHum)}%</strong>{' '}
              <span className="text-[#94A3B8]">({Math.round(stats.hMin)}–{Math.round(stats.hMax)}%)</span>
            </span>
            <span className="hidden text-[#475569] sm:inline">|</span>
            <span className="text-[#34D399]">{stats.validCount} pts</span>
          </>
        )}
      </div>

      {/* Bottom Time Range Selector (matches 4 equal buttons: 1H, 6H, 24H, 7D) */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {RANGE_BUTTONS.map((r) => {
          const active = range === r.id;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={active}
              onClick={() => onRangeChange(r.id)}
              className={cn(
                'h-8 rounded-lg text-[11px] font-extrabold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:h-10 sm:rounded-xl sm:text-sm',
                active
                  ? 'bg-[#0284C7] text-white shadow-sm shadow-[#0284C7]/40'
                  : 'bg-[#334155] text-[#CBD5E1] hover:bg-[#475569] hover:text-white',
              )}
            >
              {r.label}
            </button>
          );
        })}
      </div>
    </section>
  );
});
