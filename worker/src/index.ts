import { DurableObject } from 'cloudflare:workers';

export interface Env {
  INCUBATOR_HUB: DurableObjectNamespace<IncubatorHub>;
  DEVICE_TOKEN?: string;
  CONTROL_PIN?: string;
  APPS_SCRIPT_URL?: string;
  API_SECRET?: string;
  MAX_PIN_FAILS?: string;
  PIN_LOCK_SEC?: string;
}

export interface TelemetryState {
  ts: string;
  up: number;
  fw: string;
  t: number;
  h: number;
  t_set: number;
  h_set: number;
  st: string;
  heat: number;
  cool: number;
  humid: number;
  exh: number;
  h_lvl?: number;
  dt?: number;
  dh?: number;
  wait_s?: number;
  rssi: number;
}

export interface DeviceConfig {
  t_set: number;
  t_hys: number;
  h_set: number;
  h_hys: number;
  dead_s: number;
  hf_gap: number;
  hf_on: number;
  hf_rst: number;
  hn_on: number;
  hn_rst: number;
  h_mon: number;
  h_roff: number;
  hm_gap: number;
  hm_rat: number;
  hm_pc: number;
  hm_ph: number;
  hm_cf: number;
  en_heat: number;
  en_cool: number;
  en_hum: number;
  en_exh: number;
  am_en?: number;
  am_int?: number;
  am_dur?: number;
  lrn_st?: number;
  lrn_pct?: number;
  lrn_obs?: number;
  lrn_ok?: number;
  lrn_hk?: number;
  lrn_ck?: number;
  lrn_hr?: number;
  lrn_c1?: number;
  lrn_c2?: number;
  lrn_ep?: number;
  lrn_mx?: number;
  lrn_bst?: number;
  lrn_cur?: number;
  lrn_tsw?: number;
  lrn_hsw?: number;
  lrn_imp?: number;
  lrn_res?: number;
  lrn_stl?: number;
  lrn_cs?: number;
}

export interface WifiScanNet {
  ssid: string;
  rssi: number;
  enc: boolean;
}

export interface PendingCmd {
  id: number;
  ts: number;
  type: 'set_run' | 'manual' | 'set_cfg' | 'set_wifi' | 'scan_wifi' | 'ota_check' | 'ota_update' | 'learn_start' | 'learn_stop';
  target?: 'heat' | 'cool' | 'humid' | 'exhaust';
  value?: 0 | 1;
  cfg?: DeviceConfig;
  ssid?: string;
  age_ms?: number;
}

function clampNum(v: unknown, fallback: number, lo: number, hi: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

function sanitizeDeviceConfig(raw: Record<string, unknown>, base?: Partial<DeviceConfig>): DeviceConfig {
  const d: DeviceConfig = {
    t_set: base?.t_set ?? 28.0,
    t_hys: base?.t_hys ?? 0.5,
    h_set: base?.h_set ?? 60,
    h_hys: base?.h_hys ?? 3,
    dead_s: base?.dead_s ?? 5,
    hf_gap: base?.hf_gap ?? 2.5,
    hf_on: base?.hf_on ?? 25,
    hf_rst: base?.hf_rst ?? 25,
    hn_on: base?.hn_on ?? 15,
    hn_rst: base?.hn_rst ?? 45,
    h_mon: base?.h_mon ?? 15,
    h_roff: base?.h_roff ?? 60,
    hm_gap: base?.hm_gap ?? 1.2,
    hm_rat: base?.hm_rat ?? 0.2,
    hm_pc: base?.hm_pc ?? 90,
    hm_ph: base?.hm_ph ?? 30,
    hm_cf: base?.hm_cf ?? 15,
    en_heat: base?.en_heat ?? 1,
    en_cool: base?.en_cool ?? 1,
    en_hum: base?.en_hum ?? 1,
    en_exh: base?.en_exh ?? 1,
  };
  const toBit = (v: unknown, fallback: number): number => {
    if (v === undefined || v === null) return fallback ? 1 : 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return Number(v) ? 1 : 0;
  };
  return {
    t_set: Number(clampNum(raw.t_set, d.t_set, 5, 48).toFixed(1)),
    t_hys: Number(clampNum(raw.t_hys, d.t_hys, 0.2, 3).toFixed(1)),
    h_set: Math.round(clampNum(raw.h_set, d.h_set, 20, 95)),
    h_hys: Math.round(clampNum(raw.h_hys, d.h_hys, 1, 15)),
    dead_s: Math.round(clampNum(raw.dead_s, d.dead_s, 2, 30)),
    hf_gap: Number(clampNum(raw.hf_gap, d.hf_gap, 0.5, 6).toFixed(1)),
    hf_on: Math.round(clampNum(raw.hf_on, d.hf_on, 10, 60)),
    hf_rst: Math.round(clampNum(raw.hf_rst, d.hf_rst, 10, 90)),
    hn_on: Math.round(clampNum(raw.hn_on, d.hn_on, 10, 45)),
    hn_rst: Math.round(clampNum(raw.hn_rst, d.hn_rst, 15, 120)),
    h_mon: Math.round(clampNum(raw.h_mon, d.h_mon, 10, 45)),
    h_roff: Math.round(clampNum(raw.h_roff, d.h_roff, 20, 180)),
    hm_gap: Number(clampNum(raw.hm_gap, d.hm_gap, 0.3, 5).toFixed(1)),
    hm_rat: Number(clampNum(raw.hm_rat, d.hm_rat, 0.05, 1).toFixed(2)),
    hm_pc: Math.round(clampNum(raw.hm_pc, d.hm_pc, 15, 300)),
    hm_ph: Math.round(clampNum(raw.hm_ph, d.hm_ph, 10, 180)),
    hm_cf: Math.round(clampNum(raw.hm_cf, d.hm_cf, 0, 60)),
    en_heat: toBit(raw.en_heat, d.en_heat),
    en_cool: toBit(raw.en_cool, d.en_cool),
    en_hum: toBit(raw.en_hum, d.en_hum),
    en_exh: toBit(raw.en_exh, d.en_exh),
    am_en: raw.am_en !== undefined ? toBit(raw.am_en, 1) : (base?.am_en ?? 1),
    am_int: raw.am_int !== undefined ? Math.round(clampNum(raw.am_int, 60, 10, 240)) : (base?.am_int ?? 60),
    am_dur: raw.am_dur !== undefined ? Math.round(clampNum(raw.am_dur, 3, 1, 15)) : (base?.am_dur ?? 3),
    lrn_st: raw.lrn_st !== undefined ? Number(raw.lrn_st) : base?.lrn_st,
    lrn_pct: raw.lrn_pct !== undefined ? Number(raw.lrn_pct) : base?.lrn_pct,
    lrn_obs: raw.lrn_obs !== undefined ? Number(raw.lrn_obs) : base?.lrn_obs,
    lrn_ok: raw.lrn_ok !== undefined ? toBit(raw.lrn_ok, 0) : base?.lrn_ok,
    lrn_hk: raw.lrn_hk !== undefined ? Number(raw.lrn_hk) : base?.lrn_hk,
    lrn_ck: raw.lrn_ck !== undefined ? Number(raw.lrn_ck) : base?.lrn_ck,
    lrn_hr: raw.lrn_hr !== undefined ? Number(raw.lrn_hr) : base?.lrn_hr,
    lrn_c1: raw.lrn_c1 !== undefined ? Number(raw.lrn_c1) : base?.lrn_c1,
    lrn_c2: raw.lrn_c2 !== undefined ? Number(raw.lrn_c2) : base?.lrn_c2,
    lrn_ep: raw.lrn_ep !== undefined ? Number(raw.lrn_ep) : base?.lrn_ep,
    lrn_mx: raw.lrn_mx !== undefined ? Number(raw.lrn_mx) : base?.lrn_mx,
    lrn_bst: raw.lrn_bst !== undefined ? Number(raw.lrn_bst) : base?.lrn_bst,
    lrn_cur: raw.lrn_cur !== undefined ? Number(raw.lrn_cur) : base?.lrn_cur,
    lrn_tsw: raw.lrn_tsw !== undefined ? Number(raw.lrn_tsw) : base?.lrn_tsw,
    lrn_hsw: raw.lrn_hsw !== undefined ? Number(raw.lrn_hsw) : base?.lrn_hsw,
    lrn_imp: raw.lrn_imp !== undefined ? Number(raw.lrn_imp) : base?.lrn_imp,
    lrn_res: raw.lrn_res !== undefined ? Number(raw.lrn_res) : base?.lrn_res,
    lrn_stl: raw.lrn_stl !== undefined ? Number(raw.lrn_stl) : base?.lrn_stl,
    lrn_cs: raw.lrn_cs !== undefined ? Number(raw.lrn_cs) : base?.lrn_cs,
  };
}

interface PinGuardState {
  fails: number;
  lockUntil: number;
}

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyaiIZJTV5arPVs6fK6KIirlEQD97UzPoyy4g3VBPyx2aguTXpQAuDcaDdyVf5sR7ASrw/exec';
const CMD_TTL_MS = 30_000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function normalizeTelemetry(raw: Record<string, unknown>): TelemetryState {
  return {
    ts: new Date().toISOString(),
    up: Number(raw.up ?? 0),
    fw: String(raw.fw ?? ''),
    t: Number(raw.t ?? -99.9),
    h: Number(raw.h ?? -1),
    t_set: Number(raw.t_set ?? 28),
    h_set: Number(raw.h_set ?? 65),
    st: String(raw.st ?? 'IDLE'),
    heat: raw.heat ? 1 : 0,
    cool: raw.cool ? 1 : 0,
    humid: raw.humid ? 1 : 0,
    exh: raw.exh ? 1 : 0,
    h_lvl: raw.h_lvl !== undefined ? Number(raw.h_lvl) : 0,
    dt: raw.dt !== undefined && Number.isFinite(Number(raw.dt)) ? Number(raw.dt) : undefined,
    dh: raw.dh !== undefined && Number.isFinite(Number(raw.dh)) ? Number(raw.dh) : undefined,
    wait_s: raw.wait_s !== undefined && Number.isFinite(Number(raw.wait_s)) ? Number(raw.wait_s) : 0,
    rssi: Number(raw.rssi ?? 0),
  };
}

export class IncubatorHub extends DurableObject<Env> {
  private latestState: TelemetryState | null = null;
  private latestCfg: DeviceConfig | null = null;
  private lastDeviceSeenMs = 0;
  private lastDiag: Record<string, unknown> | null = null;
  private lastWifiScan: WifiScanNet[] = [];
  private lastWifiScanMs = 0;
  private pendingCmd: PendingCmd | null = null;
  private pendingWifiPass = '';
  private lastRetryPushMs = 0;
  private lastPersistTelemetryMs = 0;
  private pinGuard: PinGuardState = { fails: 0, lockUntil: 0 };
  private hydrated = false;

  private async safePut(key: string, value: unknown): Promise<void> {
    try {
      await this.ctx.storage.put(key, value);
    } catch {
      // Fall back to in-memory state if DO free-tier daily write quota is temporarily hit
    }
  }

  private async safeDel(key: string): Promise<void> {
    try {
      await this.ctx.storage.delete(key);
    } catch {
      // Ignore during quota freeze
    }
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Use WebSocket Hibernation auto ping/pong for lowest duration cost on free tier
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) return;
    try {
      const [latest, latestCfg, lastSeen, pinGuard, pendingCmd, lastDiag, lastWifiScan, lastWifiScanMs] = await Promise.all([
        this.ctx.storage.get<TelemetryState>('latest'),
        this.ctx.storage.get<DeviceConfig>('latestCfg'),
        this.ctx.storage.get<number>('lastDeviceSeenMs'),
        this.ctx.storage.get<PinGuardState>('pinGuard'),
        this.ctx.storage.get<PendingCmd>('pendingCmd'),
        this.ctx.storage.get<Record<string, unknown>>('lastDiag'),
        this.ctx.storage.get<WifiScanNet[]>('lastWifiScan'),
        this.ctx.storage.get<number>('lastWifiScanMs'),
      ]);
      this.latestState = latest ?? null;
      this.latestCfg = latestCfg ?? null;
      this.lastDeviceSeenMs = lastSeen ?? 0;
      this.pinGuard = pinGuard ?? { fails: 0, lockUntil: 0 };
      this.pendingCmd = pendingCmd ?? null;
      this.lastDiag = lastDiag ?? null;
      this.lastWifiScan = Array.isArray(lastWifiScan) ? lastWifiScan : [];
      this.lastWifiScanMs = lastWifiScanMs ?? 0;
    } catch {
      // Keep running in-memory if DO storage quota is temporarily hit
    } finally {
      this.hydrated = true;
    }
  }

  private getDeviceSockets(): WebSocket[] {
    return this.ctx.getWebSockets('device').filter((ws) => ws.readyState === 1);
  }

  private getClientSockets(): WebSocket[] {
    return this.ctx.getWebSockets('client').filter((ws) => ws.readyState === 1);
  }

  private isDeviceConnected(): boolean {
    return this.getDeviceSockets().length > 0;
  }

  private getActivePendingCmd(): PendingCmd | null {
    if (!this.pendingCmd) return null;
    const age = Date.now() - this.pendingCmd.ts;
    if (age > CMD_TTL_MS) {
      this.pendingCmd = null;
      return null;
    }
    return { ...this.pendingCmd, age_ms: Math.max(0, Math.round(age)) };
  }

  private async sendCmdToDevice(ws: WebSocket, pending: PendingCmd): Promise<boolean> {
    try {
      let outboundCmd: Record<string, unknown> = { ...pending };
      if (pending.type === 'set_wifi') {
        let pass = this.pendingWifiPass;
        if (!pass) {
          try {
            pass = (await this.ctx.storage.get<string>('pendingWifiPass')) ?? '';
          } catch {
            pass = '';
          }
        }
        outboundCmd = { ...pending, pass };
      } else if (pending.type === 'set_cfg' && pending.cfg) {
        // Strip read-only lrn_* telemetry fields so WS command frame stays compact for ESP32-S3
        const compactCfg: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(pending.cfg)) {
          if (!k.startsWith('lrn_') && v !== undefined) compactCfg[k] = v;
        }
        outboundCmd = { ...pending, cfg: compactCfg };
      }
      ws.send(JSON.stringify({ type: 'cmd', cmd: outboundCmd }));
      return true;
    } catch {
      return false;
    }
  }

  private broadcastClients(payload: unknown): void {
    const msg = JSON.stringify(payload);
    for (const ws of this.getClientSockets()) {
      try {
        ws.send(msg);
      } catch {
        // Ignore broken client socket; close handler will clean up
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    try {
      await this.ensureHydrated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return jsonRes({ ok: false, code: 'DO_STORAGE_ERROR', error: msg }, 503);
    }
    const url = new URL(request.url);

    // 1) ESP32-S3 device WebSocket endpoint (protected by DEVICE_TOKEN)
    if (url.pathname === '/ws/device') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonRes({ ok: false, error: 'Expected WebSocket upgrade' }, 426);
      }
      const expectedToken = (this.env.DEVICE_TOKEN || '').trim();
      if (!expectedToken) {
        return jsonRes({ ok: false, code: 'DEVICE_TOKEN_NOT_SET', error: 'DEVICE_TOKEN secret not configured' }, 503);
      }
      const token =
        url.searchParams.get('token') ||
        (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
      if (!token || !timingSafeEqual(token, expectedToken)) {
        return jsonRes({ ok: false, code: 'UNAUTHORIZED', error: 'Invalid device token' }, 401);
      }

      // Close stale previous device sockets so only 1 live session stays active
      for (const oldWs of this.ctx.getWebSockets('device')) {
        try {
          oldWs.close(1000, 'Replaced by new device connection');
        } catch {
          // ignore
        }
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server, ['device']);
      this.lastDeviceSeenMs = Date.now();
      await this.safePut('lastDeviceSeenMs', this.lastDeviceSeenMs);

      this.broadcastClients({
        type: 'status',
        deviceOnline: true,
        lastSeenMs: this.lastDeviceSeenMs,
      });

      // Push any waiting command right away
      const pending = this.getActivePendingCmd();
      if (pending) {
        await this.sendCmdToDevice(server, pending);
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    // 2) Web Dashboard browser WebSocket endpoint (read-only live stream)
    if (url.pathname === '/ws/client') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonRes({ ok: false, error: 'Expected WebSocket upgrade' }, 426);
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server, ['client']);

      // Send immediate snapshot so UI paints in <100ms
      server.send(
        JSON.stringify({
          type: 'snapshot',
          deviceOnline: this.isDeviceConnected(),
          lastSeenMs: this.lastDeviceSeenMs,
          latest: this.latestState,
          cfg: this.latestCfg,
          wifiScan: this.lastWifiScan,
          wifiScanTs: this.lastWifiScanMs,
          pendingCmd: this.getActivePendingCmd(),
          pinConfigured: Boolean((this.env.CONTROL_PIN || '').trim()),
        }),
      );

      return new Response(null, { status: 101, webSocket: client });
    }

    // 3) Live status HTTP endpoint (useful for quick checks / fallback)
    if (url.pathname === '/api/live' && request.method === 'GET') {
      return jsonRes({
        ok: true,
        deviceOnline: this.isDeviceConnected(),
        clients: this.getClientSockets().length,
        lastSeenMs: this.lastDeviceSeenMs,
        latest: this.latestState,
        cfg: this.latestCfg,
        diag: this.lastDiag,
        pendingCmd: this.getActivePendingCmd(),
        pinConfigured: Boolean((this.env.CONTROL_PIN || '').trim()),
      });
    }

    // 4) PIN-protected remote command -> pushed straight over ESP32 WebSocket
    if (url.pathname === '/api/command' && request.method === 'POST') {
      return this.handleCommandPost(request);
    }

    return jsonRes({ ok: false, error: 'Not found' }, 404);
  }

  private async handleCommandPost(request: Request): Promise<Response> {
    const configuredPin = (this.env.CONTROL_PIN || '').trim();
    if (!configuredPin) {
      return jsonRes(
        {
          ok: false,
          code: 'PIN_NOT_CONFIGURED',
          error: 'ยังไม่ได้ตั้งค่า CONTROL_PIN (รัน wrangler secret put CONTROL_PIN)',
        },
        503,
      );
    }

    const nowMs = Date.now();
    const maxFails = Math.max(1, parseInt(this.env.MAX_PIN_FAILS || '5', 10) || 5);
    const lockSec = Math.max(10, parseInt(this.env.PIN_LOCK_SEC || '120', 10) || 120);

    if (this.pinGuard.lockUntil > nowMs) {
      const waitSec = Math.ceil((this.pinGuard.lockUntil - nowMs) / 1000);
      return jsonRes(
        {
          ok: false,
          code: 'PIN_LOCKED',
          error: `กรอก PIN ผิดหลายครั้ง กรุณารอ ${waitSec} วินาทีแล้วลองใหม่`,
        },
        429,
      );
    }

    let body: { pin?: string; cmd?: Record<string, unknown> };
    try {
      body = (await request.json()) as { pin?: string; cmd?: Record<string, unknown> };
    } catch {
      return jsonRes({ ok: false, code: 'BAD_REQUEST', error: 'Invalid JSON body' }, 400);
    }

    const submittedPin = String(body.pin ?? '').trim();
    if (!timingSafeEqual(submittedPin, configuredPin)) {
      const fails = this.pinGuard.fails + 1;
      if (fails >= maxFails) {
        this.pinGuard = { fails: 0, lockUntil: nowMs + lockSec * 1000 };
        await this.safePut('pinGuard', this.pinGuard);
        return jsonRes(
          {
            ok: false,
            code: 'PIN_LOCKED',
            error: `กรอก PIN ผิดครบ ${maxFails} ครั้ง ระบบล็อกชั่วคราว ${lockSec} วินาที`,
          },
          429,
        );
      }
      this.pinGuard = { fails, lockUntil: 0 };
      await this.safePut('pinGuard', this.pinGuard);
      return jsonRes(
        {
          ok: false,
          code: 'INVALID_PIN',
          error: `รหัส PIN ไม่ถูกต้อง (เหลือโอกาส ${maxFails - fails} ครั้ง)`,
        },
        401,
      );
    }

    if (this.pinGuard.fails > 0 || this.pinGuard.lockUntil > 0) {
      this.pinGuard = { fails: 0, lockUntil: 0 };
      await this.safePut('pinGuard', this.pinGuard);
    }

    const cmdIn = body.cmd || {};
    const type = String(cmdIn.type || '');
    if (type === 'verify_pin') {
      return jsonRes({ ok: true, verified: true });
    }

    let cleanCmd: PendingCmd | null = null;
    if (type === 'set_run') {
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'set_run',
        value: cmdIn.value ? 1 : 0,
      };
    } else if (type === 'manual') {
      const target = String(cmdIn.target || '');
      if (target !== 'heat' && target !== 'cool' && target !== 'humid' && target !== 'exhaust') {
        return jsonRes({ ok: false, code: 'INVALID_TARGET', error: 'Invalid manual target' }, 400);
      }
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'manual',
        target,
        value: cmdIn.value ? 1 : 0,
      };
    } else if (type === 'set_cfg') {
      if (!cmdIn.cfg || typeof cmdIn.cfg !== 'object') {
        return jsonRes({ ok: false, code: 'INVALID_CFG', error: 'Missing cfg object' }, 400);
      }
      const cleanCfg = sanitizeDeviceConfig(cmdIn.cfg as Record<string, unknown>, this.latestCfg ?? undefined);
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'set_cfg',
        cfg: cleanCfg,
      };
    } else if (type === 'set_wifi') {
      const ssid = String(cmdIn.ssid ?? '').trim();
      const pass = String(cmdIn.pass ?? '');
      if (ssid.length < 1 || ssid.length > 32) {
        return jsonRes({ ok: false, code: 'INVALID_SSID', error: 'ชื่อ Wi-Fi (SSID) ต้องยาว 1–32 ตัวอักษร' }, 400);
      }
      if (pass.length > 63) {
        return jsonRes({ ok: false, code: 'INVALID_PASS', error: 'รหัสผ่าน Wi-Fi ต้องไม่เกิน 63 ตัวอักษร' }, 400);
      }
      // Keep password strictly out of broadcast/storage pendingCmd view!
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'set_wifi',
        ssid,
      };
      this.pendingWifiPass = pass;
      await this.safePut('pendingWifiPass', pass);
    } else if (type === 'scan_wifi') {
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'scan_wifi',
      };
    } else if (type === 'learn_start' || type === 'learn_stop') {
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type,
      };
    } else if (type === 'ota_check') {
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'ota_check',
      };
    } else if (type === 'ota_update') {
      cleanCmd = {
        id: nowMs,
        ts: nowMs,
        type: 'ota_update',
      };
    } else {
      return jsonRes({ ok: false, code: 'INVALID_CMD', error: 'Unknown command type' }, 400);
    }

    const deviceSockets = this.getDeviceSockets();
    this.pendingCmd = { ...cleanCmd };
    this.lastRetryPushMs = nowMs;
    await this.safePut('pendingCmd', this.pendingCmd);
    if (cleanCmd.type !== 'set_wifi') {
      await this.safeDel('pendingWifiPass');
    }

    let delivered = false;
    if (deviceSockets.length > 0) {
      for (const ws of deviceSockets) {
        if (await this.sendCmdToDevice(ws, cleanCmd)) {
          delivered = true;
        }
      }
    }

    // If ESP32 is briefly reconnecting (seen within 60s), keep cmd queued so it fires immediately on reconnect!
    if (!delivered) {
      const recentlySeen = this.lastDeviceSeenMs > 0 && nowMs - this.lastDeviceSeenMs <= 60_000;
      if (!recentlySeen) {
        this.pendingCmd = null;
        await Promise.all([
          this.safeDel('pendingCmd'),
          this.safeDel('pendingWifiPass'),
        ]);
        return jsonRes(
          {
            ok: false,
            code: 'DEVICE_OFFLINE',
            error: 'ESP32-S3 ยังไม่ได้เชื่อมต่อ WebSocket เรียลไทม์ (ออฟไลน์)',
          },
          503,
        );
      }
      const pendingView: PendingCmd = { ...cleanCmd, age_ms: 0 };
      this.broadcastClients({ type: 'pending', pendingCmd: pendingView });
      return jsonRes({ ok: true, delivered: false, queued: true, pendingCmd: pendingView });
    }

    const pendingView: PendingCmd = { ...cleanCmd, age_ms: 0 };
    this.broadcastClients({ type: 'pending', pendingCmd: pendingView });
    return jsonRes({ ok: true, delivered: true, pendingCmd: pendingView });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    await this.ensureHydrated();
    const tags = this.ctx.getTags(ws);
    if (!tags.includes('device')) return; // Browser clients are read-only on WebSocket

    const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (text === 'ping') {
      try {
        ws.send('pong');
      } catch {
        // ignore
      }
      return;
    }

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }

    const nowMs = Date.now();
    this.lastDeviceSeenMs = nowMs;

    const msgType = String(msg.type || 'telemetry');

    if (msgType === 'telemetry') {
      const state = normalizeTelemetry(msg);
      this.latestState = state;
      if (msg.diag && typeof msg.diag === 'object') {
        this.lastDiag = msg.diag as Record<string, unknown>;
      }
      // Persist to DO storage at most once every 5 min (cuts writes ~130x to stay far under free-tier daily quota!)
      if (nowMs - this.lastPersistTelemetryMs >= 300_000) {
        this.lastPersistTelemetryMs = nowMs;
        try {
          const writes: Promise<unknown>[] = [
            this.safePut('latest', state),
            this.safePut('lastDeviceSeenMs', nowMs),
          ];
          if (this.lastDiag) {
            writes.push(this.safePut('lastDiag', this.lastDiag));
          }
          await Promise.all(writes);
        } catch {
          // Keep serving live in-memory WebSocket updates even if storage quota is temporarily hit
        }
      }

      this.broadcastClients({
        type: 'telemetry',
        deviceOnline: true,
        lastSeenMs: nowMs,
        latest: state,
      });

      // Auto-retry any un-acked pending command over the active device socket
      const pending = this.getActivePendingCmd();
      if (pending && nowMs - this.lastRetryPushMs >= 2000) {
        this.lastRetryPushMs = nowMs;
        await this.sendCmdToDevice(ws, pending);
      }
      return;
    }

    // Forward batched 10s telemetry rows to Google Apps Script (so ESP32 only needs 1 TLS session!)
    if (msgType === 'sheet_batch' && Array.isArray(msg.rows) && msg.rows.length > 0) {
      const scriptUrl = this.env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL;
      const bodyStr = JSON.stringify({ rows: msg.rows });
      this.ctx.waitUntil(
        fetch(scriptUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'application/json' },
          body: bodyStr,
        })
          .then((res) => {
            try {
              if (ws.readyState === 1) {
                ws.send(JSON.stringify({ type: 'sheet_ack', ok: res.ok, count: msg.rows.length }));
              }
            } catch {
              // ignore
            }
          })
          .catch(() => {
            // ignore transient upstream failure; ESP32 will retry next minute
          }),
      );
      return;
    }

    if (msgType === 'wifi_scan' && Array.isArray(msg.nets)) {
      const nets: WifiScanNet[] = msg.nets
        .slice(0, 15)
        .map((n) => {
          const item = (n ?? {}) as Record<string, unknown>;
          return {
            ssid: String(item.ssid ?? '').slice(0, 32),
            rssi: Math.round(Number(item.rssi ?? -99)),
            enc: Boolean(item.enc),
          };
        })
        .filter((n) => n.ssid.length > 0);
      this.lastWifiScan = nets;
      this.lastWifiScanMs = nowMs;
      await Promise.all([
        this.safePut('lastWifiScan', nets),
        this.safePut('lastWifiScanMs', nowMs),
        this.safePut('lastDeviceSeenMs', nowMs),
      ]);
      this.broadcastClients({
        type: 'wifi_scan',
        nets,
        ts: nowMs,
        deviceOnline: true,
        lastSeenMs: nowMs,
      });
      return;
    }

    if (msgType === 'cfg' && msg.cfg && typeof msg.cfg === 'object') {
      const cfg = sanitizeDeviceConfig(msg.cfg as Record<string, unknown>, this.latestCfg ?? undefined);
      this.latestCfg = cfg;
      await Promise.all([
        this.safePut('latestCfg', cfg),
        this.safePut('lastDeviceSeenMs', nowMs),
      ]);
      this.broadcastClients({
        type: 'cfg',
        cfg,
        deviceOnline: true,
        lastSeenMs: nowMs,
      });
      return;
    }

    if (msgType === 'ack') {
      const ackId = Number(msg.id ?? 0);
      if (this.pendingCmd && ackId >= this.pendingCmd.id) {
        this.pendingCmd = null;
        await Promise.all([
          this.safeDel('pendingCmd'),
          this.safeDel('pendingWifiPass'),
        ]);
      }
      let state: TelemetryState | null = this.latestState;
      const writes: Promise<unknown>[] = [this.safePut('lastDeviceSeenMs', nowMs)];
      if (msg.state && typeof msg.state === 'object') {
        state = normalizeTelemetry(msg.state as Record<string, unknown>);
        this.latestState = state;
        writes.push(this.safePut('latest', state));
      }
      if (msg.cfg && typeof msg.cfg === 'object') {
        this.latestCfg = sanitizeDeviceConfig(msg.cfg as Record<string, unknown>, this.latestCfg ?? undefined);
        writes.push(this.safePut('latestCfg', this.latestCfg));
      }
      await Promise.all(writes);

      this.broadcastClients({
        type: 'ack',
        id: ackId,
        ok: msg.ok !== false,
        note: typeof msg.note === 'string' ? msg.note : '',
        deviceOnline: true,
        lastSeenMs: nowMs,
        latest: state,
        cfg: this.latestCfg,
        pendingCmd: this.getActivePendingCmd(),
      });
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.ensureHydrated();
    const tags = this.ctx.getTags(ws);
    if (tags.includes('device')) {
      const online = this.isDeviceConnected();
      this.broadcastClients({
        type: 'status',
        deviceOnline: online,
        lastSeenMs: this.lastDeviceSeenMs,
      });
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/health') {
      return jsonRes({ ok: true, service: 'bsf-incubator-hub' });
    }

    // Proxy latest GitHub OTA release metadata (avoids browser CORS issues, always fresh)
    if (url.pathname === '/api/ota/latest' && request.method === 'GET') {
      const otaUrl = 'https://github.com/WeerayutChk/bsf-incubator-firmware/releases/latest/download/version.json';
      try {
        const res = await fetch(`${otaUrl}?t=${Date.now()}`, {
          method: 'GET',
          redirect: 'follow',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'bsf-incubator-hub',
            'Cache-Control': 'no-cache',
          },
        });
        if (!res.ok) {
          return jsonRes({ ok: false, error: `GitHub HTTP ${res.status}` }, 502);
        }
        const data = (await res.json()) as Record<string, unknown>;
        return jsonRes({
          ok: true,
          version: String(data.version ?? ''),
          file: String(data.file ?? 'BSF_Incubator.ino.bin'),
          size: Number(data.size ?? 0),
          sha256: String(data.sha256 ?? ''),
          notes: String(data.notes ?? ''),
          checkedAt: new Date().toISOString(),
        });
      } catch (err) {
        return jsonRes({ ok: false, error: err instanceof Error ? err.message : String(err) }, 502);
      }
    }

    // Forward historical data requests to Google Apps Script (so 7-day charts & CSV keep working)
    if (url.pathname === '/api/telemetry' && request.method === 'GET') {
      const scriptUrl = env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL;
      const target = new URL(scriptUrl);
      target.searchParams.set('action', 'data');
      target.searchParams.set('range', (url.searchParams.get('range') || '24h').toLowerCase());
      target.searchParams.set('limit', url.searchParams.get('limit') || '400');
      if (env.API_SECRET) target.searchParams.set('key', env.API_SECRET);

      try {
        const res = await fetch(target.toString(), {
          method: 'GET',
          redirect: 'follow',
          headers: { Accept: 'application/json' },
        });
        const text = await res.text();
        return new Response(text, {
          status: res.ok ? 200 : 502,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, s-maxage=8, stale-while-revalidate=15',
            ...CORS_HEADERS,
          },
        });
      } catch (err) {
        return jsonRes({ ok: false, error: err instanceof Error ? err.message : String(err) }, 502);
      }
    }

    // Route real-time WebSocket & command traffic to the singleton hub DO
    const stub = env.INCUBATOR_HUB.get(env.INCUBATOR_HUB.idFromName('main'));
    return stub.fetch(request);
  },
};
