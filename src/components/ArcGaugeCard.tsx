import { Loader2, TrendingUp } from 'lucide-react';
import { cn } from '../lib/cn';

interface ArcGaugeCardProps {
  title: string;
  value: number | null;
  decimals: number;
  unit: string;
  min: number;
  max: number;
  target: number;
  hys: number;
  strokeColor: string;
  valueColor: string;
  hoverBorderColor: string;
  badgeLabel: string;
  badgeSubLabel?: string;
  badgeBg: string;
  badgeTextColor?: string;
  badgePulse?: boolean;
  badgeSpinner?: boolean;
  targetDisplay: string;
  deltaDisplay: string;
  deltaPositive?: boolean | null;
  sensorOk: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

/**
 * 1:1 Web evolution of the ESP32-S3 LVGL 270° Arc Gauge card (ui_manager.h).
 * Rotation 135° -> sweep 270° clockwise, bg track #334155, dynamic target-delta colors.
 */
export function ArcGaugeCard({
  title,
  value,
  decimals,
  unit,
  min,
  max,
  target,
  strokeColor,
  valueColor,
  hoverBorderColor,
  badgeLabel,
  badgeSubLabel,
  badgeBg,
  badgeTextColor = '#FFFFFF',
  badgePulse = false,
  badgeSpinner = false,
  targetDisplay,
  deltaDisplay,
  sensorOk,
  onClick,
  ariaLabel,
}: ArcGaugeCardProps) {
  // SVG geometry for 270° arc centered at (110, 110) radius 84
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const r = 84;
  const strokeWidth = 17;
  const circumference = 2 * Math.PI * r;
  const arcFraction = 270 / 360; // 0.75
  const arcLength = circumference * arcFraction;

  const clampedVal = value !== null ? Math.max(min, Math.min(max, value)) : min;
  const progress = (clampedVal - min) / (max - min);
  const dashOffset = arcLength * (1 - progress);

  // Target marker dot position on the 270° arc
  const targetRatio = Math.max(0, Math.min(1, (target - min) / (max - min)));
  const targetAngleDeg = 135 + targetRatio * 270;
  const targetAngleRad = (targetAngleDeg * Math.PI) / 180;
  const tx = cx + r * Math.cos(targetAngleRad);
  const ty = cy + r * Math.sin(targetAngleRad);

  return (
    <article
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      aria-label={ariaLabel}
      style={{ '--hover-accent': hoverBorderColor } as React.CSSProperties}
      className={cn(
        'group relative flex h-full w-full flex-col items-center justify-between rounded-2xl border border-[#334155] bg-[#1E293B] p-4 shadow-lg shadow-black/25 transition-all duration-200 sm:p-5',
        onClick &&
          'cursor-pointer hover:-translate-y-0.5 hover:border-[var(--hover-accent)] hover:shadow-xl hover:shadow-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hover-accent)] active:translate-y-0 active:scale-[0.995]',
      )}
    >
      {/* Card Header */}
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-bold tracking-[0.14em] text-[#94A3B8] sm:text-sm">
          {title}
        </span>
        {onClick && (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#0F172A]/70 px-2 py-0.5 text-[11px] font-medium text-[#94A3B8] transition-colors group-hover:border-[#475569] group-hover:text-[#F8FAFC]">
            <TrendingUp className="size-3" />
            ดูกราฟ
          </span>
        )}
      </div>

      {/* 270° Arc Gauge */}
      <div className="relative my-2 flex w-full max-w-[235px] items-center justify-center sm:my-3 sm:max-w-[250px]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full overflow-visible">
          {/* Background track arc (rotated 135° clockwise from +X axis) */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#334155"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
            transform={`rotate(135 ${cx} ${cy})`}
          />

          {/* Soft glow behind active arc */}
          {value !== null && (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth + 4}
              strokeOpacity="0.16"
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform={`rotate(135 ${cx} ${cy})`}
              className="transition-all duration-500 ease-out"
            />
          )}

          {/* Active indicator arc */}
          {value !== null && (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform={`rotate(135 ${cx} ${cy})`}
              className="transition-all duration-500 ease-out"
            />
          )}

          {/* Target Setpoint Tick Dot */}
          <circle
            cx={tx}
            cy={ty}
            r={4.5}
            fill="#F8FAFC"
            stroke="#0F172A"
            strokeWidth={2}
          />
        </svg>

        {/* Center Value Display */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2">
          <span
            style={{ color: value !== null ? valueColor : '#64748B' }}
            className="font-mono text-4xl font-extrabold tracking-tight tabular-nums transition-colors duration-300 sm:text-[44px] leading-none"
          >
            {value !== null ? value.toFixed(decimals) : '--.--'}
          </span>
          <span className="mt-1.5 text-sm font-semibold text-[#94A3B8] sm:text-base">
            {unit}
          </span>
          {!sensorOk && value !== null && (
            <span className="mt-1 rounded bg-[#EF4444]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#F87171]">
              ค่าล่าสุดก่อนหลุด
            </span>
          )}
        </div>

        {/* Target & Delta anchored at bottom opening of arc (matches ESP32 layout) */}
        <div className="pointer-events-none absolute bottom-1 flex flex-col items-center gap-0.5">
          <span className="text-xs font-semibold text-[#CBD5E1] tabular-nums sm:text-sm">
            {targetDisplay}
          </span>
          <span
            style={{ color: value !== null ? strokeColor : '#64748B' }}
            className="font-mono text-[11px] font-semibold tabular-nums sm:text-xs"
          >
            {deltaDisplay}
          </span>
        </div>
      </div>

      {/* Bottom Status Pill Badge (matches badge_peltier / badge_dehum) */}
      <div
        style={{ backgroundColor: badgeBg, color: badgeTextColor }}
        className={cn(
          'flex h-10 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-extrabold tracking-wide shadow-inner transition-colors duration-300 sm:h-11 sm:text-base',
          badgePulse && 'animate-esp-peltier',
        )}
      >
        {badgeSpinner && <Loader2 className="size-4 shrink-0 animate-spin" />}
        <span>{badgeLabel}</span>
        {badgeSubLabel && (
          <span className="hidden text-xs font-medium opacity-90 min-[420px]:inline">
            • {badgeSubLabel}
          </span>
        )}
      </div>
    </article>
  );
}
