import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Code2, Eye, ExternalLink, Info, RefreshCw } from 'lucide-react';
import { Header } from './components/Header';
import { ArcGaugeCard } from './components/ArcGaugeCard';
import { ActuatorStrip } from './components/ActuatorStrip';
import { HistoryChartCard } from './components/HistoryChartCard';
import { TelemetryLogTable } from './components/TelemetryLogTable';
import { SettingsModal } from './components/SettingsModal';
import { PinControlModal } from './components/PinControlModal';
import { DeviceInfoModal } from './components/DeviceInfoModal';
import {
  buildRealtimeWsUrl,
  fetchTelemetry,
  getSessionPin,
  loadConfig,
  normalizeTelemetryRow,
  saveConfig,
  sendRemoteCommand,
  setSessionPin,
  TelemetryFetchError,
} from './lib/api';
import { buildDemoResponse } from './lib/sampleData';
import {
  computeStats,
  formatRelativeTime,
  getThermalBadgeMeta,
  humToColor,
  isValidHum,
  isValidTemp,
  tempToColor,
} from './lib/theme';
import type {
  ChartMode,
  ConnectionMode,
  DashboardConfig,
  PendingCommand,
  RemoteCommand,
  TelemetryResponse,
  TimeRange,
} from './types/telemetry';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1e8HxbORsqzO6D2Q5c2klPxrFSKYKM7Bogkzkj6dAGkA/edit';

interface ToastState {
  kind: 'success' | 'warning' | 'error';
  text: string;
}

export default function App() {
  const [config, setConfig] = useState<DashboardConfig>(() => loadConfig());
  const [range, setRange] = useState<TimeRange>('24h');
  const [chartMode, setChartMode] = useState<ChartMode>('both');

  const [data, setData] = useState<TelemetryResponse | null>(null);
  const [mode, setMode] = useState<ConnectionMode>('live');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'connection' | 'script'>('connection');
  const [deviceInfoOpen, setDeviceInfoOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Remote Control & WebSocket Realtime state
  const [sessionPin, setSessionPinState] = useState<string>(() => getSessionPin());
  const [pendingCmd, setPendingCmd] = useState<PendingCommand | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsDeviceOnline, setWsDeviceOnline] = useState<boolean | null>(null);
  const [wsDeviceLastSeenMs, setWsDeviceLastSeenMs] = useState<number>(0);
  const [wsPinConfigured, setWsPinConfigured] = useState<boolean | undefined>(undefined);
  const [pinModal, setPinModal] = useState<{ open: boolean; cmd: RemoteCommand | null; label: string }>({
    open: false,
    cmd: null,
    label: '',
  });
  const [pinError, setPinError] = useState<string | null>(null);
  const [sendingCmd, setSendingCmd] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastLiveAppendRef = useRef<number>(0);
  const wsConnectedRef = useRef<boolean>(false);

  const showToast = useCallback((kind: ToastState['kind'], text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const loadData = useCallback(
    async (targetRange: TimeRange, cfg: DashboardConfig, keepDemoIfMissing = true) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setIsFetching(true);

      try {
        const res = await fetchTelemetry(cfg, targetRange, 400, ctrl.signal);
        setData((prev) => {
          // When WebSocket is live, keep live latest state instead of overwriting with older Sheet row
          if (wsConnectedRef.current && prev?.source === 'cloudflare-ws' && prev.latest) {
            return {
              ...res,
              source: 'cloudflare-ws',
              latest: prev.latest,
              rows: res.rows.length > 0 ? [...res.rows.slice(0, -1), prev.latest] : [prev.latest],
              stats: computeStats(res.rows.length > 0 ? [...res.rows.slice(0, -1), prev.latest] : [prev.latest]),
            };
          }
          return res;
        });
        setMode('live');
        setErrorMsg(null);
        setErrorCode(null);
        if (!wsConnectedRef.current) {
          setPendingCmd(res.pendingCmd ?? null);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลได้';
        const code = err instanceof TelemetryFetchError ? err.code : 'UNKNOWN';
        setErrorMsg(message);
        setErrorCode(code);
        if (keepDemoIfMissing) {
          setData((prev) => (prev && prev.source !== 'demo-preview' ? prev : buildDemoResponse(targetRange)));
          setMode('demo');
        } else {
          setMode('error');
        }
      } finally {
        if (abortRef.current === ctrl) {
          setIsFetching(false);
        }
      }
    },
    [],
  );

  // Initial fetch + when range or config changes
  useEffect(() => {
    void loadData(range, config, true);
    return () => abortRef.current?.abort();
  }, [range, config, loadData]);

  // Real-time WebSocket stream from Cloudflare Workers + Durable Objects
  useEffect(() => {
    const wsUrl = buildRealtimeWsUrl(config.realtimeUrl, '/ws/client');
    if (!wsUrl) {
      setWsConnected(false);
      setWsDeviceOnline(null);
      setWsPinConfigured(undefined);
      return;
    }

    let closed = false;
    let retryMs = 2000;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const applyLivePoint = (raw: Record<string, unknown>, forceAppend = false) => {
      const point = normalizeTelemetryRow(raw);
      const now = Date.now();
      setData((prev) => {
        const baseRows = prev && prev.source !== 'demo-preview' ? prev.rows : [];
        const lastRow = baseRows.length > 0 ? baseRows[baseRows.length - 1] : null;
        const stateChanged =
          !lastRow ||
          lastRow.st !== point.st ||
          lastRow.heat !== point.heat ||
          lastRow.cool !== point.cool ||
          lastRow.humid !== point.humid;
        const shouldAppend = forceAppend || stateChanged || now - lastLiveAppendRef.current >= 5000;
        const nextRows = shouldAppend
          ? [...baseRows.slice(-499), point]
          : baseRows.length > 0
            ? [...baseRows.slice(0, -1), point]
            : [point];
        if (shouldAppend) lastLiveAppendRef.current = now;

        return {
          ok: true,
          source: 'cloudflare-ws',
          range,
          totalRows: prev ? prev.totalRows + (shouldAppend ? 1 : 0) : nextRows.length,
          returnedRows: nextRows.length,
          latest: point,
          rows: nextRows,
          stats: computeStats(nextRows),
          pinConfigured: prev?.pinConfigured,
          pendingCmd: prev?.pendingCmd ?? null,
          fetchedAt: point.ts,
        };
      });
      setMode('live');
      setErrorMsg(null);
      setErrorCode(null);
    };

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        retryMs = 2000;
        wsConnectedRef.current = true;
        setWsConnected(true);
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) ws.send('ping');
        }, 25000);
      };

      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string' || ev.data === 'pong') return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(ev.data) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = String(msg.type || '');
        if (typeof msg.deviceOnline === 'boolean') setWsDeviceOnline(msg.deviceOnline);
        if (typeof msg.lastSeenMs === 'number' && msg.lastSeenMs > 0) setWsDeviceLastSeenMs(msg.lastSeenMs);
        if (typeof msg.pinConfigured === 'boolean') setWsPinConfigured(msg.pinConfigured);

        if (type === 'snapshot') {
          if (msg.latest && typeof msg.latest === 'object') {
            applyLivePoint(msg.latest as Record<string, unknown>, true);
          }
          setPendingCmd((msg.pendingCmd as PendingCommand | null | undefined) ?? null);
        } else if (type === 'telemetry') {
          if (msg.latest && typeof msg.latest === 'object') {
            applyLivePoint(msg.latest as Record<string, unknown>, false);
          }
        } else if (type === 'pending') {
          setPendingCmd((msg.pendingCmd as PendingCommand | null | undefined) ?? null);
        } else if (type === 'ack') {
          if (msg.latest && typeof msg.latest === 'object') {
            applyLivePoint(msg.latest as Record<string, unknown>, true);
          }
          setPendingCmd((msg.pendingCmd as PendingCommand | null | undefined) ?? null);
          showToast(
            msg.ok !== false ? 'success' : 'warning',
            msg.ok !== false
              ? 'ESP32 ยืนยันคำสั่งเรียบร้อยแล้ว (Real-time)'
              : String(msg.note || 'ESP32 ปฏิเสธคำสั่ง'),
          );
        }
      };

      ws.onclose = () => {
        wsConnectedRef.current = false;
        setWsConnected(false);
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, retryMs);
          retryMs = Math.min(retryMs * 2, 15000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();
    return () => {
      closed = true;
      wsConnectedRef.current = false;
      setWsConnected(false);
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [config.realtimeUrl, range, showToast]);

  // Safety timeout: never leave action buttons spinning forever if ESP32 doesn't ack
  useEffect(() => {
    if (!pendingCmd || !wsConnected) return;
    const t = window.setTimeout(() => {
      setPendingCmd(null);
      showToast('warning', 'ESP32 ยังไม่ยืนยันคำสั่งภายใน 12 วินาที (ตรวจสอบเฟิร์มแวร์/สัญญาณ)');
    }, 12000);
    return () => window.clearTimeout(t);
  }, [pendingCmd, wsConnected, showToast]);

  // Auto-polling interval (slows to 60s for history sync when WebSocket is active!)
  useEffect(() => {
    const interval = wsConnected ? 60000 : pendingCmd ? 3000 : config.pollIntervalMs;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData(range, config, mode === 'demo');
      }
    }, interval);
    return () => window.clearInterval(id);
  }, [range, config, mode, pendingCmd, wsConnected, loadData]);

  // Update relative timestamps every second
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const executeCommand = useCallback(
    async (cmd: RemoteCommand, pinToUse: string, label: string) => {
      setSendingCmd(true);
      setPinError(null);
      try {
        const res = await sendRemoteCommand(config, pinToUse, cmd);
        setSessionPin(pinToUse);
        setSessionPinState(pinToUse);
        setPinModal({ open: false, cmd: null, label: '' });
        if (res.pendingCmd) {
          setPendingCmd(res.pendingCmd);
        }
        showToast(
          'success',
          res.viaRealtime
            ? `ส่งคำสั่ง "${label}" ผ่าน WebSocket แล้ว — รอ ESP32 ยืนยัน (< 1s)`
            : `ส่งคำสั่ง "${label}" แล้ว — รอ ESP32 รับคำสั่ง (~1–10 วินาที)`,
        );
        if (!res.viaRealtime) {
          window.setTimeout(() => void loadData(range, config, false), 2200);
        }
      } catch (err) {
        const code = err instanceof TelemetryFetchError ? err.code : 'ERROR';
        const message = err instanceof Error ? err.message : 'ส่งคำสั่งไม่สำเร็จ';
        if (code === 'INVALID_PIN' || code === 'PIN_LOCKED' || code === 'PIN_NOT_CONFIGURED') {
          if (code === 'INVALID_PIN') {
            setSessionPin('');
            setSessionPinState('');
          }
          setPinError(message);
          setPinModal({ open: true, cmd, label });
        } else {
          showToast('error', message);
          setPinModal({ open: false, cmd: null, label: '' });
        }
      } finally {
        setSendingCmd(false);
      }
    },
    [config, loadData, range, showToast],
  );

  const handleRequestCommand = useCallback(
    (cmd: RemoteCommand, label: string) => {
      if (mode === 'demo') {
        showToast('warning', 'อยู่ในโหมด Preview — โปรดเชื่อม Apps Script ก่อนสั่งงานจริง');
        return;
      }
      const effectivePinConfigured = wsConnected ? wsPinConfigured : data?.pinConfigured;
      if (effectivePinConfigured === false) {
        showToast(
          'warning',
          wsConnected
            ? 'ยังไม่ได้ตั้งค่า CONTROL_PIN ใน Cloudflare Worker (wrangler secret put CONTROL_PIN)'
            : 'ยังไม่ได้ตั้งค่า CONTROL_PIN ใน Script Properties ของ Apps Script',
        );
        setSettingsTab(wsConnected ? 'connection' : 'script');
        setSettingsOpen(true);
        return;
      }
      if (sessionPin) {
        void executeCommand(cmd, sessionPin, label);
      } else {
        setPinError(null);
        setPinModal({ open: true, cmd, label });
      }
    },
    [data?.pinConfigured, executeCommand, mode, sessionPin, showToast, wsConnected, wsPinConfigured],
  );

  const handleLockPin = useCallback(() => {
    setSessionPin('');
    setSessionPinState('');
    showToast('success', 'ล็อกรหัส PIN เรียบร้อยแล้ว');
  }, [showToast]);

  const latest = data?.latest ?? null;
  const rows = data?.rows ?? [];
  const stats = useMemo(() => data?.stats ?? computeStats(rows), [data, rows]);

  const deviceOnline = useMemo(() => {
    if (mode === 'demo') return true;
    if (wsConnected && wsDeviceOnline !== null) {
      if (wsDeviceOnline) return true;
      // Grace period (8s) so a quick 1.5–3s WS reconnect doesn't flash OFFLINE or hide Wi-Fi bars
      if (wsDeviceLastSeenMs > 0 && nowTick - wsDeviceLastSeenMs <= 8000) return true;
      return false;
    }
    if (!latest?.ts) return false;
    const ageSec = (nowTick - new Date(latest.ts).getTime()) / 1000;
    return ageSec <= config.offlineThresholdSec;
  }, [latest, nowTick, config.offlineThresholdSec, mode, wsConnected, wsDeviceOnline, wsDeviceLastSeenMs]);

  const sensorOk = latest ? isValidTemp(latest.t) && isValidHum(latest.h) && latest.st !== 'SENS_ERR' : false;
  const lastValidTemp = useMemo(() => {
    if (latest && isValidTemp(latest.t)) return latest.t;
    for (let i = rows.length - 1; i >= 0; i--) {
      if (isValidTemp(rows[i].t)) return rows[i].t;
    }
    return null;
  }, [latest, rows]);

  const lastValidHum = useMemo(() => {
    if (latest && isValidHum(latest.h)) return latest.h;
    for (let i = rows.length - 1; i >= 0; i--) {
      if (isValidHum(rows[i].h)) return rows[i].h;
    }
    return null;
  }, [latest, rows]);

  const tSet = latest?.t_set ?? 28.0;
  const hSet = latest?.h_set ?? 60.0;
  const tColors = tempToColor(lastValidTemp ?? 28.0, tSet, config.tempHys);
  const hColors = humToColor(lastValidHum ?? 60.0, hSet, config.humHys);
  const isInitialLoading = !data && isFetching;
  const thermalBadge = isInitialLoading
    ? { label: 'CONNECTING', labelTh: 'กำลังเชื่อมต่อ Google Sheet', bg: '#334155', pulse: false, spinner: true, textColor: '#E2E8F0' }
    : getThermalBadgeMeta(latest?.st ?? 'PAUSED');
  const humidOn = Boolean(latest?.humid);

  const tDelta = lastValidTemp !== null ? lastValidTemp - tSet : null;
  const hDelta = lastValidHum !== null ? lastValidHum - hSet : null;

  const jumpToChart = (nextMode: ChartMode) => {
    setChartMode(nextMode);
    document.getElementById('history-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveConfig = (next: DashboardConfig) => {
    saveConfig(next);
    setConfig(next);
  };

  const openScriptSetup = () => {
    setSettingsTab('script');
    setSettingsOpen(true);
  };

  const openConnectionSettings = () => {
    setSettingsTab('connection');
    setSettingsOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F8FAFC]">
      <Header
        sensorOk={sensorOk || mode === 'demo'}
        deviceOnline={deviceOnline}
        wsConnected={wsConnected}
        rssi={latest?.rssi ?? 0}
        fw={latest?.fw ?? ''}
        mode={mode}
        isFetching={isFetching}
        lastUpdatedText={latest?.ts ? formatRelativeTime(latest.ts, nowTick) : 'กำลังโหลด...'}
        onRefresh={() => void loadData(range, config, true)}
        onOpenSettings={openConnectionSettings}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-1.5 py-3 sm:gap-5 sm:px-5 sm:py-5 lg:px-6 lg:py-6">
        {/* Action Toast Feedback */}
        {toast && (
          <div
            role="status"
            className={
              toast.kind === 'success'
                ? 'flex items-center gap-2.5 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-3.5 py-2.5 text-xs font-semibold text-[#A7F3D0] sm:text-sm'
                : toast.kind === 'warning'
                  ? 'flex items-center gap-2.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 py-2.5 text-xs font-semibold text-[#FDE68A] sm:text-sm'
                  : 'flex items-center gap-2.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs font-semibold text-[#FCA5A5] sm:text-sm'
            }
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 className="size-4 shrink-0 text-[#34D399]" />
            ) : toast.kind === 'warning' ? (
              <Info className="size-4 shrink-0 text-[#FBBF24]" />
            ) : (
              <AlertTriangle className="size-4 shrink-0 text-[#F87171]" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Transparent Setup Notice when doGet() is not deployed yet */}
        {errorMsg && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3"
          >
            <div className="flex items-start gap-2.5 sm:items-center">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#FBBF24] sm:mt-0" />
              <div className="min-w-0 text-xs leading-relaxed sm:text-sm">
                <p className="font-bold text-[#FDE68A]">
                  {mode === 'demo' ? 'กำลังแสดงข้อมูลตัวอย่าง (Preview Mode) — ' : ''}
                  {errorMsg}
                </p>
                {errorCode === 'MISSING_DO_GET' && (
                  <p className="mt-0.5 text-[11px] text-[#FCD34D]/90 sm:text-xs">
                    เพิ่มฟังก์ชัน <code className="font-mono font-bold">doGet()</code> ใน Google Apps Script ของชีตเดิมเพื่อดึงข้อมูลสดได้ทันที (ไม่ต้องแก้โค้ด ESP32)
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openScriptSetup}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F59E0B] px-3 text-xs font-extrabold text-[#0F172A] transition-colors hover:bg-[#FBBF24]"
              >
                <Code2 className="size-3.5" />
                ดูโค้ด Code.gs
              </button>
              <button
                type="button"
                onClick={() => void loadData(range, config, true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#0F172A]/60 px-3 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#0F172A]"
              >
                <RefreshCw className="size-3.5" />
                ลองเชื่อมต่อใหม่
              </button>
            </div>
          </div>
        )}

        {/* Primary Dual Arc Gauges (1:1 mirror of ESP32-S3 main screen) */}
        <section
          aria-label="ค่าปัจจุบันจากตู้ฟักไข่"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5"
        >
          <ArcGaugeCard
            title="TEMPERATURE"
            value={lastValidTemp}
            decimals={2}
            unit="°C"
            min={0}
            max={50}
            target={tSet}
            hys={config.tempHys}
            strokeColor={tColors.stroke}
            valueColor={tColors.text}
            hoverBorderColor={tColors.stroke}
            badgeLabel={thermalBadge.label}
            badgeSubLabel={thermalBadge.labelTh}
            badgeBg={thermalBadge.bg}
            badgeTextColor={thermalBadge.textColor}
            badgePulse={thermalBadge.pulse}
            badgeSpinner={thermalBadge.spinner}
            targetDisplay={`Set: ${tSet.toFixed(1)} °C (±${config.tempHys.toFixed(1)})`}
            deltaDisplay={
              tDelta !== null
                ? `Δ ${tDelta >= 0 ? '+' : ''}${tDelta.toFixed(2)} °C`
                : 'Δ --'
            }
            sensorOk={sensorOk || mode === 'demo'}
            onClick={() => jumpToChart('temp')}
            ariaLabel="อุณหภูมิปัจจุบัน กดเพื่อดูกราฟอุณหภูมิ"
          />

          <ArcGaugeCard
            title="HUMIDITY"
            value={lastValidHum}
            decimals={2}
            unit="%RH"
            min={0}
            max={100}
            target={hSet}
            hys={config.humHys}
            strokeColor={hColors.stroke}
            valueColor={hColors.text}
            hoverBorderColor="#06B6D4"
            badgeLabel={humidOn ? 'HUMID: ON' : 'HUMID: OFF'}
            badgeSubLabel={humidOn ? 'กำลังพ่นหมอก' : 'ปิดเครื่องพ่น'}
            badgeBg={humidOn ? '#0891B2' : '#475569'}
            badgePulse={humidOn}
            targetDisplay={`Set: ${Math.round(hSet)} % (±${Math.round(config.humHys)})`}
            deltaDisplay={
              hDelta !== null
                ? `Δ ${hDelta >= 0 ? '+' : ''}${hDelta.toFixed(1)} %`
                : 'Δ --'
            }
            sensorOk={sensorOk || mode === 'demo'}
            onClick={() => jumpToChart('hum')}
            ariaLabel="ความชื้นปัจจุบัน กดเพื่อดูกราฟความชื้น"
          />
        </section>

        {/* Interactive System Mode + Actuator Relays + Device Info */}
        <ActuatorStrip
          latest={latest}
          stats={stats}
          deviceOnline={deviceOnline}
          isDemo={mode === 'demo'}
          pendingCmd={pendingCmd}
          hasSessionPin={Boolean(sessionPin)}
          onSendCommand={handleRequestCommand}
          onOpenDeviceInfo={() => setDeviceInfoOpen(true)}
          onBlockedManual={() =>
            showToast('warning', 'ต้องกด PAUSED ที่ปุ่ม SYSTEM ก่อน จึงจะทดสอบเปิด/ปิดรีเลย์แบบ Manual ได้')
          }
        />

        {/* History Chart matching ESP32 HISTORY screen */}
        <HistoryChartCard
          rows={rows}
          latest={latest}
          stats={stats}
          mode={chartMode}
          range={range}
          onModeChange={setChartMode}
          onRangeChange={setRange}
          loading={isFetching}
        />

        {/* Live Telemetry Console / Table */}
        <TelemetryLogTable rows={rows} totalRows={data?.totalRows ?? rows.length} />

        {/* Footer */}
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-[#1E293B] pt-4 pb-2 text-center text-[11px] text-[#64748B] sm:flex-row sm:text-left sm:text-xs">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span>BSF Incubator Dashboard (ESP32-S3 Theme)</span>
            <span className="hidden text-[#334155] sm:inline">•</span>
            <span className="inline-flex items-center gap-1 font-mono text-[#94A3B8]">
              <Eye className="size-3" />
              Poll ทุก {Math.round(config.pollIntervalMs / 1000)}s
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={SHEET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#94A3B8] transition-colors hover:text-[#38BDF8]"
            >
              Google Sheet
              <ExternalLink className="size-3" />
            </a>
            <button
              type="button"
              onClick={openScriptSetup}
              className="text-[#94A3B8] transition-colors hover:text-[#38BDF8]"
            >
              Apps Script Guide
            </button>
          </div>
        </footer>
      </main>

      <SettingsModal
        key={`${settingsOpen}-${settingsTab}`}
        open={settingsOpen}
        config={config}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveConfig}
      />

      <PinControlModal
        open={pinModal.open}
        actionLabel={pinModal.label}
        errorMsg={pinError}
        submitting={sendingCmd}
        onClose={() => {
          setPinModal({ open: false, cmd: null, label: '' });
          setPinError(null);
        }}
        onSubmit={(pin) => {
          if (pinModal.cmd) {
            void executeCommand(pinModal.cmd, pin, pinModal.label);
          }
        }}
      />

      <DeviceInfoModal
        open={deviceInfoOpen}
        latest={latest}
        deviceOnline={deviceOnline}
        sensorOk={sensorOk}
        pinConfigured={data?.pinConfigured}
        hasSessionPin={Boolean(sessionPin)}
        pendingCmd={pendingCmd}
        onClose={() => setDeviceInfoOpen(false)}
        onLockPin={handleLockPin}
        onOpenSettings={openConnectionSettings}
      />
    </div>
  );
}
