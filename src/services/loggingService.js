import { LogRepo } from '../database/repositories/logRepo.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { formatUserMention } from '../utils/formatters.js';

export class LoggingService {
  static async logAction({
    telegram,
    chatId,
    adminId,
    targetId,
    action,
    reason = null,
    adminUsername = null,
    targetUsername = null,
    durationStr = null
  }) {
    // 1. Add log entry to Database
    LogRepo.addLog(chatId, adminId, targetId, action, reason);

    // 2. Check if group has a configured log chat
    const group = GroupRepo.getGroup(chatId);
    if (group && group.log_chat_id) {
      const adminMention = formatUserMention(adminId, adminUsername);
      const targetMention = formatUserMention(targetId, targetUsername);
      const durationInfo = durationStr ? `\n**Duration:** ${durationStr}` : '';
      const reasonInfo = reason ? `\n**Reason:** ${reason}` : '';

      const logMessage = (
        `🛡 **MODERATION LOG**\n\n` +
        `**Admin:** ${adminMention}\n` +
        `**Action:** ${action}\n` +
        `**Target:** ${targetMention}` +
        `${durationInfo}` +
        `${reasonInfo}`
      );

      try {
        await telegram.sendMessage(group.log_chat_id, logMessage, { parse_mode: 'Markdown' });
      } catch (err) {
        console.error(`Failed to send log message to log channel ${group.log_chat_id}:`, err.message);
      }
    }
  }
}
