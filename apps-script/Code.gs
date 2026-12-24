/**
 * BSF Incubator — Google Apps Script Backend (doPost + doGet)
 * ---------------------------------------------------------------------------
 * วิธีติดตั้ง (รักษา URL เดิม ไม่ต้องแก้โค้ดใน ESP32!):
 *   1. เปิด Google Sheet: BSF_Incubator_Log
 *   2. ไปที่ ส่วนขยาย (Extensions) -> Apps Script
 *   3. แทนที่โค้ดเดิมด้วยไฟล์นี้ทั้งหมด (ยังคงรองรับ doPost จาก ESP32 เหมือนเดิม 100%)
 *   4. กด Deploy -> Manage deployments -> รูปดินสอ (Edit)
 *      -> Version: เลือก "New version"
 *      -> Execute as: Me
 *      -> Who has access: Anyone
 *      -> กด Deploy
 *
 * Endpoint สำหรับ Dashboard:
 *   GET <WEB_APP_URL>?action=data&range=1h|6h|24h|7d|all&limit=400
 *   GET <WEB_APP_URL>?action=latest
 */

var SHEET_NAME = 'ชีต1';
var API_SECRET = ''; // เว้นว่างไว้ถ้าเปิดสาธารณะแบบ read-only หรือใส่คีย์เดียวกับใน Cloudflare Env

function getLogSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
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
    ]);
  }
  return sheet;
}

/**
 * รับข้อมูล Batch จาก ESP32-S3 (ทุก 60 วินาที, ครั้งละ ~6 แถว)
 */
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var rows = payload.rows || [];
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
      ]);
    }

    var startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, values.length, 12).setValues(values);
    // แสดงทั้งวันที่และเวลาใน Sheet (ข้อมูลจริงเป็น Date object อยู่แล้ว)
    sheet.getRange(startRow, 1, values.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');

    return jsonOut_({ ok: true, added: values.length });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/**
 * ส่งข้อมูล JSON แบบเรียลไทม์ให้ Web Dashboard (Cloudflare Pages)
 * ตัวอย่าง: ?action=data&range=24h&limit=360
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};

    // ตรวจสอบ API Secret (ถ้าตั้งค่าไว้)
    if (API_SECRET && params.key !== API_SECRET) {
      return jsonOut_({ ok: false, code: 'UNAUTHORIZED', error: 'Invalid API key' });
    }

    var action = String(params.action || 'data').toLowerCase();
    var range = String(params.range || '24h').toLowerCase();
    var limit = Math.min(Math.max(parseInt(params.limit, 10) || 400, 10), 2000);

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
        fetchedAt: new Date().toISOString(),
      });
    }

    // หากขอเฉพาะแถวล่าสุด (เร็วมาก)
    if (action === 'latest') {
      var latestArr = sheet.getRange(lastRow, 1, 1, 12).getValues()[0];
      return jsonOut_({
        ok: true,
        source: 'apps-script',
        totalRows: lastRow - 1,
        latest: mapRow_(latestArr),
        fetchedAt: new Date().toISOString(),
      });
    }

    // ดึงย้อนหลังไม่เกิน 10,000 แถวเพื่อความเร็ว (< 1s)
    // (10s/แถว = ~8,640 แถว/วัน; หรือ 7 วันสามารถเพิ่มเป็น 65,000 ได้ถ้าต้องการ)
    var maxScan = range === '7d' || range === 'all' ? 65000 : 12000;
    var startRow = Math.max(2, lastRow - maxScan + 1);
    var numRows = lastRow - startRow + 1;
    var rawValues = sheet.getRange(startRow, 1, numRows, 12).getValues();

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

    // Downsample แบบ bucket เพื่อให้กราฟลื่นและ payload เล็ก เก็บจุดล่าสุดเสมอ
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
  };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
