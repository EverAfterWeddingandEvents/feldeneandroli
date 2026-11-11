/**
 * RSVP receiver for the Feldene & Roli wedding site.
 *
 * Setup (once):
 *  1. Create a Google Sheet, then Extensions → Apps Script.
 *  2. Replace the default code with this file and save.
 *  3. Deploy → New deployment → type "Web app"
 *       Execute as:      Me
 *       Who has access:  Anyone
 *  4. Authorize when prompted, copy the Web app URL (ends in /exec),
 *     and paste it into RSVP_URL at the top of script.js.
 *
 * After editing this file later: Deploy → Manage deployments → Edit →
 * Version "New version" → Deploy (the URL stays the same).
 */

const SHEET_NAME = "RSVPs";
const HEADERS = ["Timestamp", "Name", "Attending", "Guests", "Dietary notes", "Message"];
const MAX_GUESTS = 10;

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const p = (e && e.parameter) || {};

    // Honeypot: real guests never fill this hidden field.
    if (p.website) return json({ ok: true });

    const name = clean(p.name, 120);
    const attending = p.attending === "yes" ? "Yes" : p.attending === "no" ? "No" : "";
    if (!name || !attending) {
      return json({ ok: false, error: "Please enter your name and whether you can attend." });
    }

    let guests = 0;
    if (attending === "Yes") {
      guests = Math.min(Math.max(parseInt(p.guests, 10) || 1, 1), MAX_GUESTS);
    }

    lock.waitLock(10000);
    getSheet().appendRow([
      new Date(),
      name,
      attending,
      guests,
      clean(p.dietary, 500),
      clean(p.message, 1000),
    ]);
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: "Something went wrong. Please try again." });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// Opening the /exec URL in a browser shows this, handy for checking the deployment.
function doGet() {
  return json({ ok: true, message: "RSVP endpoint is running." });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Trim, cap length, and stop text being interpreted as a spreadsheet formula.
function clean(value, maxLength) {
  let s = String(value == null ? "" : value).trim().slice(0, maxLength);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
