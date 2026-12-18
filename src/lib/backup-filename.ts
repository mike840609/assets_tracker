/** The API attachment and the browser's blob download share a UTC date format. */
export function backupFilename() {
  return `astt-backup-${new Date().toISOString().slice(0, 10)}.json`;
}
