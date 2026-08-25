import Database from 'better-sqlite3';
import path from 'path';
import { DATABASE_PATH } from '../config.js';

let dbInstance = null;

export function getDatabase(customPath = null) {
  if (!dbInstance) {
    const dbPath = customPath || DATABASE_PATH;
    dbInstance = new Database(dbPath);
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('foreign_keys = ON');
    initTables(dbInstance);
  }
  return dbInstance;
}

function initTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_user_id INTEGER PRIMARY KEY,
      username TEXT,
      first_name TEXT,
      last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS group_members (
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      username TEXT,
      first_name TEXT,
      last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (chat_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS groups (
      chat_id INTEGER PRIMARY KEY,
      title TEXT,
      owner_id INTEGER,
      welcome_enabled INTEGER DEFAULT 1,
      welcome_message TEXT DEFAULT 'Welcome to {group}, {user}!',
      rules TEXT DEFAULT '1. No spam\n2. No advertising\n3. Respect other members',
      antilink_enabled INTEGER DEFAULT 0,
      antispam_enabled INTEGER DEFAULT 1,
      ai_moderation_enabled INTEGER DEFAULT 0,
      warn_threshold INTEGER DEFAULT 3,
      warn_action TEXT DEFAULT 'mute',
      repeat_max_count INTEGER DEFAULT 10,
      log_chat_id INTEGER DEFAULT NULL,
      all_enabled INTEGER DEFAULT 1,
      all_limit INTEGER DEFAULT 100,
      all_cooldown INTEGER DEFAULT 300,
      last_all_timestamp INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS warnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      warn_count INTEGER DEFAULT 0,
      reason TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(chat_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS mutes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      mute_until DATETIME NOT NULL,
      reason TEXT,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ignores (
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      added_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (chat_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS automation_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER NOT NULL,
      trigger_type TEXT NOT NULL,
      trigger_value TEXT NOT NULL,
      action_type TEXT NOT NULL,
      action_value TEXT NOT NULL,
      enabled INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS moderation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER NOT NULL,
      admin_id INTEGER NOT NULL,
      target_user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      reason TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS group_stats (
      chat_id INTEGER NOT NULL,
      date_str TEXT NOT NULL,
      messages_count INTEGER DEFAULT 0,
      deleted_count INTEGER DEFAULT 0,
      spam_count INTEGER DEFAULT 0,
      warns_count INTEGER DEFAULT 0,
      mutes_count INTEGER DEFAULT 0,
      kicks_count INTEGER DEFAULT 0,
      PRIMARY KEY (chat_id, date_str)
    );
  `);

  // Migration helper for existing sqlite tables
  try {
    const tableInfo = db.prepare("PRAGMA table_info(groups)").all();
    const columns = new Set(tableInfo.map(c => c.name));
    if (!columns.has('all_enabled')) db.exec('ALTER TABLE groups ADD COLUMN all_enabled INTEGER DEFAULT 1');
    if (!columns.has('all_limit')) db.exec('ALTER TABLE groups ADD COLUMN all_limit INTEGER DEFAULT 100');
    if (!columns.has('all_cooldown')) db.exec('ALTER TABLE groups ADD COLUMN all_cooldown INTEGER DEFAULT 300');
    if (!columns.has('last_all_timestamp')) db.exec('ALTER TABLE groups ADD COLUMN last_all_timestamp INTEGER DEFAULT 0');
  } catch {}
}
