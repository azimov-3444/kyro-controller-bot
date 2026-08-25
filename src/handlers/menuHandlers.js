import { Markup } from 'telegraf';
import { PermissionService } from '../services/permissionService.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { LogRepo } from '../database/repositories/logRepo.js';
import { StatsService } from '../services/statsService.js';

export function getMainMenuKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🛡 Moderation', 'menu_moderation'),
      Markup.button.callback('⚡ Automation', 'menu_automation')
    ],
    [
      Markup.button.callback('🤖 AI Guard', 'menu_ai'),
      Markup.button.callback('📊 Statistics', 'menu_stats')
    ],
    [
      Markup.button.callback('📜 Rules', 'menu_rules'),
      Markup.button.callback('⚙️ Settings', 'menu_settings')
    ],
    [
      Markup.button.callback('📝 Moderation Logs', 'menu_logs')
    ]
  ]);
}

export async function handleStartMenu(ctx) {
  try {
    const welcomeText = (
      `🤖 **Telegram Controller & Moderation Bot**\n\n` +
      `Welcome! I am your group moderation, automation, and AI security bot.\n\n` +
      `Select a section below to inspect group settings and configuration:`
    );

    await ctx.reply(welcomeText, {
      parse_mode: 'Markdown',
      ...getMainMenuKeyboard()
    });
  } catch (err) {
    console.error('Error in handleStartMenu:', err.message);
  }
}

export async function handleMenuCallback(ctx) {
  try {
    const data = ctx.callbackQuery?.data;
    if (!data) return;

    // Safely answer callback query (catch expired queries gracefully)
    await ctx.answerCbQuery().catch(() => {});

    const chatId = ctx.chat?.id;
    const user = ctx.from;
    if (!chatId || !user) return;

    const backKeyboard = Markup.inlineKeyboard([
      [Markup.button.callback('🔙 Back to Main Menu', 'menu_main')]
    ]);

    const isAdmin = await PermissionService.isAdmin(ctx.telegram, chatId, user.id);

    if (data === 'menu_main') {
      await ctx.editMessageText(
        '🤖 **Telegram Controller & Moderation Bot**\n\nSelect a section below:',
        { parse_mode: 'Markdown', ...getMainMenuKeyboard() }
      ).catch(() => {});
    } else if (data === 'menu_moderation') {
      const text = (
        `🛡 **MODERATION COMMANDS**\n\n` +
        `• \`/mute <duration>\` - Temporary mute (reply to target)\n` +
        `• \`/unmute @username\` - Restore permissions\n` +
        `• \`/kick @username\` - Remove user from group\n` +
        `• \`/warn @username\` - Issue warning\n` +
        `• \`/warnings @username\` - Check warnings count\n` +
        `• \`/resetwarns @username\` - Reset user warnings\n` +
        `• \`/ignore @username\` - Auto-delete user messages\n` +
        `• \`/unignore @username\` - Remove user from ignore list`
      );
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_automation') {
      const text = (
        `⚡ **AUTOMATION SYSTEM**\n\n` +
        `• \`/repeat <count> <msg>\` - Repeat message safely\n` +
        `• \`/addrule <trig> -> <action>\` - Add trigger rule\n` +
        `• \`/delrule <id>\` - Remove automation rule\n` +
        `• \`/ruleslist\` - List active automation rules\n` +
        `• \`/welcome on|off\` - Toggle welcome message\n` +
        `• \`/setwelcome <text>\` - Custom welcome template`
      );
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_ai') {
      const group = GroupRepo.getGroup(chatId);
      const aiStatus = group.ai_moderation_enabled ? 'Enabled ✅' : 'Disabled ❌';
      const text = (
        `🤖 **AI MODERATION GUARD**\n\n` +
        `Status: **${aiStatus}**\n\n` +
        `Classifies incoming messages into SPAM, ADVERTISEMENT, ABUSE, SUSPICIOUS, or NORMAL using Google Gemini AI.\n\n` +
        `Use \`/aimod on\` or \`/aimod off\` to toggle.`
      );
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_stats') {
      const stats = await StatsService.getChatStats(ctx.telegram, chatId);
      const text = (
        `📊 **GROUP STATISTICS**\n\n` +
        `• **Total Members:** ${stats.memberCount}\n` +
        `• **Ignored Users:** ${stats.ignoredCount}\n` +
        `• **Today's Messages:** ${stats.today.messages_count || 0}\n` +
        `• **Today's Deleted:** ${stats.today.deleted_count || 0}\n` +
        `• **Today's Spam Flagged:** ${stats.today.spam_count || 0}`
      );
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_rules') {
      const group = GroupRepo.getGroup(chatId);
      const text = `📜 **GROUP RULES**\n\n${group.rules || 'No rules configured yet.'}`;
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_settings') {
      if (!isAdmin) {
        await ctx.editMessageText('❌ Admin settings are restricted to group administrators.', { ...backKeyboard }).catch(() => {});
        return;
      }
      const group = GroupRepo.getGroup(chatId);
      const text = (
        `⚙️ **ADMIN SETTINGS**\n\n` +
        `• \`/antilink on|off\` (Current: ${group.antilink_enabled ? 'On' : 'Off'})\n` +
        `• \`/antispam on|off\` (Current: ${group.antispam_enabled ? 'On' : 'Off'})\n` +
        `• \`/aimod on|off\` (Current: ${group.ai_moderation_enabled ? 'On' : 'Off'})\n` +
        `• \`/welcome on|off\` (Current: ${group.welcome_enabled ? 'On' : 'Off'})`
      );
      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    } else if (data === 'menu_logs') {
      if (!isAdmin) {
        await ctx.editMessageText('❌ Moderation logs are restricted to group administrators.', { ...backKeyboard }).catch(() => {});
        return;
      }
      const logs = LogRepo.getRecentLogs(chatId, 5);
      if (!logs || logs.length === 0) {
        await ctx.editMessageText('📜 No recent moderation logs for this chat.', { ...backKeyboard }).catch(() => {});
        return;
      }
      const lines = ['📝 **RECENT MODERATION LOGS**\n'];
      for (const l of logs) {
        lines.push(`• **[${l.action}]** Admin ID ${l.admin_id} → Target ID ${l.target_user_id} | \`${l.timestamp}\``);
      }
      await ctx.editMessageText(lines.join('\n'), { parse_mode: 'Markdown', ...backKeyboard }).catch(() => {});
    }
  } catch (err) {
    console.error('Error handling callback query:', err.message);
  }
}
