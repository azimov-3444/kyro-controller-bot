import { getDatabase } from '../db.js';
import { DEFAULT_WARN_THRESHOLD, DEFAULT_WARN_ACTION, DEFAULT_REPEAT_MAX_COUNT } from '../../config.js';

export class GroupRepo {
  static getGroup(chatId) {
    const db = getDatabase();
    let stmt = db.prepare('SELECT * FROM groups WHERE chat_id = ?');
    let group = stmt.get(chatId);

    if (!group) {
      const insertStmt = db.prepare(`
        INSERT OR IGNORE INTO groups (
          chat_id, title, warn_threshold, warn_action, repeat_max_count
        ) VALUES (?, ?, ?, ?, ?)
      `);
      insertStmt.run(chatId, `Group ${chatId}`, DEFAULT_WARN_THRESHOLD, DEFAULT_WARN_ACTION, DEFAULT_REPEAT_MAX_COUNT);
      group = stmt.get(chatId);
    }
    return group;
  }

  static updateGroupSetting(chatId, key, value) {
    const validKeys = new Set([
      'title', 'owner_id', 'welcome_enabled', 'welcome_message',
      'rules', 'antilink_enabled', 'antispam_enabled',
      'ai_moderation_enabled', 'warn_threshold', 'warn_action',
      'repeat_max_count', 'log_chat_id',
      'all_enabled', 'all_limit', 'all_cooldown', 'last_all_timestamp'
    ]);

    if (!validKeys.has(key)) {
      throw new Error(`Invalid group setting key: ${key}`);
    }

    const db = getDatabase();
    // Pre-create record if missing
    GroupRepo.getGroup(chatId);

    const stmt = db.prepare(`UPDATE groups SET ${key} = ? WHERE chat_id = ?`);
    stmt.run(value, chatId);
  }
}
