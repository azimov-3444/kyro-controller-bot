import { getDatabase } from '../db.js';

export class ModerationRepo {
  // --- WARNINGS ---
  static addWarning(chatId, userId, reason = null) {
    const db = getDatabase();
    const current = ModerationRepo.getWarnings(chatId, userId);
    const newCount = current + 1;

    const stmt = db.prepare(`
      INSERT INTO warnings (chat_id, user_id, warn_count, reason, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(chat_id, user_id) DO UPDATE SET
        warn_count = ?,
        reason = COALESCE(EXCLUDED.reason, warnings.reason),
        updated_at = CURRENT_TIMESTAMP
    `);
    stmt.run(chatId, userId, newCount, reason, newCount);
    return newCount;
  }

  static getWarnings(chatId, userId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT warn_count FROM warnings WHERE chat_id = ? AND user_id = ?');
    const row = stmt.get(chatId, userId);
    return row ? row.warn_count : 0;
  }

  static resetWarnings(chatId, userId) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM warnings WHERE chat_id = ? AND user_id = ?');
    stmt.run(chatId, userId);
  }

  // --- MUTES ---
  static addMute(chatId, userId, muteUntilIso, reason = null) {
    const db = getDatabase();
    // Deactivate previous active mutes
    db.prepare('UPDATE mutes SET is_active = 0 WHERE chat_id = ? AND user_id = ? AND is_active = 1').run(chatId, userId);

    const stmt = db.prepare(`
      INSERT INTO mutes (chat_id, user_id, mute_until, reason, is_active)
      VALUES (?, ?, ?, ?, 1)
    `);
    const info = stmt.run(chatId, userId, muteUntilIso, reason);
    return info.lastInsertRowid;
  }

  static deactivateMute(chatId, userId) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE mutes SET is_active = 0 WHERE chat_id = ? AND user_id = ? AND is_active = 1');
    stmt.run(chatId, userId);
  }

  static getActiveMutes() {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM mutes WHERE is_active = 1');
    return stmt.all();
  }

  // --- IGNORES ---
  static addIgnore(chatId, userId, addedBy) {
    const db = getDatabase();
    try {
      const stmt = db.prepare('INSERT INTO ignores (chat_id, user_id, added_by) VALUES (?, ?, ?)');
      stmt.run(chatId, userId, addedBy);
      return true;
    } catch {
      return false;
    }
  }

  static removeIgnore(chatId, userId) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM ignores WHERE chat_id = ? AND user_id = ?');
    const info = stmt.run(chatId, userId);
    return info.changes > 0;
  }

  static isIgnored(chatId, userId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT 1 FROM ignores WHERE chat_id = ? AND user_id = ?');
    const row = stmt.get(chatId, userId);
    return Boolean(row);
  }

  static getIgnoredCount(chatId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT COUNT(*) as cnt FROM ignores WHERE chat_id = ?');
    const row = stmt.get(chatId);
    return row ? row.cnt : 0;
  }
}
