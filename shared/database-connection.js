import os from 'node:os';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import Database from 'better-sqlite3';

const repositoryRoot = path.resolve(import.meta.dirname, '..');

function isWithinRepository(candidatePath) {
  const relativePath = path.relative(repositoryRoot, candidatePath);
  return relativePath === '' || (!relativePath.startsWith(`..${path.sep}`) && relativePath !== '..' && !path.isAbsolute(relativePath));
}

function getDefaultDatabasePath() {
  const userDataDirectory = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'HostelWardenDashboard')
    : path.join(os.homedir(), 'AppData', 'Local', 'HostelWardenDashboard');
  return path.join(userDataDirectory, 'hostel-warden.sqlite');
}

// NFR-05, ADR-002: SQLite connection helper; imported only by component data access.
export function openDatabase(databasePath = getDefaultDatabasePath()) {
  const resolvedPath = path.resolve(databasePath);
  if (isWithinRepository(resolvedPath)) {
    throw new Error('The SQLite database must be stored outside the repository.');
  }

  mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const database = new Database(resolvedPath);
  database.pragma('foreign_keys = ON');
  database.pragma('journal_mode = WAL');
  return database;
}
