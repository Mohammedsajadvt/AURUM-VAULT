/**
 * Personal Google Apps Script Web App for Aurum Vault Drive Backup
 * -------------------------------------------------------------------------
 * Zero Google Cloud Console setup required:
 * 1. Go to https://script.google.com -> New project.
 * 2. Paste this script (optionally set SHARED_SECRET).
 * 3. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me (your Google account)
 *    - Who has access: Anyone
 * 4. Copy the Web app URL (and paste your Drive Folder link/ID) into Aurum Vault.
 */

const SHARED_SECRET = ''; // Optional: match the secret entered in Aurum Vault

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

  const rootFolder = payload.rootFolderId
    ? DriveApp.getFolderById(payload.rootFolderId)
    : getOrCreateFolder(DriveApp.getRootFolder(), 'Aurum Vault Backups');

  const userFolder = payload.directFolder
    ? rootFolder
    : getOrCreateFolder(rootFolder, payload.userFolderName || 'Vault User');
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
