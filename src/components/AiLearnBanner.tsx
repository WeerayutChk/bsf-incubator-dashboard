import { Lock, RefreshCw, Square } from 'lucide-react';
import { cn } from '../lib/cn';
import type { DeviceTuningConfig } from '../types/telemetry';

interface AiLearnBannerProps {
  deviceCfg: DeviceTuningConfig | null;
  disabled: boolean;
  onStop: () => void;
}

export function getLearnEtaLabel(deviceCfg: DeviceTuningConfig | null): string | null {
  const lrnSt = deviceCfg?.lrn_st ?? 0;
  const isAiLoop = lrnSt === 6;
  if (!((lrnSt >= 1 && lrnSt <= 3) || isAiLoop)) return null;

  const pct = Math.max(0, Math.min(99, deviceCfg?.lrn_pct ?? 0));
  const mx = deviceCfg?.lrn_mx ?? 8;
  const perEpochMin = 23; // ~3m settle + 20m eval
  const phaseBTotalMin = (mx + 1) * perEpochMin;

  let remMin = 0;
  if (lrnSt === 1) {
    remMin = ((15 - Math.min(15, pct)) / 15) * 35 + 35 + 45 + phaseBTotalMin;
  } else if (lrnSt === 2) {
    remMin = ((30 - Math.min(30, pct)) / 15) * 35 + 45 + phaseBTotalMin;
  } else if (lrnSt === 3) {
    remMin = ((45 - Math.min(45, pct)) / 15) * 45 + phaseBTotalMin;
  } else {
    const frac = Math.min(1, Math.max(0, (pct - 45) / 54));
    remMin = (1 - frac) * phaseBTotalMin;
  }

  const mins = Math.max(1, Math.ceil(remMin));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `เหลือ ~${h} ชม. ${m} นาที (อาจจบไวขึ้น)` : `เหลือ ~${h} ชม. (อาจจบไวขึ้น)`;
  }
  return `เหลือ ~${mins} นาที`;
}

export function AiLearnBanner({ deviceCfg, disabled, onStop }: AiLearnBannerProps) {
  const lrnSt = deviceCfg?.lrn_st ?? 0;
  const isAiLoop = lrnSt === 6;
  const isTraining = (lrnSt >= 1 && lrnSt <= 3) || isAiLoop;
  if (!isTraining) return null;

  const lrnPct = Math.max(0, Math.min(100, Math.round(deviceCfg?.lrn_pct ?? 0)));
  const lrnObs = deviceCfg?.lrn_obs ?? 0;
  const lrnEp = deviceCfg?.lrn_ep ?? 0;
  const lrnMx = deviceCfg?.lrn_mx ?? 8;
  const lrnBst = deviceCfg?.lrn_bst ?? 0;
  const lrnCur = deviceCfg?.lrn_cur ?? 0;
  const lrnImp = deviceCfg?.lrn_imp ?? 0;
  const lrnRes = deviceCfg?.lrn_res ?? 0;
  const lrnStl = deviceCfg?.lrn_stl === 1;
  const etaLabel = getLearnEtaLabel(deviceCfg);

  const resText =
    lrnRes === 1 ? 'ใช้ค่าใหม่ (ดีขึ้น)' : lrnRes === 2 ? 'ย้อนกลับค่าเดิม' : 'วัดฐานเดิม';
  const stageLabel =
    lrnSt === 1
      ? `Phase A 1/3 · 32°C (${lrnObs}/2 รอบ)`
      : lrnSt === 2
        ? `Phase A 2/3 · 20°C (${lrnObs}/2 รอบ)`
        : lrnSt === 3
          ? `Phase A 3/3 · 12°C (${lrnObs}/2 รอบ)`
          : `AI ${lrnStl ? 'Settling' : 'Evaluating'} · รอบ ${lrnEp}/${lrnMx} (${resText})`;

  return (
    <section
      aria-label="ความคืบหน้า AI Learning Adjust"
      className={cn(
        'space-y-2.5 rounded-2xl border p-4 shadow-lg',
        isAiLoop
          ? 'border-[#8B5CF6]/70 bg-[#131836]'
          : 'border-[#0284C7]/70 bg-[#0D1E33]',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl',
              isAiLoop ? 'bg-[#8B5CF6]/20 text-[#C4B5FD]' : 'bg-[#0284C7]/20 text-[#38BDF8]',
            )}
          >
            <RefreshCw className="size-5 animate-spin" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-extrabold text-[#F8FAFC] sm:text-base">
                AI Learning Adjust: Temp / Humid
              </p>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold text-[#FCD34D]">
                <Lock className="size-2.5" />
                ล็อคการควบคุมชั่วคราว
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1]">{stageLabel}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onStop}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Square className="size-3 fill-current" />
          หยุด &amp; คืนค่าที่ดีสุด
        </button>
      </div>

      <div className="space-y-1">
        <div className="relative h-5 w-full overflow-hidden rounded-full border border-[#334155]/70 bg-[#0B1120]">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              isAiLoop ? 'bg-[#8B5CF6]' : 'bg-[#38BDF8]',
            )}
            style={{ width: `${Math.max(2, lrnPct)}%` }}
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[11px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
            {lrnPct}%
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#94A3B8]">
          <span>32°→20°→12°C → AI Train/Test ({lrnMx} รอบ)</span>
          <span className="flex items-center gap-2 tabular-nums">
            {etaLabel && <span className="text-[#FDE68A]">{etaLabel}</span>}
            <span className="font-bold text-[#F8FAFC]">{lrnPct}%</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#334155]/70 bg-[#0B1120]/70 px-3 py-2 text-center font-mono text-[11px] text-[#CBD5E1] sm:grid-cols-4">
        <div>
          <span className="text-[#64748B]">HK </span>
          <strong className="text-[#FBBF24]">{(deviceCfg?.lrn_hk ?? 0).toFixed(2)}</strong>
        </div>
        <div>
          <span className="text-[#64748B]">CK </span>
          <strong className="text-[#38BDF8]">{(deviceCfg?.lrn_ck ?? 0).toFixed(2)}</strong>
        </div>
        <div>
          <span className="text-[#64748B]">CS </span>
          <strong className="text-[#A78BFA]">{(deviceCfg?.lrn_cs ?? 0.45).toFixed(2)}</strong>
        </div>
        <div>
          <span className="text-[#64748B]">Hum </span>
          <strong className="text-[#2DD4BF]">{(deviceCfg?.lrn_hr ?? 0).toFixed(1)}</strong>
        </div>
      </div>

      {(lrnBst > 0 || lrnCur > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#CBD5E1]">
          <span>
            Best <strong className="text-[#34D399]">{lrnBst > 0 ? `${lrnBst.toFixed(1)}%` : '--'}</strong>
          </span>
          <span>
            Last <strong className="text-[#C4B5FD]">{lrnCur > 0 ? `${lrnCur.toFixed(1)}%` : '--'}</strong>
          </span>
          <span>
            ดีขึ้น <strong className="text-[#FBBF24]">{lrnImp} ครั้ง</strong>
          </span>
        </div>
      )}
    </section>
  );
}
