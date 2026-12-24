export type DeviceState =
  | 'PAUSED'
  | 'SENS_ERR'
  | 'HEAT_ON'
  | 'HEAT_REST'
  | 'COOL'
  | 'WAIT_HEAT'
  | 'WAIT_COOL'
  | 'IDLE'
  | 'TEST'
  | string;

export type TimeRange = '1h' | '6h' | '24h' | '7d';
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
  code?: string;
  error?: string;
}

export type ConnectionMode = 'live' | 'demo' | 'error';

export interface DashboardConfig {
  appsScriptUrl: string;
  useEdgeProxy: boolean;
  pollIntervalMs: number;
  offlineThresholdSec: number;
  tempHys: number;
  humHys: number;
}
