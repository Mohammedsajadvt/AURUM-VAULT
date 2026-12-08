/**
 * Optional Google Apps Script Web App for Aurum Vault Monthly Drive Backup
 * -------------------------------------------------------------------------
 * Use this if you want zero Google Cloud Console OAuth setup:
 * 1. Go to https://script.google.com -> New project.
 * 2. Paste this script and replace SHARED_SECRET if desired.
 * 3. Deploy -> New deployment -> Web app:
 *    - Execute as: Me (owner of the Drive folder)
 *    - Who has access: Anyone
 * 4. Copy the Web app URL into backend env var GOOGLE_DRIVE_WEBHOOK_URL
 *    (and secret into GOOGLE_DRIVE_WEBHOOK_SECRET).
 */

const SHARED_SECRET = ''; // Optional: match GOOGLE_DRIVE_WEBHOOK_SECRET

function getOrCreateFolder(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function upsertFile(folder, fileName, bytes, mimeType) {
  const existing = folder.getFilesByName(fileName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  return folder.createFile(blob);
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  if (SHARED_SECRET && payload.secret !== SHARED_SECRET) {
    return ContentService.createTextOutput(
      JSON.stringify({ error: 'Unauthorized' }),
    ).setMimeType(ContentService.MimeType.JSON);
  }

  const rootFolder = DriveApp.getFolderById(payload.rootFolderId);
  const userFolder = getOrCreateFolder(rootFolder, payload.userFolderName);
  const monthFolder = getOrCreateFolder(userFolder, payload.month);

  const pdfBytes = Utilities.base64Decode(payload.pdfBase64);
  const pdfFile = upsertFile(
    monthFolder,
    payload.pdfFileName,
    pdfBytes,
    'application/pdf',
  );

  const csvBytes = Utilities.newBlob(payload.csvContent).getBytes();
  const csvFile = upsertFile(
    monthFolder,
    payload.csvFileName,
    csvBytes,
    'text/csv',
  );

  return ContentService.createTextOutput(
    JSON.stringify({
      userFolderId: userFolder.getId(),
      monthFolderId: monthFolder.getId(),
      pdfFileId: pdfFile.getId(),
      csvFileId: csvFile.getId(),
      pdfLink: pdfFile.getUrl(),
    }),
  ).setMimeType(ContentService.MimeType.JSON);
}
