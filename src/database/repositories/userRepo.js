import { getDatabase } from '../db.js';

export class UserRepo {
  static upsertUser(userId, username = null, firstName = null) {
    const db = getDatabase();
    const cleanUsername = username ? username.replace(/^@/, '') : null;
    const stmt = db.prepare(`
      INSERT INTO users (telegram_user_id, username, first_name, last_seen)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        username = COALESCE(EXCLUDED.username, users.username),
        first_name = COALESCE(EXCLUDED.first_name, users.first_name),
        last_seen = CURRENT_TIMESTAMP
    `);
    stmt.run(userId, cleanUsername, firstName);
  }

  static upsertGroupMember(chatId, userId, username = null, firstName = null) {
    const db = getDatabase();
    const cleanUsername = username ? username.replace(/^@/, '') : null;
    const stmt = db.prepare(`
      INSERT INTO group_members (chat_id, user_id, username, first_name, last_seen)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(chat_id, user_id) DO UPDATE SET
        username = COALESCE(EXCLUDED.username, group_members.username),
        first_name = COALESCE(EXCLUDED.first_name, group_members.first_name),
        last_seen = CURRENT_TIMESTAMP
    `);
    stmt.run(chatId, userId, cleanUsername, firstName);
  }

  static getGroupMembers(chatId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM group_members WHERE chat_id = ? ORDER BY last_seen DESC');
    return stmt.all(chatId);
  }

  static getUserById(userId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE telegram_user_id = ?');
    return stmt.get(userId);
  }

  static getUserByUsername(username) {
    if (!username) return null;
    const db = getDatabase();
    const cleanUsername = username.replace(/^@/, '');
    const stmt = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)');
    return stmt.get(cleanUsername);
  }
}
