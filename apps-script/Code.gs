/**
 * Trinity 2.0 · User Testing Survey → Google Sheets
 * --------------------------------------------------
 * วิธีติดตั้ง (ทำครั้งเดียว):
 * 1. เปิดชีต https://docs.google.com/spreadsheets/d/1V9khPiA9W0ObXHHwAAeV6ItcDfyAvBDQWSuQtwXXw0c/edit
 * 2. ส่วนขยาย (Extensions) → Apps Script → ลบโค้ดเดิม แล้ววางไฟล์นี้ทั้งหมด → บันทึก
 * 3. เลือกฟังก์ชัน `setup` แล้วกด Run (เรียกใช้) → อนุญาตสิทธิ์
 *    → ดูรหัส ADMIN_KEY ได้ที่ Execution log (ใช้เข้าหน้า admin.html)
 * 4. Deploy → New deployment → ประเภท Web app
 *      Execute as: Me   |   Who has access: Anyone
 * 5. คัดลอก Web app URL (ลงท้าย /exec) ไปใส่ SCRIPT_URL ใน assets/js/config.js
 *
 * หมายเหตุ: ถ้าแก้โค้ดนี้ภายหลัง ต้อง Deploy → Manage deployments → Edit → New version
 */

const SHEET_ID = '1V9khPiA9W0ObXHHwAAeV6ItcDfyAvBDQWSuQtwXXw0c';
const SHEET_NAME = 'Responses';

/* ---------- Web app endpoints ---------- */

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const payload = JSON.parse(e.postData.contents);
    if (!payload || !Array.isArray(payload.fields)) throw new Error('Invalid payload');

    const sheet = getSheet_();
    const colByKey = ensureColumns_(sheet, payload.fields);

    // ป้องกันคำตอบซ้ำ (กรณีเบราว์เซอร์ส่งซ้ำ)
    const idField = payload.fields.find(function (f) { return f.key === 'submission_id'; });
    if (idField && idField.value && sheet.getLastRow() > 1) {
      const idCol = colByKey['submission_id'];
      const dup = sheet.getRange(2, idCol, sheet.getLastRow() - 1, 1)
        .createTextFinder(String(idField.value)).matchEntireCell(true).findNext();
      if (dup) return json_({ ok: true, duplicate: true });
    }

    const row = new Array(sheet.getLastColumn()).fill('');
    payload.fields.forEach(function (f) {
      row[colByKey[f.key] - 1] = sanitize_(f.value);
    });
    sheet.appendRow(row);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'results') {
    const adminKey = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    if (!adminKey || p.key !== adminKey) return json_({ ok: false, error: 'รหัสผู้ดูแลไม่ถูกต้อง' });
    return json_(readResults_());
  }
  return json_({ ok: true, service: 'trinity-survey', time: new Date().toISOString() });
}

/* ---------- Run once from the editor ---------- */

function setup() {
  const sheet = getSheet_();
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('ADMIN_KEY');
  if (!key) {
    key = Utilities.getUuid().split('-')[0];
    props.setProperty('ADMIN_KEY', key);
  }
  Logger.log('ชีตพร้อมใช้งาน: ' + sheet.getParent().getUrl() + ' (แท็บ ' + SHEET_NAME + ')');
  Logger.log('ADMIN_KEY สำหรับหน้า admin.html = ' + key);
}

/* ---------- helpers ---------- */

function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * แถวที่ 1 = หัวตาราง (ภาษาไทยอ่านง่าย) และเก็บ key ของคำถามไว้ใน "โน้ต" ของแต่ละเซลล์
 * ทำให้แก้ข้อความคำถามได้โดยไม่สร้างคอลัมน์ใหม่ และเพิ่มคำถามใหม่ได้อัตโนมัติ
 */
function ensureColumns_(sheet, fields) {
  const lastCol = sheet.getLastColumn();
  const colByKey = {};
  if (lastCol > 0) {
    const notes = sheet.getRange(1, 1, 1, lastCol).getNotes()[0];
    notes.forEach(function (k, i) { if (k) colByKey[k] = i + 1; });
  }
  let next = lastCol + 1;
  fields.forEach(function (f) {
    if (!colByKey[f.key]) {
      const cell = sheet.getRange(1, next);
      cell.setValue(f.label || f.key).setNote(f.key)
        .setFontWeight('bold').setBackground('#001E5A').setFontColor('#FFFFFF').setWrap(true);
      colByKey[f.key] = next;
      next++;
    }
  });
  if (sheet.getFrozenRows() < 1) sheet.setFrozenRows(1);
  return colByKey;
}

function readResults_() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) return { ok: true, fields: [], rows: [] };
  const header = sheet.getRange(1, 1, 1, lastCol);
  const labels = header.getValues()[0];
  const keys = header.getNotes()[0];
  const fields = keys.map(function (k, i) { return { key: k || ('col_' + (i + 1)), label: labels[i] }; });
  const rows = lastRow < 2 ? [] : sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues().map(function (r) {
    const o = {};
    fields.forEach(function (f, i) { o[f.key] = r[i]; });
    return o;
  });
  return { ok: true, fields: fields, rows: rows, sheetUrl: sheet.getParent().getUrl() };
}

// กันสูตรอันตราย (CSV/formula injection) เช่นข้อความที่ขึ้นต้นด้วย = + - @
function sanitize_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return v;
  const s = String(v).slice(0, 5000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
