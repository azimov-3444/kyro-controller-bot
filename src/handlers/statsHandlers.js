import { StatsService } from '../services/statsService.js';

export async function handleStats(ctx) {
  const chatId = ctx.chat?.id;
  if (!chatId) return;

  const stats = await StatsService.getChatStats(ctx.telegram, chatId);
  const { memberCount, ignoredCount, today, totals } = stats;

  const text = (
    `📊 **GROUP STATISTICS**\n\n` +
    `👥 **Total Members:** ${memberCount}\n` +
    `🚫 **Ignored Users:** ${ignoredCount}\n\n` +
    `📅 **TODAY'S ACTIVITY:**\n` +
    `• Messages: ${today.messages_count || 0}\n` +
    `• Deleted Messages: ${today.deleted_count || 0}\n` +
    `• Spam Detections: ${today.spam_count || 0}\n` +
    `• Warnings Issued: ${today.warns_count || 0}\n` +
    `• Temporary Mutes: ${today.mutes_count || 0}\n` +
    `• Kicks: ${today.kicks_count || 0}\n\n` +
    `📈 **ALL-TIME TOTALS:**\n` +
    `• Messages Processed: ${totals.total_messages || 0}\n` +
    `• Total Deleted: ${totals.total_deleted || 0}\n` +
    `• Total Spam Flagged: ${totals.total_spam || 0}\n` +
    `• Total Mutes: ${totals.total_mutes || 0}\n` +
    `• Total Kicks: ${totals.total_kicks || 0}`
  );

  await ctx.reply(text, { parse_mode: 'Markdown' });
}
