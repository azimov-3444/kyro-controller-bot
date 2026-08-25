import { PermissionService } from '../services/permissionService.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { LogRepo } from '../database/repositories/logRepo.js';
import { UserRepo } from '../database/repositories/userRepo.js';
import { formatUserMention, formatDateTime } from '../utils/formatters.js';

export async function handleTagAll(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ This command can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const customMessage = ctx.args && ctx.args.length > 0 ? ctx.args.join(' ') : '';
  const members = UserRepo.getGroupMembers(chatId);

  if (!members || members.length === 0) {
    return ctx.reply('ℹ️ No group members tracked yet in the database. As members send messages, they will be registered for `/all` notifications.', { parse_mode: 'Markdown' });
  }

  const header = `📢 **[NOTIFICATION FOR EVERYONE]**\n${customMessage ? `💬 "${customMessage}"\n\n` : '\n'}`;

  // Batch members into groups of 5 to trigger notifications cleanly
  const BATCH_SIZE = 5;
  for (let i = 0; i < members.length; i += BATCH_SIZE) {
    const batch = members.slice(i, i + BATCH_SIZE);
    const mentions = batch.map(m => formatUserMention(m.user_id, m.username, m.first_name)).join(' ');

    try {
      if (i === 0) {
        await ctx.reply(`${header}${mentions}`, { parse_mode: 'Markdown' });
      } else {
        await ctx.reply(mentions, { parse_mode: 'Markdown' });
      }
      await new Promise(res => setTimeout(res, 500));
    } catch (err) {
      console.error(`Failed to send /all batch in chat ${chatId}:`, err.message);
    }
  }
}

export async function handleRepeat(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Command can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  if (args.length < 2) {
    return ctx.reply('ℹ️ **Usage:** `/repeat <count> <message>`\nExample: `/repeat 5 Hello everyone!`', { parse_mode: 'Markdown' });
  }

  const count = parseInt(args[0], 10);
  if (isNaN(count) || count <= 0) {
    return ctx.reply('❌ Count must be a valid positive integer.');
  }

  const groupSettings = GroupRepo.getGroup(chatId);
  const maxCount = groupSettings.repeat_max_count || 10;

  if (count > maxCount) {
    return ctx.reply(`❌ Maximum allowed repeat count is ${maxCount}.`);
  }

  const repeatText = args.slice(1).join(' ');

  for (let i = 0; i < count; i++) {
    await ctx.reply(repeatText);
    await new Promise(res => setTimeout(res, 500));
  }

  await ctx.reply(`🔁 Message repeated ${count} times.`);
}

export async function handleAntilink(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  const valStr = args[0] ? args[0].toLowerCase() : '';
  if (!['on', 'off'].includes(valStr)) {
    return ctx.reply('ℹ️ **Usage:** `/antilink on` or `/antilink off`', { parse_mode: 'Markdown' });
  }

  const enabled = valStr === 'on' ? 1 : 0;
  GroupRepo.updateGroupSetting(chatId, 'antilink_enabled', enabled);
  await ctx.reply(`🔗 Anti-link protection has been **${valStr === 'on' ? 'enabled' : 'disabled'}**.`, { parse_mode: 'Markdown' });
}

export async function handleAntispam(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  const valStr = args[0] ? args[0].toLowerCase() : '';
  if (!['on', 'off'].includes(valStr)) {
    return ctx.reply('ℹ️ **Usage:** `/antispam on` or `/antispam off`', { parse_mode: 'Markdown' });
  }

  const enabled = valStr === 'on' ? 1 : 0;
  GroupRepo.updateGroupSetting(chatId, 'antispam_enabled', enabled);
  await ctx.reply(`🛡 Anti-spam flood protection has been **${valStr === 'on' ? 'enabled' : 'disabled'}**.`, { parse_mode: 'Markdown' });
}

export async function handleAimod(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  const valStr = args[0] ? args[0].toLowerCase() : '';
  if (!['on', 'off'].includes(valStr)) {
    return ctx.reply('ℹ️ **Usage:** `/aimod on` or `/aimod off`', { parse_mode: 'Markdown' });
  }

  const enabled = valStr === 'on' ? 1 : 0;
  GroupRepo.updateGroupSetting(chatId, 'ai_moderation_enabled', enabled);
  await ctx.reply(`🤖 AI Moderation layer has been **${valStr === 'on' ? 'enabled' : 'disabled'}**.`, { parse_mode: 'Markdown' });
}

export async function handleWelcomeToggle(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  const valStr = args[0] ? args[0].toLowerCase() : '';
  if (!['on', 'off'].includes(valStr)) {
    return ctx.reply('ℹ️ **Usage:** `/welcome on` or `/welcome off`', { parse_mode: 'Markdown' });
  }

  const enabled = valStr === 'on' ? 1 : 0;
  GroupRepo.updateGroupSetting(chatId, 'welcome_enabled', enabled);
  await ctx.reply(`👋 Welcome messages have been **${valStr === 'on' ? 'enabled' : 'disabled'}**.`, { parse_mode: 'Markdown' });
}

export async function handleSetWelcome(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  if (args.length === 0) {
    return ctx.reply('ℹ️ **Usage:** `/setwelcome Welcome {user} to {group}!`', { parse_mode: 'Markdown' });
  }

  const welcomeText = args.join(' ');
  GroupRepo.updateGroupSetting(chatId, 'welcome_message', welcomeText);
  await ctx.reply(`✅ Welcome message updated:\n\n"${welcomeText}"`);
}

export async function handleRules(ctx) {
  const chatId = ctx.chat?.id;
  if (!chatId) return;

  const group = GroupRepo.getGroup(chatId);
  const rulesText = group.rules || 'No rules configured yet.';
  await ctx.reply(`📜 **GROUP RULES**\n\n${rulesText}`, { parse_mode: 'Markdown' });
}

export async function handleSetRules(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  if (args.length === 0) {
    return ctx.reply('ℹ️ **Usage:** `/setrules 1. No spam. 2. Be respectful.`', { parse_mode: 'Markdown' });
  }

  const rulesText = args.join(' ');
  GroupRepo.updateGroupSetting(chatId, 'rules', rulesText);
  await ctx.reply('✅ Group rules have been updated.');
}

export async function handleLogs(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const logs = LogRepo.getRecentLogs(chatId, 10);
  if (!logs || logs.length === 0) {
    return ctx.reply('📜 No moderation logs found for this group.');
  }

  const logLines = ['📜 **RECENT MODERATION LOGS**\n'];
  for (const l of logs) {
    const adminMention = formatUserMention(l.admin_id, l.admin_username);
    const targetMention = formatUserMention(l.target_user_id, l.target_username);
    const action = l.action;
    const reasonStr = l.reason ? ` (${l.reason})` : '';
    const timeStr = l.timestamp;
    logLines.push(`• **[${action}]** Admin ${adminMention} → Target ${targetMention}${reasonStr} | \`${timeStr}\``);
  }

  await ctx.reply(logLines.join('\n'), { parse_mode: 'Markdown' });
}
