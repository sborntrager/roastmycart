/**
 * Backup route — super admin only.
 * GET /admin/backup → streams project source code as a timestamped zip download.
 * Read-only: does not write, modify, or delete any files.
 */
const express = require('express');
const router = express.Router();
const archiver = require('archiver');
const path = require('path');
const fs = require('fs');

// Directory names to skip entirely (not descended into)
const EXCLUDE_DIRS = new Set([
  'node_modules', '.git', '.npm', '.cache',
  'tmp', 'temp', 'dist', 'build', '.next'
]);

// Exact filenames to exclude
const EXCLUDE_FILENAMES = new Set([
  '.DS_Store', 'Thumbs.db', 'desktop.ini'
]);

// File extensions to exclude
const EXCLUDE_EXTENSIONS = new Set(['.log']);

/**
 * Returns true if a file should be excluded from the backup.
 */
function shouldExcludeFile(filename) {
  if (EXCLUDE_FILENAMES.has(filename)) return true;
  if (EXCLUDE_EXTENSIONS.has(path.extname(filename))) return true;

  // Never include .env files (sensitive). .env.example is safe, include it.
  if (filename === '.env') return true;
  if (filename.startsWith('.env.') && filename !== '.env.example') return true;

  return false;
}

/**
 * Recursively walks `dir` and adds all non-excluded files to `archive`.
 * Returns the count of files added.
 */
function addDirectoryToArchive(dir, projectRoot, archive) {
  let count = 0;
  let entries;

  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    console.warn('[Backup] Cannot read directory %s: %s', dir, err.message);
    return count;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      count += addDirectoryToArchive(path.join(dir, entry.name), projectRoot, archive);
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      if (shouldExcludeFile(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(projectRoot, fullPath);
      archive.file(fullPath, { name: relativePath });
      count++;
    }
  }

  return count;
}

/**
 * GET /admin/backup
 * Only accessible to super_admin role.
 * Streams the project root as a zip archive.
 */
router.get('/backup', async (req, res) => {
  // Auth check — super_admin only
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ success: false, message: 'Super admin access required.' });
  }

  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const filename = `roast-my-cart-${date}.zip`;
  const projectRoot = path.resolve(__dirname, '../../');

  console.log('[Backup] Starting backup. Project root:', projectRoot);
  console.log('[Backup] Root contents:', fs.readdirSync(projectRoot).join(', '));

  // Set download headers
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const archive = archiver('zip', { zlib: { level: 6 } });

  // Pipe archive data to response
  archive.pipe(res);

  // On error, abort gracefully
  archive.on('error', (err) => {
    console.error('[Backup] Archive error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to create backup archive.' });
    } else {
      res.end();
    }
  });

  // Manually walk filesystem and add files — avoids readdir-glob bugs with
  // negation patterns in ignore arrays that silently produce empty archives.
  const fileCount = addDirectoryToArchive(projectRoot, projectRoot, archive);

  console.log('[Backup] Queued %d files for archiving.', fileCount);

  await archive.finalize();

  console.log('[Backup] Archive finalized. Size: %d bytes', archive.pointer());
});

module.exports = router;
