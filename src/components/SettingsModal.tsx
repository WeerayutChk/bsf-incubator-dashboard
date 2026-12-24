import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Code2, Copy, RotateCcw, Settings, X } from 'lucide-react';
import appsScriptCode from '../../apps-script/Code.gs?raw';
import { cn } from '../lib/cn';
import { getDefaultConfig } from '../lib/api';
import type { DashboardConfig } from '../types/telemetry';

interface SettingsModalProps {
  open: boolean;
  config: DashboardConfig;
  initialTab?: 'connection' | 'script';
  onClose: () => void;
  onSave: (cfg: DashboardConfig) => void;
}

export function SettingsModal({
  open,
  config,
  initialTab = 'connection',
  onClose,
  onSave,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'connection' | 'script'>(initialTab);
  const [draft, setDraft] = useState<DashboardConfig>(config);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      dialogRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS contexts
      const ta = document.createElement('textarea');
      ta.value = appsScriptCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      appsScriptUrl: draft.appsScriptUrl.trim() || getDefaultConfig().appsScriptUrl,
      realtimeUrl: draft.realtimeUrl.trim().replace(/\/+$/, ''),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#334155] bg-[#1E293B] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Settings className="size-4 text-[#38BDF8]" />
            <h2 id="settings-modal-title" className="text-sm font-extrabold text-[#F8FAFC] sm:text-base">
              ตั้งค่า Google Sheet & Cloudflare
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

        {/* Tabs */}
        <div className="flex gap-1.5 border-b border-[#334155] bg-[#1E293B]/60 px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('connection')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors',
              tab === 'connection'
                ? 'bg-[#0284C7] text-white'
                : 'text-[#94A3B8] hover:bg-[#334155] hover:text-white',
            )}
          >
            <CheckCircle2 className="size-3.5" />
            การเชื่อมต่อข้อมูล
          </button>
          <button
            type="button"
            onClick={() => setTab('script')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors',
              tab === 'script'
                ? 'bg-[#0284C7] text-white'
                : 'text-[#94A3B8] hover:bg-[#334155] hover:text-white',
            )}
          >
            <Code2 className="size-3.5" />
            โค้ด Apps Script (doGet)
          </button>
        </div>

        {/* Body */}
        <div className="esp-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'connection' ? (
            <form id="dashboard-settings-form" onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#34D399]">
                  Cloudflare Real-time Hub URL (WebSocket — แนะนำ ⚡)
                </label>
                <input
                  type="url"
                  value={draft.realtimeUrl}
                  onChange={(e) => setDraft((d) => ({ ...d, realtimeUrl: e.target.value }))}
                  placeholder="https://bsf-incubator-hub.<your-subdomain>.workers.dev"
                  className="w-full rounded-xl border border-[#10B981]/40 bg-[#020617] px-3 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#34D399] focus:outline-none focus:ring-1 focus:ring-[#34D399]"
                />
                <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                  ใส่ URL จาก <code className="text-[#34D399]">web_app/worker</code> เพื่ออัปเดตสด &lt; 1 วินาที และสั่งงานทันที (เว้นว่างจะใช้ Polling จาก Google Sheet ตามเดิม)
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#CBD5E1]">
                  Google Apps Script Web App URL (สำหรับกราฟย้อนหลัง 7 วัน)
                </label>
                <input
                  type="url"
                  value={draft.appsScriptUrl}
                  onChange={(e) => setDraft((d) => ({ ...d, appsScriptUrl: e.target.value }))}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                />
                <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                  ใช้ URL เดียวกับที่ตั้งไว้ใน <code className="text-[#38BDF8]">BSF_Incubator.ino</code> (ค่าตั้งต้นเชื่อมต่อไว้ให้แล้ว)
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#334155] bg-[#1E293B]/70 p-3">
                <input
                  type="checkbox"
                  checked={draft.useEdgeProxy}
                  onChange={(e) => setDraft((d) => ({ ...d, useEdgeProxy: e.target.checked }))}
                  className="mt-0.5 size-4 accent-[#0284C7]"
                />
                <div>
                  <p className="text-xs font-bold text-[#F8FAFC]">
                    เรียกผ่าน Cloudflare Pages Function (<code className="text-[#38BDF8]">/api/telemetry</code>)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    เปิดใช้เมื่อ Deploy บน Cloudflare Pages แล้ว เพื่อช่วย Cache ที่ Edge และป้องกันปัญหา CORS
                  </p>
                </div>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    ความถี่รีเฟรชอัตโนมัติ (วินาที)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={Math.round(draft.pollIntervalMs / 1000)}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, pollIntervalMs: Math.max(5, Number(e.target.value)) * 1000 }))
                    }
                    className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    ถือว่า OFFLINE เมื่อขาดข้อมูลเกิน (วินาที)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={3600}
                    value={draft.offlineThresholdSec}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, offlineThresholdSec: Math.max(30, Number(e.target.value)) }))
                    }
                    className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    Temp Hysteresis (±°C) สำหรับไล่สีเกจ
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0.2}
                    max={3.0}
                    value={draft.tempHys}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, tempHys: Math.max(0.2, Number(e.target.value)) }))
                    }
                    className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#CBD5E1]">
                    Hum Hysteresis (±%RH) สำหรับไล่สีเกจ
                  </label>
                  <input
                    type="number"
                    step={1}
                    min={1}
                    max={15}
                    value={draft.humHys}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, humHys: Math.max(1, Number(e.target.value)) }))
                    }
                    className="w-full rounded-xl border border-[#334155] bg-[#020617] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#CBD5E1]">
                <li>
                  เปิด Google Sheet <strong className="text-white">BSF_Incubator_Log</strong> → เมนู{' '}
                  <strong className="text-white">ส่วนขยาย (Extensions) → Apps Script</strong>
                </li>
                <li>
                  คัดลอกโค้ดด้านล่างไปวางแทนที่ทั้งหมด (ยังคงรองรับ <code className="text-[#34D399]">doPost()</code> จาก ESP32 เหมือนเดิม 100% โดยไม่เปลี่ยน URL)
                </li>
                <li>
                  ตั้งค่า PIN สำหรับสั่งงานจากหน้าเว็บ: กดรูปเฟือง <strong className="text-white">Project Settings → Script Properties → Add script property</strong> → Property: <code className="text-[#F59E0B]">CONTROL_PIN</code>, Value: รหัสที่ต้องการ → Save
                </li>
                <li>
                  กด <strong className="text-white">Deploy → Manage deployments → แก้ไข (Edit)</strong> → Version เลือก{' '}
                  <strong className="text-white">New version</strong> → Who has access: <strong className="text-white">Anyone</strong> → กด <strong className="text-white">Deploy</strong>
                </li>
              </ol>

              <div className="relative overflow-hidden rounded-xl border border-[#334155] bg-[#020617]">
                <div className="flex items-center justify-between border-b border-[#334155] bg-[#1E293B]/80 px-3 py-2">
                  <span className="font-mono text-[11px] font-bold text-[#94A3B8]">
                    apps-script/Code.gs
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#0284C7] px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-[#0369A1]"
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copied ? 'คัดลอกแล้ว!' : 'คัดลอกโค้ด'}
                  </button>
                </div>
                <pre className="esp-scroll max-h-[300px] overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[#4ADE80]">
                  <code>{appsScriptCode}</code>
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#334155] bg-[#1E293B] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => setDraft(getDefaultConfig())}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#334155] px-3 text-xs font-bold text-[#94A3B8] transition-colors hover:bg-[#334155] hover:text-white"
          >
            <RotateCcw className="size-3.5" />
            ค่าเริ่มต้น
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-[#334155] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#475569]"
            >
              {tab === 'script' ? 'ปิด' : 'ยกเลิก'}
            </button>
            {tab === 'connection' && (
              <button
                type="submit"
                form="dashboard-settings-form"
                className="h-9 rounded-lg bg-[#10B981] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#059669]"
              >
                บันทึกและเชื่อมต่อ
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
