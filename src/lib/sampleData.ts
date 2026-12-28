import type { TelemetryPoint, TelemetryResponse, TimeRange } from '../types/telemetry';
import { computeStats } from './theme';

/**
 * Generates clearly-labeled preview telemetry mirroring the real 88L BSF incubator
 * control cycles (smart predictive HEAT/COOL pulses + humidifier burst) so users
 * can inspect every gauge, chart mode, and status badge before doGet() is deployed.
 */
export function buildDemoResponse(range: TimeRange): TelemetryResponse {
  const now = Date.now();
  const rangeConfig: Record<TimeRange, { durationMs: number; points: number }> = {
    '15m': { durationMs: 15 * 60_000, points: 90 },
    '1h': { durationMs: 3600_000, points: 120 },
    '6h': { durationMs: 6 * 3600_000, points: 180 },
    '24h': { durationMs: 24 * 3600_000, points: 240 },
    '7d': { durationMs: 7 * 24 * 3600_000, points: 280 },
  };

  const { durationMs, points } = rangeConfig[range];
  const stepMs = durationMs / (points - 1);
  const tSet = 27.0;
  const hSet = 60.0;

  const rows: TelemetryPoint[] = [];
  for (let i = 0; i < points; i++) {
    const tsMs = now - durationMs + i * stepMs;
    const phase = i * 0.22;
    const temp = Number((tSet + Math.sin(phase) * 0.95 + Math.cos(phase * 0.43) * 0.28).toFixed(2));
    const hum = Number((hSet + Math.cos(phase * 0.72) * 3.8 + Math.sin(phase * 0.29) * 1.4).toFixed(2));

    let st: TelemetryPoint['st'] = 'IDLE';
    let heat = false;
    let cool = false;
    const humid = hum < hSet - 1.8;

    const slope = Math.cos(phase);
    if (temp > tSet + 0.55 && slope >= -0.25) {
      st = 'COOL';
      cool = true;
    } else if (temp > tSet + 0.45 && slope < -0.25) {
      st = 'WAIT_HEAT';
    } else if (temp < tSet - 0.55) {
      st = i % 3 === 0 ? 'HEAT_ON' : 'HEAT_REST';
      heat = st === 'HEAT_ON';
    } else if (temp < tSet - 0.35 && slope < 0) {
      st = 'WAIT_COOL';
    }

    rows.push({
      ts: new Date(tsMs).toISOString(),
      up: Math.round(14500 + (i * stepMs) / 1000),
      fw: '1.0.17',
      t: temp,
      h: hum,
      t_set: tSet,
      h_set: hSet,
      st,
      heat,
      cool,
      humid,
      rssi: -38 - Math.round(Math.abs(Math.sin(i * 0.35)) * 12),
    });
  }

  return {
    ok: true,
    source: 'demo-preview',
    range,
    totalRows: 1035,
    returnedRows: rows.length,
    latest: rows[rows.length - 1],
    rows,
    stats: computeStats(rows),
    fetchedAt: new Date(now).toISOString(),
  };
}
