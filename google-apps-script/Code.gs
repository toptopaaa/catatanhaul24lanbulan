// Catatan Haul 24 - Google Apps Script (Web App)
// Deploy: Execute as "Me", Who has access "Anyone".
const SHEET_ID = '1124-EmMxDUXYsYrj4c_9vwEZ5MuKKQ7EYwoM-zUVk-w';
const FOLDER_NAME = 'Catatan Haul 24 - Foto';
const TABS = {
  Catatan_Publik: ['id', 'waktu', 'nama', 'asal', 'isi', 'foto_url', 'aamiin', 'status'],
  Data_Privat: ['id', 'waktu', 'ip_hash'],
  Ringkasan_Dashboard: ['total', 'live', 'pending'],
  Konfigurasi: ['kunci', 'nilai'],
  Log_Error: ['waktu', 'pesan']
};

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function secret_() { return PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET'); }
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Jalankan SEKALI dari editor untuk membuat 5 tab + header.
function setupDatabase() {
  const ss = ss_();
  Object.keys(TABS).forEach(function (name) {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(TABS[name]);
      sh.setFrozenRows(1);
    }
  });
  const d = ss.getSheetByName('Ringkasan_Dashboard');
  if (d.getLastRow() < 2) d.appendRow([0, 0, 0]);
}

// Anti formula injection: awali dengan apostrof jika diawali = + - @
function clean_(v) {
  v = String(v == null ? '' : v).slice(0, 1000);
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function log_(err) {
  try { ss_().getSheetByName('Log_Error').appendRow([new Date(), String(err)]); } catch (x) {}
}

// Hanya baris berstatus "live" yang dikirim ke publik. Data_Privat tidak pernah dibaca.
function doGet(e) {
  if (e.parameter.secret !== secret_()) return out_({ ok: false, error: 'unauthorized' });
  const rows = ss_().getSheetByName('Catatan_Publik').getDataRange().getValues();
  const head = rows.shift();
  const items = rows
    .map(function (r) { const o = {}; head.forEach(function (h, i) { o[h] = r[i]; }); return o; })
    .filter(function (o) { return o.status === 'live'; })
    .reverse()
    .slice(0, 200);
  return out_({ ok: true, items: items });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== secret_()) return out_({ ok: false, error: 'unauthorized' });
    lock.waitLock(10000);
    const id = Utilities.getUuid().slice(0, 8);
    const now = new Date();
    let fotoUrl = '';
    const m = d.foto && String(d.foto).match(/^data:(image\/\w+);base64,(.+)$/);
    if (m) {
      const f = folder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], id + '.jpg'));
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fotoUrl = 'https://lh3.googleusercontent.com/d/' + f.getId();
    }
    const ss = ss_();
    ss.getSheetByName('Catatan_Publik').appendRow([id, now, clean_(d.nama), clean_(d.asal), clean_(d.isi), fotoUrl, 0, 'pending']);
    ss.getSheetByName('Data_Privat').appendRow([id, now, clean_(d.ipHash)]);
    return out_({ ok: true, id: id });
  } catch (err) {
    log_(err);
    return out_({ ok: false, error: 'Server sibuk, coba lagi sebentar.' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// Panitia mengubah status pending -> live di sheet; ringkasan ikut diperbarui.
function onEdit(e) {
  if (!e || e.range.getSheet().getName() !== 'Catatan_Publik') return;
  const rows = e.range.getSheet().getDataRange().getValues().slice(1);
  const n = function (s) { return rows.filter(function (r) { return r[7] === s; }).length; };
  e.source.getSheetByName('Ringkasan_Dashboard').getRange(2, 1, 1, 3).setValues([[rows.length, n('live'), n('pending')]]);
}
