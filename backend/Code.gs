// Slow Café wall. Lives in a Google Sheet (Extensions > Apps Script).
// Notes arrive unticked. Tick "show" and the café displays them.
const SHEET = 'notes';

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let s = book.getSheetByName(SHEET);
  if (!s) { s = book.insertSheet(SHEET); s.appendRow(['show', 'note', 'colour', 'heading', 'when']); s.setFrozenRows(1); s.setColumnWidth(2, 420); }
  return s;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function clean_(text) {
  return String(text || '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ')
    .replace(/\S+@\S+\.\S+/g, '…')                      // emails
    .replace(/(https?:\/\/|www\.)\S+/gi, '…')           // links
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '…')             // phone numbers
    .replace(/\s+/g, ' ').trim().slice(0, 140);
}

function doGet(e) {
  const heading = String((e && e.parameter && e.parameter.heading) || '');
  const rows = sheet_().getDataRange().getValues().slice(1);
  const notes = rows
    .filter(r => r[0] === true && (!heading || r[3] === heading))
    .slice(-40)
    .map(r => ({ text: String(r[1]).replace(/^'/, ''), color: Number(r[2]) || 0 }));
  return json_({ notes: notes });
}

function doPost(e) {
  let data;
  try { data = JSON.parse(e.postData.contents.slice(0, 2000)); } catch (err) { return json_({ ok: false }); }
  if (!data || typeof data.text !== 'string') return json_({ ok: false });
  let text = clean_(data.text);
  if (!text) return json_({ ok: false });
  if (/^[=+\-@]/.test(text)) text = "'" + text;           // never let a note run as a formula
  let heading = clean_(data.heading).slice(0, 60);
  if (/^[=+\-@]/.test(heading)) heading = "'" + heading;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return json_({ ok: false });
  try {
    const cache = CacheService.getScriptCache(), recent = Number(cache.get('recent') || 0);
    const s = sheet_();
    if (recent >= 15 || s.getLastRow() > 3000) return json_({ ok: false });   // flood guard
    cache.put('recent', String(recent + 1), 60);
    const row = s.getLastRow() + 1;
    s.getRange(row, 1, 1, 5).setValues([[false, text, Math.abs(Math.floor(Number(data.color) || 0)) % 6, heading, new Date()]]);
    s.getRange(row, 1).insertCheckboxes();
  } finally { lock.releaseLock(); }
  return json_({ ok: true });
}
