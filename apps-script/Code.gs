/**
 * BSF Incubator — Google Apps Script Backend (doPost + doGet + Remote Control)
 * ---------------------------------------------------------------------------
 * วิธีติดตั้ง (รักษา URL เดิม ไม่ต้องเปลี่ยน URL ใน ESP32!):
 *   1. เปิด Google Sheet: BSF_Incubator_Log
 *   2. ไปที่ ส่วนขยาย (Extensions) -> Apps Script
 *   3. แทนที่โค้ดเดิมด้วยไฟล์นี้ทั้งหมด
 *   4. ตั้งค่า PIN สำหรับสั่งงานจากหน้าเว็บ (สำคัญ! ป้องกันคนอื่นกดเล่น):
 *      - ไปที่ การตั้งค่าโปรเจกต์ (Project Settings / รูปเฟืองซ้ายมือ)
 *      - เลื่อนลงไปที่ "Script Properties" -> กด "Add script property"
 *      - Property: CONTROL_PIN
 *      - Value:    รหัสผ่าน/PIN ที่ต้องการ (เช่น 4829 หรือ 6 หลัก)
 *      - กด Save script properties
 *   5. กด Deploy -> Manage deployments -> รูปดินสอ (Edit)
 *      -> Version: เลือก "New version"
 *      -> Execute as: Me
 *      -> Who has access: Anyone
 *      -> กด Deploy
 *
 * Endpoints:
 *   POST <WEB_APP_URL>   { rows: [...] }                      -> บันทึกข้อมูลจาก ESP32
 *   POST <WEB_APP_URL>   { action: "command", pin, cmd: {} }  -> สั่งงานจาก Web Dashboard
 *   GET  <WEB_APP_URL>?action=data&range=1h|6h|24h|7d&limit=400
 *   GET  <WEB_APP_URL>?action=latest
 *   GET  <WEB_APP_URL>?action=poll_cmd&ack=<lastCmdId>        -> ESP32 ดึงคำสั่งล่าสุด
 */

var SHEET_NAME = 'ชีต1';
var API_SECRET = ''; // เว้นว่างไว้ถ้าเปิดสาธารณะแบบ read-only หรือใส่คีย์เดียวกับใน Cloudflare Env
var CMD_TTL_MS = 120 * 1000; // คำสั่งหมดอายุอัตโนมัติใน 2 นาที ป้องกันเปิดเครื่องเองตอนเน็ตกลับมา
var MAX_PIN_FAILS = 5;
var PIN_LOCK_SEC = 120;

var PROP_CONTROL_PIN = 'CONTROL_PIN';
var PROP_PENDING_CMD = 'PENDING_CMD_JSON';
var PROP_LAST_ACK_ID = 'LAST_ACK_CMD_ID';

var LOG_HEADERS = [
  'Timestamp',
  'Uptime_s',
  'FW',
  'Temp_C',
  'Hum_RH',
  'Target_T',
  'Target_H',
  'State',
  'Heat_On',
  'Cool_On',
  'Humid_On',
  'RSSI_dBm',
  'Exhaust_On',
  'Humid_Lvl',
  'dT_cpm',
  'dH_rpm',
  'Wait_s',
];

function getLogSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(LOG_HEADERS);
  } else {
    // Auto-add extended status headers (M1:Q1) for existing 12-column sheets without touching old rows
    var extRange = sheet.getRange(1, 13, 1, 5);
    var extVals = extRange.getValues()[0];
    if (!extVals[0]) {
      extRange.setValues([LOG_HEADERS.slice(12)]);
    }
  }
  return sheet;
}

function getControlPin_() {
  var val = PropertiesService.getScriptProperties().getProperty(PROP_CONTROL_PIN);
  return val ? String(val).trim() : '';
}

function getPendingCmd_() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(PROP_PENDING_CMD);
  if (!raw) return null;
  try {
    var cmd = JSON.parse(raw);
    var ageMs = Date.now() - Number(cmd.ts || 0);
    if (!cmd || !cmd.id || ageMs > CMD_TTL_MS) {
      props.deleteProperty(PROP_PENDING_CMD);
      return null;
    }
    cmd.age_ms = Math.max(0, Math.round(ageMs));
    return cmd;
  } catch (e) {
    props.deleteProperty(PROP_PENDING_CMD);
    return null;
  }
}

function handleCommandPost_(payload) {
  var configuredPin = getControlPin_();
  if (!configuredPin) {
    return jsonOut_({
      ok: false,
      code: 'PIN_NOT_CONFIGURED',
      error: 'ยังไม่ได้ตั้งค่า CONTROL_PIN ใน Script Properties ของ Apps Script',
    });
  }

  var cache = CacheService.getScriptCache();
  var lockKey = 'pin_fail_lock';
  var failKey = 'pin_fail_count';
  if (cache.get(lockKey)) {
    return jsonOut_({
      ok: false,
      code: 'PIN_LOCKED',
      error: 'กรอก PIN ผิดหลายครั้ง กรุณารอ 2 นาทีแล้วลองใหม่',
    });
  }

  var submittedPin = String(payload.pin || '').trim();
  if (submittedPin !== configuredPin) {
    var fails = Number(cache.get(failKey) || 0) + 1;
    if (fails >= MAX_PIN_FAILS) {
      cache.put(lockKey, '1', PIN_LOCK_SEC);
      cache.remove(failKey);
      return jsonOut_({
        ok: false,
        code: 'PIN_LOCKED',
        error: 'กรอก PIN ผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 2 นาที',
      });
    }
    cache.put(failKey, String(fails), 300);
    return jsonOut_({
      ok: false,
      code: 'INVALID_PIN',
      error: 'รหัส PIN ไม่ถูกต้อง (เหลือโอกาส ' + (MAX_PIN_FAILS - fails) + ' ครั้ง)',
    });
  }

  // PIN ถูกต้อง -> ล้างตัวนับพลาด
  cache.remove(failKey);

  var cmdIn = payload.cmd || {};
  var type = String(cmdIn.type || '');
  var cleanCmd = null;
  var nowMs = Date.now();

  if (type === 'set_run') {
    cleanCmd = {
      id: nowMs,
      ts: nowMs,
      type: 'set_run',
      value: cmdIn.value ? 1 : 0,
    };
  } else if (type === 'manual') {
    var target = String(cmdIn.target || '');
    if (target !== 'heat' && target !== 'cool' && target !== 'humid') {
      return jsonOut_({ ok: false, code: 'INVALID_TARGET', error: 'Invalid manual target' });
    }
    cleanCmd = {
      id: nowMs,
      ts: nowMs,
      type: 'manual',
      target: target,
      value: cmdIn.value ? 1 : 0,
    };
  } else if (type === 'verify_pin') {
    return jsonOut_({ ok: true, verified: true });
  } else {
    return jsonOut_({ ok: false, code: 'INVALID_CMD', error: 'Unknown command type' });
  }

  PropertiesService.getScriptProperties().setProperty(PROP_PENDING_CMD, JSON.stringify(cleanCmd));
  cleanCmd.age_ms = 0;

  return jsonOut_({
    ok: true,
    queued: true,
    pendingCmd: cleanCmd,
  });
}

/**
 * รับข้อมูล Batch จาก ESP32-S3 หรือคำสั่งควบคุมจาก Web Dashboard
 */
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);

    // 1) คำสั่งควบคุมจากเว็บ Dashboard (ต้องผ่าน PIN)
    if (payload && payload.action === 'command') {
      return handleCommandPost_(payload);
    }

    // 2) รับ ack จาก ESP32 หากแนบมาพร้อม batch
    if (payload && payload.ack_cmd_id) {
      var ackId = Number(payload.ack_cmd_id);
      var cur = getPendingCmd_();
      if (cur && Number(cur.id) <= ackId) {
        PropertiesService.getScriptProperties().deleteProperty(PROP_PENDING_CMD);
        PropertiesService.getScriptProperties().setProperty(PROP_LAST_ACK_ID, String(ackId));
      }
    }

    // 3) รับข้อมูล Telemetry Batch จาก ESP32-S3 (ทุก 60s หรือทันทีหลังรับคำสั่ง)
    var rows = (payload && payload.rows) || [];
    if (!rows.length) {
      return jsonOut_({ ok: true, added: 0 });
    }

    var sheet = getLogSheet_();
    var nowMs = Date.now();
    var values = [];

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var agoMs = Number(r.ago_ms || 0);
      var ts = new Date(nowMs - agoMs);
      values.push([
        ts,
        Number(r.up || 0),
        String(r.fw || ''),
        Number(r.t),
        Number(r.h),
        Number(r.t_set),
        Number(r.h_set),
        String(r.st || 'IDLE'),
        Number(r.heat || 0),
        Number(r.cool || 0),
        Number(r.humid || 0),
        Number(r.rssi || 0),
        Number(r.exh || 0),
        Number(r.h_lvl || 0),
        r.dt !== undefined ? Number(r.dt) : '',
        r.dh !== undefined ? Number(r.dh) : '',
        r.wait_s !== undefined ? Number(r.wait_s) : '',
      ]);
    }

    var startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, values.length, 17).setValues(values);
    sheet.getRange(startRow, 1, values.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');

    return jsonOut_({ ok: true, added: values.length, pendingCmd: getPendingCmd_() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/**
 * ส่งข้อมูล JSON ให้ Web Dashboard และให้ ESP32 ดึงคำสั่งควบคุม
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || 'data').toLowerCase();

    // Endpoint น้ำหนักเบาสำหรับ ESP32-S3 เช็กคำสั่งทุก 10 วินาที
    if (action === 'poll_cmd') {
      var ackParam = Number(params.ack || 0);
      var props = PropertiesService.getScriptProperties();
      var pending = getPendingCmd_();
      if (ackParam > 0 && pending && Number(pending.id) <= ackParam) {
        props.deleteProperty(PROP_PENDING_CMD);
        props.setProperty(PROP_LAST_ACK_ID, String(ackParam));
        pending = null;
      }
      return jsonOut_({
        ok: true,
        cmd: pending,
      });
    }

    // ตรวจสอบ API Secret (ถ้าตั้งค่าไว้)
    if (API_SECRET && params.key !== API_SECRET) {
      return jsonOut_({ ok: false, code: 'UNAUTHORIZED', error: 'Invalid API key' });
    }

    var range = String(params.range || '24h').toLowerCase();
    var limit = Math.min(Math.max(parseInt(params.limit, 10) || 400, 10), 2000);
    var pinConfigured = getControlPin_() !== '';
    var pendingCmd = getPendingCmd_();

    var sheet = getLogSheet_();
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonOut_({
        ok: true,
        source: 'apps-script',
        range: range,
        totalRows: 0,
        returnedRows: 0,
        latest: null,
        rows: [],
        pinConfigured: pinConfigured,
        pendingCmd: pendingCmd,
        fetchedAt: new Date().toISOString(),
      });
    }

    // หากขอเฉพาะแถวล่าสุด
    if (action === 'latest') {
      var latestArr = sheet.getRange(lastRow, 1, 1, 17).getValues()[0];
      return jsonOut_({
        ok: true,
        source: 'apps-script',
        totalRows: lastRow - 1,
        latest: mapRow_(latestArr),
        pinConfigured: pinConfigured,
        pendingCmd: pendingCmd,
        fetchedAt: new Date().toISOString(),
      });
    }

    var maxScan = range === '7d' || range === 'all' ? 65000 : 12000;
    var startRow = Math.max(2, lastRow - maxScan + 1);
    var numRows = lastRow - startRow + 1;
    var rawValues = sheet.getRange(startRow, 1, numRows, 17).getValues();

    var nowMs = Date.now();
    var rangeMsMap = {
      '1h': 3600 * 1000,
      '6h': 6 * 3600 * 1000,
      '24h': 24 * 3600 * 1000,
      '7d': 7 * 24 * 3600 * 1000,
    };
    var cutoffMs = rangeMsMap[range] ? nowMs - rangeMsMap[range] : 0;

    var allValid = [];
    var filtered = [];
    for (var i = 0; i < rawValues.length; i++) {
      var r = rawValues[i];
      if (!r[0] || String(r[2]) === 'TEST') continue;
      var item = mapRow_(r);
      allValid.push(item);
      if (cutoffMs === 0 || new Date(item.ts).getTime() >= cutoffMs) {
        filtered.push(item);
      }
    }

    var outputRows = filtered;
    if (filtered.length > limit) {
      outputRows = [];
      var step = (filtered.length - 1) / (limit - 1);
      for (var j = 0; j < limit - 1; j++) {
        outputRows.push(filtered[Math.round(j * step)]);
      }
      outputRows.push(filtered[filtered.length - 1]);
    }

    return jsonOut_({
      ok: true,
      source: 'apps-script',
      range: range,
      totalRows: lastRow - 1,
      matchedRows: filtered.length,
      returnedRows: outputRows.length,
      latest: allValid.length > 0 ? allValid[allValid.length - 1] : null,
      rows: outputRows,
      pinConfigured: pinConfigured,
      pendingCmd: pendingCmd,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonOut_({ ok: false, code: 'SCRIPT_ERROR', error: String(err) });
  }
}

function mapRow_(r) {
  var tsIso = r[0] instanceof Date ? r[0].toISOString() : new Date(r[0]).toISOString();
  return {
    ts: tsIso,
    up: Number(r[1] || 0),
    fw: String(r[2] || ''),
    t: Number(r[3]),
    h: Number(r[4]),
    t_set: Number(r[5]),
    h_set: Number(r[6]),
    st: String(r[7] || 'IDLE'),
    heat: Number(r[8] || 0) === 1 ? 1 : 0,
    cool: Number(r[9] || 0) === 1 ? 1 : 0,
    humid: Number(r[10] || 0) === 1 ? 1 : 0,
    rssi: Number(r[11] || 0),
    exh: Number(r[12] || 0) === 1 ? 1 : 0,
    h_lvl: Number(r[13] || 0),
    dt: r[14] !== '' && r[14] !== undefined && r[14] !== null ? Number(r[14]) : null,
    dh: r[15] !== '' && r[15] !== undefined && r[15] !== null ? Number(r[15]) : null,
    wait_s: r[16] !== '' && r[16] !== undefined && r[16] !== null ? Number(r[16]) : 0,
  };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
