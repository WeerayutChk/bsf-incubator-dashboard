import type {
  DashboardConfig,
  OtaReleaseInfo,
  PendingCommand,
  RemoteCommand,
  TelemetryPoint,
  TelemetryResponse,
  TimeRange,
} from '../types/telemetry';
import { computeStats } from './theme';

export const DEFAULT_APPS_SCRIPT_URL =
  import.meta.env.VITE_APPS_SCRIPT_URL ||
  'https://script.google.com/macros/s/AKfycbyaiIZJTV5arPVs6fK6KIirlEQD97UzPoyy4g3VBPyx2aguTXpQAuDcaDdyVf5sR7ASrw/exec';

export const DEFAULT_REALTIME_URL = String(
  import.meta.env.VITE_REALTIME_URL || 'https://bsf-incubator-hub.vrayut86.workers.dev',
)
  .trim()
  .replace(/\/+$/, '');

const STORAGE_KEY = 'bsf_incubator_dashboard_config_v1';

export function getDefaultConfig(): DashboardConfig {
  return {
    appsScriptUrl: DEFAULT_APPS_SCRIPT_URL,
    realtimeUrl: DEFAULT_REALTIME_URL,
    useEdgeProxy: String(import.meta.env.VITE_USE_EDGE_PROXY || 'false').toLowerCase() === 'true',
    pollIntervalMs: Number(import.meta.env.VITE_POLL_INTERVAL_MS || 15000),
    offlineThresholdSec: Number(import.meta.env.VITE_OFFLINE_THRESHOLD_SEC || 180),
    tempHys: 0.5,
    humHys: 3.0,
  };
}

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function buildRealtimeWsUrl(baseUrl: string, path = '/ws/client'): string | null {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) return null;
  try {
    const u = new URL(clean);
    u.protocol = u.protocol === 'https:' ? 'wss:' : u.protocol === 'http:' ? 'ws:' : u.protocol;
    u.pathname = `${u.pathname.replace(/\/+$/, '')}${path}`;
    u.search = '';
    return u.toString();
  } catch {
    return null;
  }
}

export function normalizeTelemetryRow(raw: Record<string, unknown>): TelemetryPoint {
  return normalizeRow(raw);
}

export function loadConfig(): DashboardConfig {
  const defaults = getDefaultConfig();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<DashboardConfig>;
    return {
      ...defaults,
      ...saved,
      appsScriptUrl: saved.appsScriptUrl?.trim() || defaults.appsScriptUrl,
      realtimeUrl: typeof saved.realtimeUrl === 'string' ? normalizeBaseUrl(saved.realtimeUrl) : defaults.realtimeUrl,
      pollIntervalMs: Math.max(5000, Number(saved.pollIntervalMs) || defaults.pollIntervalMs),
      offlineThresholdSec: Math.max(30, Number(saved.offlineThresholdSec) || defaults.offlineThresholdSec),
      tempHys: Math.max(0.1, Number(saved.tempHys) || defaults.tempHys),
      humHys: Math.max(0.5, Number(saved.humHys) || defaults.humHys),
    };
  } catch {
    return defaults;
  }
}

export function saveConfig(cfg: DashboardConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export class TelemetryFetchError extends Error {
  code: string;
  constructor(message: string, code = 'FETCH_ERROR') {
    super(message);
    this.name = 'TelemetryFetchError';
    this.code = code;
  }
}

function normalizeRow(raw: Record<string, unknown>): TelemetryPoint {
  return {
    ts: String(raw.ts ?? raw.Timestamp ?? ''),
    up: Number(raw.up ?? raw.Uptime_s ?? 0),
    fw: String(raw.fw ?? raw.FW ?? ''),
    t: Number(raw.t ?? raw.Temp_C ?? -99.9),
    h: Number(raw.h ?? raw.Hum_RH ?? -1),
    t_set: Number(raw.t_set ?? raw.Target_T ?? 28),
    h_set: Number(raw.h_set ?? raw.Target_H ?? 65),
    st: String(raw.st ?? raw.State ?? 'IDLE'),
    heat: Boolean(Number(raw.heat ?? raw.Heat_On ?? 0)),
    cool: Boolean(Number(raw.cool ?? raw.Cool_On ?? 0)),
    humid: Boolean(Number(raw.humid ?? raw.Humid_On ?? 0)),
    exh: Boolean(Number(raw.exh ?? raw.Exhaust_On ?? 0)),
    h_lvl: Number(raw.h_lvl ?? raw.Humid_Lvl ?? 0),
    dt: raw.dt !== undefined && raw.dt !== null && raw.dt !== '' ? Number(raw.dt) : raw.dT_cpm !== undefined && raw.dT_cpm !== '' ? Number(raw.dT_cpm) : null,
    dh: raw.dh !== undefined && raw.dh !== null && raw.dh !== '' ? Number(raw.dh) : raw.dH_rpm !== undefined && raw.dH_rpm !== '' ? Number(raw.dH_rpm) : null,
    wait_s: Number(raw.wait_s ?? raw.Wait_s ?? 0),
    rssi: Number(raw.rssi ?? raw.RSSI_dBm ?? 0),
  };
}

export async function fetchTelemetry(
  config: DashboardConfig,
  range: TimeRange,
  limit = 400,
  signal?: AbortSignal,
): Promise<TelemetryResponse> {
  // Apps Script supports 1h/6h/24h/7d; fetch 1h for 15m and slice client-side for full 10s resolution
  const upstreamRange = range === '15m' ? '1h' : range;
  const endpoint = config.useEdgeProxy
    ? `/api/telemetry?range=${encodeURIComponent(upstreamRange)}&limit=${limit}`
    : (() => {
        const u = new URL(config.appsScriptUrl);
        u.searchParams.set('action', 'data');
        u.searchParams.set('range', upstreamRange);
        u.searchParams.set('limit', String(limit));
        u.searchParams.set('_', String(Date.now()));
        return u.toString();
      })();

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new TelemetryFetchError(
      'ไม่สามารถเชื่อมต่อแหล่งข้อมูลได้ (ตรวจสอบอินเทอร์เน็ต หรือ URL ของ Apps Script)',
      'NETWORK_ERROR',
    );
  }

  const text = await res.text();
  const contentType = res.headers.get('content-type') || '';

  if (!contentType.includes('application/json') && text.trim().startsWith('<')) {
    const missingDoGet = text.includes('doGet') || text.includes('ไม่พบฟังก์ชัน');
    throw new TelemetryFetchError(
      missingDoGet
        ? 'ยังไม่ได้เพิ่มฟังก์ชัน doGet() ใน Google Apps Script ของชีตนี้'
        : 'Apps Script ส่งกลับเป็น HTML แทน JSON (โปรดตรวจสอบ Deploy -> Who has access: Anyone)',
      missingDoGet ? 'MISSING_DO_GET' : 'UPSTREAM_HTML',
    );
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new TelemetryFetchError('ข้อมูลที่ได้รับไม่ใช่ JSON ที่ถูกต้อง', 'INVALID_JSON');
  }

  if (!res.ok || json.ok === false) {
    const code = String(json.code || 'API_ERROR');
    const msg = String(json.error || `HTTP ${res.status}`);
    throw new TelemetryFetchError(msg, code);
  }

  const rawRows = Array.isArray(json.rows) ? (json.rows as Record<string, unknown>[]) : [];
  let rows = rawRows.map(normalizeRow);
  const latest = json.latest
    ? normalizeRow(json.latest as Record<string, unknown>)
    : rows.length > 0
      ? rows[rows.length - 1]
      : null;

  if (range === '15m' && rows.length > 0) {
    const refMs = latest ? new Date(latest.ts).getTime() : Date.now();
    const cutoffMs = (Number.isFinite(refMs) ? refMs : Date.now()) - 15 * 60 * 1000;
    const sliced = rows.filter((r) => {
      const ms = new Date(r.ts).getTime();
      return Number.isFinite(ms) && ms >= cutoffMs;
    });
    if (sliced.length > 0) rows = sliced;
  }

  return {
    ok: true,
    source: String(json.source || (config.useEdgeProxy ? 'cloudflare-proxy' : 'apps-script')),
    range,
    totalRows: Number(json.totalRows ?? rows.length),
    returnedRows: Number(json.returnedRows ?? rows.length),
    latest,
    rows,
    stats: computeStats(rows),
    pinConfigured: typeof json.pinConfigured === 'boolean' ? json.pinConfigured : undefined,
    pendingCmd: (json.pendingCmd as PendingCommand | null | undefined) ?? null,
    fetchedAt: String(json.fetchedAt || new Date().toISOString()),
  };
}

const PIN_SESSION_KEY = 'bsf_incubator_control_pin';

export function getSessionPin(): string {
  try {
    return sessionStorage.getItem(PIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionPin(pin: string): void {
  try {
    if (pin) sessionStorage.setItem(PIN_SESSION_KEY, pin);
    else sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function sendRemoteCommand(
  config: DashboardConfig,
  pin: string,
  cmd: RemoteCommand,
): Promise<{ ok: boolean; pendingCmd?: PendingCommand | null; verified?: boolean; viaRealtime?: boolean }> {
  const realtimeBase = normalizeBaseUrl(config.realtimeUrl);
  const viaRealtime = Boolean(realtimeBase);
  const endpoint = viaRealtime
    ? `${realtimeBase}/api/command`
    : config.useEdgeProxy
      ? '/api/command'
      : config.appsScriptUrl;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': viaRealtime || config.useEdgeProxy ? 'application/json' : 'text/plain;charset=utf-8',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        action: 'command',
        pin: pin.trim(),
        cmd,
      }),
    });
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    throw new TelemetryFetchError(
      viaRealtime
        ? `ไม่สามารถส่งคำสั่งไปยัง Cloudflare Realtime Hub ได้${detail}`
        : `ไม่สามารถส่งคำสั่งได้ (ตรวจสอบอินเทอร์เน็ตหรือ Cloudflare Proxy)${detail}`,
      'NETWORK_ERROR',
    );
  }

  const text = await res.text();
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json') && text.trim().startsWith('<')) {
    throw new TelemetryFetchError(
      'Apps Script ยังไม่ได้อัปเดตเวอร์ชันใหม่ (โปรดวาง Code.gs ล่าสุดแล้ว Deploy New version)',
      'UPSTREAM_HTML',
    );
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new TelemetryFetchError('รูปแบบคำตอบไม่ถูกต้อง', 'INVALID_JSON');
  }

  if (!res.ok || json.ok === false) {
    throw new TelemetryFetchError(
      String(json.error || `HTTP ${res.status}`),
      String(json.code || 'CMD_ERROR'),
    );
  }

  return {
    ok: true,
    verified: Boolean(json.verified),
    pendingCmd: (json.pendingCmd as PendingCommand | null | undefined) ?? null,
    viaRealtime,
  };
}

export async function fetchLatestOtaInfo(config: DashboardConfig): Promise<OtaReleaseInfo> {
  const base = normalizeBaseUrl(config.realtimeUrl);
  if (!base) {
    throw new TelemetryFetchError('ยังไม่ได้ตั้งค่า Realtime Hub URL', 'MISSING_HUB');
  }
  let res: Response;
  try {
    res = await fetch(`${base}/api/ota/latest?t=${Date.now()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new TelemetryFetchError('ไม่สามารถเชื่อมต่อเพื่อเช็กเวอร์ชัน OTA ได้', 'NETWORK_ERROR');
  }
  let json: Record<string, unknown>;
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new TelemetryFetchError('ข้อมูลเวอร์ชัน OTA ไม่ถูกต้อง', 'INVALID_JSON');
  }
  if (!res.ok || json.ok === false || !json.version) {
    throw new TelemetryFetchError(String(json.error || `HTTP ${res.status}`), 'OTA_CHECK_ERR');
  }
  return {
    ok: true,
    version: String(json.version),
    file: String(json.file ?? 'BSF_Incubator.ino.bin'),
    size: Number(json.size ?? 0),
    sha256: String(json.sha256 ?? ''),
    notes: String(json.notes ?? ''),
    checkedAt: String(json.checkedAt ?? new Date().toISOString()),
  };
}
