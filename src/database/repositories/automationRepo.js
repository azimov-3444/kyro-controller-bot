import { getDatabase } from '../db.js';

export class AutomationRepo {
  static addRule(chatId, triggerType, triggerValue, actionType, actionValue) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO automation_rules (chat_id, trigger_type, trigger_value, action_type, action_value, enabled)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    const info = stmt.run(chatId, triggerType.toLowerCase(), triggerValue, actionType.toLowerCase(), actionValue);
    return info.lastInsertRowid;
  }

  static getRulesForChat(chatId) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM automation_rules WHERE chat_id = ? AND enabled = 1');
    return stmt.all(chatId);
  }

  static deleteRule(chatId, ruleId) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM automation_rules WHERE chat_id = ? AND id = ?');
    const info = stmt.run(chatId, ruleId);
    return info.changes > 0;
  }
}
