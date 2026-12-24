import type { DeviceState, TelemetryPoint, TelemetryStats } from '../types/telemetry';

interface ColorStop {
  d: number;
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

/**
 * Exact port of deltaToColor() from ESP32 ui_manager.h:
 * Green = approaching / within Target ± Hys, Orange/Red = above target, Blue/White = far below target
 */
export function deltaToColor(
  delta: number,
  hys: number,
  minHys: number,
  spanStep1: number,
  spanStep2: number,
  spanMax: number,
): { r: number; g: number; b: number; hex: string } {
  const hz = hys > minHys ? hys : minHys;
  const stops: ColorStop[] = [
    { d: -(hz + spanMax * 1.33), r: 232, g: 246, b: 255 }, // ต่ำกว่าเป้ามาก : ขาวอมฟ้า
    { d: -(hz + spanMax), r: 125, g: 211, b: 252 }, // ต่ำกว่าเป้า     : ฟ้าอ่อน
    { d: -(hz + spanStep2), r: 59, g: 130, b: 246 }, // ยังต่ำกว่าเป้า  : น้ำเงิน
    { d: -(hz + spanStep1), r: 74, g: 222, b: 128 }, // ใกล้ถึงเป้า     : เขียวอ่อน (ไม่ออกน้ำเงิน)
    { d: -hz, r: 34, g: 197, b: 94 }, // ขอบล่างเป้าหมาย : เขียว
    { d: 0, r: 34, g: 197, b: 94 }, // ตรงเป้าหมาย     : เขียวสด
    { d: hz, r: 34, g: 197, b: 94 }, // ขอบบนเป้าหมาย  : เขียว
    { d: hz + spanStep1, r: 249, g: 115, b: 22 }, // เริ่มสูงกว่าเป้า : ส้มแดง
    { d: hz + spanStep2, r: 239, g: 68, b: 68 }, // สูงกว่าเป้า     : แดง
    { d: hz + spanMax, r: 220, g: 38, b: 38 }, // สูงกว่าเป้ามาก : แดงเข้ม
  ];

  if (delta <= stops[0].d) {
    const s = stops[0];
    return { r: s.r, g: s.g, b: s.b, hex: rgbToHex(s.r, s.g, s.b) };
  }
  const last = stops[stops.length - 1];
  if (delta >= last.d) {
    return { r: last.r, g: last.g, b: last.b, hex: rgbToHex(last.r, last.g, last.b) };
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (delta >= a.d && delta <= b.d) {
      const ratio = (delta - a.d) / (b.d - a.d);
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

export function tempToColor(t: number, target: number, hys = 0.5) {
  const c = deltaToColor(t - target, hys, 0.2, 0.5, 1.5, 3.0);
  return { stroke: c.hex, text: mixWithWhite(c) };
}

export function humToColor(h: number, target: number, hys = 3.0) {
  const c = deltaToColor(h - target, hys, 1.0, 3.0, 9.0, 18.0);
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
