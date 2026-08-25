import { getDatabase } from '../db.js';

export class LogRepo {
  static addLog(chatId, adminId, targetUserId, action, reason = null) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO moderation_logs (chat_id, admin_id, target_user_id, action, reason, timestamp)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    const info = stmt.run(chatId, adminId, targetUserId, action, reason);
    return info.lastInsertRowid;
  }

  static getRecentLogs(chatId, limit = 10) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT l.*,
             u_admin.username as admin_username,
             u_target.username as target_username
      FROM moderation_logs l
      LEFT JOIN users u_admin ON l.admin_id = u_admin.telegram_user_id
      LEFT JOIN users u_target ON l.target_user_id = u_target.telegram_user_id
      WHERE l.chat_id = ?
      ORDER BY l.id DESC
      LIMIT ?
    `);
    return stmt.all(chatId, limit);
  }
}
