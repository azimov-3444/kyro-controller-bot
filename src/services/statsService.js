import { StatsRepo } from '../database/repositories/statsRepo.js';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';

export class StatsService {
  static async getChatStats(telegram, chatId) {
    const dbStats = StatsRepo.getStatsForChat(chatId);
    let memberCount = 0;

    try {
      memberCount = await telegram.getChatMembersCount(chatId);
    } catch {
      memberCount = 0;
    }

    const ignoredCount = ModerationRepo.getIgnoredCount(chatId);

    return {
      memberCount,
      ignoredCount,
      today: dbStats.today,
      totals: dbStats.totals
    };
  }
}
