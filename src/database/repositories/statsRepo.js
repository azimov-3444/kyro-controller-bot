import { getDatabase } from '../db.js';

export class StatsRepo {
  static getTodayStr() {
    return new Date().toISOString().substring(0, 10);
  }

  static incrementStat(chatId, column, amount = 1) {
    const validColumns = new Set([
      'messages_count', 'deleted_count', 'spam_count',
      'warns_count', 'mutes_count', 'kicks_count'
    ]);

    if (!validColumns.has(column)) {
      throw new Error(`Invalid stat column: ${column}`);
    }

    const db = getDatabase();
    const dateStr = StatsRepo.getTodayStr();

    db.prepare(`
      INSERT INTO group_stats (chat_id, date_str, ${column})
      VALUES (?, ?, ?)
      ON CONFLICT(chat_id, date_str) DO UPDATE SET
        ${column} = ${column} + ?
    `).run(chatId, dateStr, amount, amount);
  }

  static getStatsForChat(chatId) {
    const db = getDatabase();
    const dateStr = StatsRepo.getTodayStr();

    const todayStats = db.prepare('SELECT * FROM group_stats WHERE chat_id = ? AND date_str = ?').get(chatId, dateStr) || {
      messages_count: 0,
      deleted_count: 0,
      spam_count: 0,
      warns_count: 0,
      mutes_count: 0,
      kicks_count: 0
    };

    const totals = db.prepare(`
      SELECT
        SUM(messages_count) as total_messages,
        SUM(deleted_count) as total_deleted,
        SUM(spam_count) as total_spam,
        SUM(warns_count) as total_warns,
        SUM(mutes_count) as total_mutes,
        SUM(kicks_count) as total_kicks
      FROM group_stats
      WHERE chat_id = ?
    `).get(chatId) || {
      total_messages: 0,
      total_deleted: 0,
      total_spam: 0,
      total_warns: 0,
      total_mutes: 0,
      total_kicks: 0
    };

    return { today: todayStats, totals };
  }
}
