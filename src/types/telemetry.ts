export type DeviceState =
  | 'PAUSED'
  | 'SENS_ERR'
  | 'HEAT_ON'
  | 'HEAT_REST'
  | 'COOL'
  | 'WAIT_HEAT'
  | 'WAIT_COOL'
  | 'DEFROST'
  | 'IDLE'
  | 'TEST'
  | string;

export type TimeRange = '15m' | '1h' | '6h' | '24h' | '7d';
export type ChartMode = 'temp' | 'hum' | 'both';

export interface TelemetryPoint {
  ts: string; // ISO-8601 timestamp
  up: number; // Uptime in seconds
  fw: string; // Firmware version e.g. "1.0.17"
  t: number; // Temp_C (-99.9 when sensor error)
  h: number; // Hum_RH (-1 when sensor error)
  t_set: number; // Target_T (°C)
  h_set: number; // Target_H (%RH)
  st: DeviceState; // State string
  heat: boolean; // Heat_On (0/1)
  cool: boolean; // Cool_On (0/1)
  humid: boolean; // Humid_On (0/1)
  exh?: boolean; // Exhaust / Dehumidifying Fan (IO6 Active-HIGH, 0/1)
  h_lvl?: number; // Atomizer nozzle level (0=off, 1=1 head, 2=3 heads, 3=5 heads)
  dt?: number | null; // Temperature slope (°C/min)
  dh?: number | null; // Humidity slope (%RH/min)
  wait_s?: number; // Wait / Defrost countdown remaining (s)
  rssi: number; // RSSI_dBm
}

export interface TelemetryStats {
  tMin: number;
  tMax: number;
  tAvg: number;
  hMin: number;
  hMax: number;
  hAvg: number;
  validCount: number;
  heatPct: number;
  coolPct: number;
  humidPct: number;
  exhPct: number;
}

export interface DeviceTuningConfig {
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
  en_heat: number; // 1 = enabled in AUTO mode, 0 = disabled
  en_cool: number;
  en_hum: number;
  en_exh: number;
  am_en?: number;  // Anti-Mold idle ventilation while PAUSED (1 = enabled)
  am_int?: number; // minutes between vents (10..240)
  am_dur?: number; // vent duration in minutes (1..15)
  lrn_st?: number;  // 0=IDLE, 1..3=Phase A(32C->20C->12C), 6=AI TRAIN/EVAL, 4=CONVERGED, 5=CANCEL
  lrn_pct?: number; // 0..100
  lrn_obs?: number; // observed cycles in Phase A
  lrn_ok?: number;  // 1=calibrated coefficients saved in NVS
  lrn_hk?: number;  // heat coast lead gain
  lrn_ck?: number;  // cool pull coast lead gain
  lrn_cs?: number;  // cool steady-state lead gain
  lrn_hr?: number;  // hum %RH/min per nozzle
  lrn_c1?: number;  // cool band 1 (12-18C)
  lrn_c2?: number;  // cool band 2 (18-25C)
  lrn_ep?: number;  // current AI epoch
  lrn_mx?: number;  // max AI epochs
  lrn_bst?: number; // best % swing score (lower = better)
  lrn_cur?: number; // last eval % swing score
  lrn_tsw?: number; // best peak-to-peak Temp swing (C)
  lrn_hsw?: number; // best peak-to-peak Hum swing (%RH)
  lrn_imp?: number; // accepted improvements count
  lrn_res?: number; // 0=none, 1=ACCEPTED, 2=REVERTED
  lrn_stl?: number; // 1=settling before eval window
}

export const DEFAULT_DEVICE_CONFIG: DeviceTuningConfig = {
  t_set: 28.0,
  t_hys: 0.5,
  h_set: 60,
  h_hys: 3,
  dead_s: 5,
  hf_gap: 2.5,
  hf_on: 25,
  hf_rst: 25,
  hn_on: 15,
  hn_rst: 45,
  h_mon: 15,
  h_roff: 60,
  hm_gap: 1.2,
  hm_rat: 0.2,
  hm_pc: 60,
  hm_ph: 45,
  hm_cf: 10,
  en_heat: 1,
  en_cool: 1,
  en_hum: 1,
  en_exh: 1,
  am_en: 1,
  am_int: 60,
  am_dur: 3,
};

export interface OtaReleaseInfo {
  ok: boolean;
  version: string;
  file: string;
  size: number;
  sha256: string;
  notes: string;
  checkedAt: string;
}

export interface WifiScanNetwork {
  ssid: string;
  rssi: number;
  enc: boolean;
}

export type RemoteCommand =
  | { type: 'set_run'; value: 0 | 1 }
  | { type: 'manual'; target: 'heat' | 'cool' | 'humid' | 'exhaust'; value: 0 | 1 }
  | { type: 'set_cfg'; cfg: DeviceTuningConfig }
  | { type: 'set_wifi'; ssid: string; pass: string }
  | { type: 'scan_wifi' }
  | { type: 'ota_check' }
  | { type: 'ota_update' }
  | { type: 'learn_start' }
  | { type: 'learn_stop' }
  | { type: 'verify_pin' };

export interface PendingCommand {
  id: number;
  ts: number;
  age_ms?: number;
  type: 'set_run' | 'manual' | 'set_cfg' | 'set_wifi' | 'scan_wifi' | 'ota_check' | 'ota_update' | 'learn_start' | 'learn_stop' | 'verify_pin';
  target?: 'heat' | 'cool' | 'humid' | 'exhaust';
  value?: 0 | 1;
  cfg?: DeviceTuningConfig;
  ssid?: string;
}

export interface TelemetryResponse {
  ok: boolean;
  source?: string;
  range: TimeRange;
  totalRows: number;
  returnedRows: number;
  latest: TelemetryPoint | null;
  rows: TelemetryPoint[];
  fetchedAt: string;
  stats?: TelemetryStats;
  pinConfigured?: boolean;
  pendingCmd?: PendingCommand | null;
  code?: string;
  error?: string;
}

export type ConnectionMode = 'live' | 'demo' | 'error';

export interface DashboardConfig {
  appsScriptUrl: string;
  realtimeUrl: string;
  useEdgeProxy: boolean;
  pollIntervalMs: number;
  offlineThresholdSec: number;
  tempHys: number;
  humHys: number;
}
