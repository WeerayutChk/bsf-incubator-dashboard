import type { DeviceState, TelemetryPoint, TelemetryStats } from '../types/telemetry';

interface ColorStop {
  v: number;
  r: number;
  g: number;
  b: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function interpolateStops(value: number, stops: ColorStop[]): { r: number; g: number; b: number; hex: string } {
  if (value <= stops[0].v) {
    const s = stops[0];
    return { r: s.r, g: s.g, b: s.b, hex: rgbToHex(s.r, s.g, s.b) };
  }
  const last = stops[stops.length - 1];
  if (value >= last.v) {
    return { r: last.r, g: last.g, b: last.b, hex: rgbToHex(last.r, last.g, last.b) };
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (value >= a.v && value <= b.v) {
      const ratio = (value - a.v) / (b.v - a.v);
      const r = a.r + (b.r - a.r) * ratio;
      const g = a.g + (b.g - a.g) * ratio;
      const bl = a.b + (b.b - a.b) * ratio;
      return { r, g, b: bl, hex: rgbToHex(r, g, bl) };
    }
  }
  return { r: 34, g: 197, b: 94, hex: '#22C55E' };
}

/** Matches lv_color_mix(tCol, 0xFFFFFF, 110) — 110/255 ≈ 43% color, 57% white */
export function mixWithWhite(rgb: { r: number; g: number; b: number }, colorWeight = 110 / 255): string {
  const w = Math.max(0, Math.min(1, colorWeight));
  return rgbToHex(
    rgb.r * w + 255 * (1 - w),
    rgb.g * w + 255 * (1 - w),
    rgb.b * w + 255 * (1 - w),
  );
}

/**
 * Absolute comfort gradient (1:1 with ESP32 ui_manager.h):
 * 28°C = Green, Cold = Blue -> Sky -> White, Hot = Yellow -> Orange -> Deep Red
 */
const TEMP_COMFORT_STOPS: ColorStop[] = [
  { v: 12, r: 255, g: 255, b: 255 }, // เย็นสุด     : ขาว
  { v: 18, r: 125, g: 211, b: 252 }, // เย็นมาก     : ฟ้าอ่อน
  { v: 22, r: 37, g: 99, b: 235 }, // เย็น        : น้ำเงิน
  { v: 25.5, r: 74, g: 222, b: 128 }, // เริ่มเย็นสบาย : เขียวอ่อน
  { v: 28, r: 34, g: 197, b: 94 }, // เหมาะสม     : เขียวสด
  { v: 31, r: 250, g: 204, b: 21 }, // เริ่มอุ่น     : เหลือง
  { v: 35, r: 249, g: 115, b: 22 }, // ร้อน        : ส้ม
  { v: 42, r: 220, g: 38, b: 38 }, // ร้อนจัด     : แดงจัด
];

/**
 * Absolute comfort gradient (1:1 with ESP32 ui_manager.h):
 * 60%RH = Green, Dry = Blue -> Sky -> White, Humid = Yellow -> Orange -> Deep Red
 */
const HUM_COMFORT_STOPS: ColorStop[] = [
  { v: 15, r: 255, g: 255, b: 255 }, // แห้งสุด     : ขาว
  { v: 30, r: 125, g: 211, b: 252 }, // แห้งมาก     : ฟ้าอ่อน
  { v: 42, r: 37, g: 99, b: 235 }, // แห้ง        : น้ำเงิน
  { v: 52, r: 74, g: 222, b: 128 }, // เริ่มกำลังดี  : เขียวอ่อน
  { v: 60, r: 34, g: 197, b: 94 }, // เหมาะสม     : เขียวสด
  { v: 70, r: 250, g: 204, b: 21 }, // เริ่มชื้น     : เหลือง
  { v: 80, r: 249, g: 115, b: 22 }, // ชื้นสูง      : ส้ม
  { v: 92, r: 220, g: 38, b: 38 }, // ชื้นจัด      : แดงจัด
];

export function tempToColor(t: number, _target = 28.0, _hys = 0.5) {
  const c = interpolateStops(t, TEMP_COMFORT_STOPS);
  return { stroke: c.hex, text: mixWithWhite(c) };
}

export function humToColor(h: number, _target = 60.0, _hys = 3.0) {
  const c = interpolateStops(h, HUM_COMFORT_STOPS);
  return { stroke: c.hex, text: mixWithWhite(c) };
}

/** Exact Wi-Fi 4-bar thresholds from ESP32 ui_manager.h */
export function getWifiBars(rssi: number, online: boolean): { activeBars: number; color: string; label: string } {
  if (!online || rssi === 0 || Number.isNaN(rssi)) {
    return { activeBars: 0, color: '#334155', label: 'Offline' };
  }
  if (rssi >= -55) return { activeBars: 4, color: '#34D399', label: 'Excellent' };
  if (rssi >= -67) return { activeBars: 3, color: '#34D399', label: 'Good' };
  if (rssi >= -78) return { activeBars: 2, color: '#FBBF24', label: 'Fair' };
  return { activeBars: 1, color: '#F87171', label: 'Weak' };
}

export interface ThermalBadgeMeta {
  label: string;
  labelTh: string;
  bg: string;
  pulse: boolean;
  spinner: boolean;
  textColor: string;
}

export function getThermalBadgeMeta(state: DeviceState): ThermalBadgeMeta {
  switch (state) {
    case 'HEAT_ON':
    case 'HEAT':
      return { label: 'HEATING', labelTh: 'กำลังทำความร้อน', bg: '#EA580C', pulse: true, spinner: false, textColor: '#FFFFFF' };
    case 'HEAT_REST':
      return { label: 'HEAT REST', labelTh: 'พักขดลวดกระจายความร้อน', bg: '#9A3412', pulse: false, spinner: false, textColor: '#FFFFFF' };
    case 'COOL':
      return { label: 'COOLING', labelTh: 'กำลังทำความเย็น', bg: '#0284C7', pulse: true, spinner: false, textColor: '#FFFFFF' };
    case 'WAIT_HEAT':
      return { label: 'WAIT -> HEAT', labelTh: 'รอสลับเป็นความร้อน', bg: '#CA8A04', pulse: false, spinner: true, textColor: '#FFFFFF' };
    case 'WAIT_COOL':
      return { label: 'WAIT -> COOL', labelTh: 'รอสลับเป็นความเย็น', bg: '#CA8A04', pulse: false, spinner: true, textColor: '#FFFFFF' };
    case 'DEFROST':
      return { label: 'DEFROST', labelTh: 'กำลังละลายน้ำแข็ง', bg: '#0369A1', pulse: false, spinner: true, textColor: '#FFFFFF' };
    case 'SENS_ERR':
      return { label: 'SENS ERR', labelTh: 'เซนเซอร์ขัดข้อง', bg: '#DC2626', pulse: true, spinner: false, textColor: '#FFFFFF' };
    case 'PAUSED':
      return { label: 'PAUSED', labelTh: 'หยุดชั่วคราว', bg: '#475569', pulse: false, spinner: false, textColor: '#E2E8F0' };
    case 'IDLE':
    default:
      return { label: state === 'IDLE' ? 'IDLE' : state || 'IDLE', labelTh: 'สแตนด์บาย', bg: '#475569', pulse: false, spinner: false, textColor: '#FFFFFF' };
  }
}

export function getStateTagStyle(state: DeviceState): { bg: string; text: string; border: string } {
  switch (state) {
    case 'HEAT_ON':
    case 'HEAT':
      return { bg: 'rgba(234,88,12,0.18)', text: '#FB923C', border: 'rgba(234,88,12,0.4)' };
    case 'HEAT_REST':
      return { bg: 'rgba(154,52,18,0.22)', text: '#FDBA74', border: 'rgba(194,65,12,0.4)' };
    case 'COOL':
      return { bg: 'rgba(2,132,199,0.2)', text: '#38BDF8', border: 'rgba(2,132,199,0.45)' };
    case 'DEFROST':
      return { bg: 'rgba(3,105,161,0.25)', text: '#7DD3FC', border: 'rgba(56,189,248,0.5)' };
    case 'WAIT_HEAT':
    case 'WAIT_COOL':
      return { bg: 'rgba(202,138,4,0.2)', text: '#FBBF24', border: 'rgba(202,138,4,0.45)' };
    case 'SENS_ERR':
      return { bg: 'rgba(220,38,38,0.2)', text: '#F87171', border: 'rgba(239,68,68,0.45)' };
    case 'PAUSED':
      return { bg: 'rgba(239,68,68,0.14)', text: '#FCA5A5', border: 'rgba(239,68,68,0.35)' };
    default:
      return { bg: 'rgba(71,85,105,0.25)', text: '#CBD5E1', border: 'rgba(100,116,139,0.35)' };
  }
}

export function isValidTemp(t: number): boolean {
  return Number.isFinite(t) && t > -50 && t < 85;
}

export function isValidHum(h: number): boolean {
  return Number.isFinite(h) && h >= 0 && h <= 100;
}

export function computeStats(rows: TelemetryPoint[]): TelemetryStats {
  let tMin = Infinity;
  let tMax = -Infinity;
  let tSum = 0;
  let tCnt = 0;
  let hMin = Infinity;
  let hMax = -Infinity;
  let hSum = 0;
  let hCnt = 0;
  let heatCnt = 0;
  let coolCnt = 0;
  let humidCnt = 0;
  let exhCnt = 0;

  for (const r of rows) {
    if (isValidTemp(r.t)) {
      if (r.t < tMin) tMin = r.t;
      if (r.t > tMax) tMax = r.t;
      tSum += r.t;
      tCnt++;
    }
    if (isValidHum(r.h)) {
      if (r.h < hMin) hMin = r.h;
      if (r.h > hMax) hMax = r.h;
      hSum += r.h;
      hCnt++;
    }
    if (r.heat) heatCnt++;
    if (r.cool) coolCnt++;
    if (r.humid) humidCnt++;
    if (r.exh) exhCnt++;
  }

  const total = rows.length || 1;
  return {
    tMin: tCnt > 0 ? tMin : 0,
    tMax: tCnt > 0 ? tMax : 0,
    tAvg: tCnt > 0 ? tSum / tCnt : 0,
    hMin: hCnt > 0 ? hMin : 0,
    hMax: hCnt > 0 ? hMax : 0,
    hAvg: hCnt > 0 ? hSum / hCnt : 0,
    validCount: Math.max(tCnt, hCnt),
    heatPct: (heatCnt / total) * 100,
    coolPct: (coolCnt / total) * 100,
    humidPct: (humidCnt / total) * 100,
    exhPct: (exhCnt / total) * 100,
  };
}

export function formatUptime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${h}h ${pad(m)}m`;
  if (h > 0) return `${h}:${pad(m)}:${pad(r)}`;
  return `${pad(m)}:${pad(r)}`;
}

export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '--';
  const diffSec = Math.max(0, Math.round((nowMs - t) / 1000));
  if (diffSec < 10) return 'เมื่อสักครู่';
  if (diffSec < 60) return `${diffSec} วิ. ที่แล้ว`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ${diffMin % 60} น. ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} วันที่แล้ว`;
}

export function formatThaiDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatThaiTime(iso: string, includeDate = false): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  if (includeDate) {
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return d.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
