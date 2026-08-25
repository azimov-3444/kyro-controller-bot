import { UserRepo } from '../database/repositories/userRepo.js';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { PermissionService } from '../services/permissionService.js';
import { ModerationService } from '../services/moderationService.js';
import { formatUserMention } from '../utils/formatters.js';

async function resolveTarget(ctx) {
  const message = ctx.message;
  if (!message) return { targetId: null, targetUsername: null };

  // 1. Reply-to message target
  if (message.reply_to_message && message.reply_to_message.from) {
    const targetUser = message.reply_to_message.from;
    UserRepo.upsertUser(targetUser.id, targetUser.username, targetUser.first_name);
    return { targetId: targetUser.id, targetUsername: targetUser.username };
  }

  // 2. Command argument target (@username or numeric user ID)
  const args = ctx.args || [];
  if (args.length > 0) {
    const arg = args[0].trim();
    if (/^\d+$/.test(arg)) {
      const userId = parseInt(arg, 10);
      const user = UserRepo.getUserById(userId);
      return { targetId: userId, targetUsername: user ? user.username : null };
    } else if (arg.startsWith('@')) {
      const user = UserRepo.getUserByUsername(arg);
      if (user) {
        return { targetId: user.telegram_user_id, targetUsername: user.username };
      }
    }
  }

  return { targetId: null, targetUsername: null };
}

export async function handleMute(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  // Mute requires reply to user's message
  if (!ctx.message.reply_to_message || !ctx.message.reply_to_message.from) {
    return ctx.reply(
      'ℹ️ **Usage:** Reply to the target user\'s message with:\n`/mute 10m` or `/mute 1h` or `/mute 2d`',
      { parse_mode: 'Markdown' }
    );
  }

  const targetUser = ctx.message.reply_to_message.from;
  UserRepo.upsertUser(targetUser.id, targetUser.username, targetUser.first_name);

  const args = ctx.args || [];
  if (args.length === 0) {
    return ctx.reply('❌ Please specify a duration. Example: `/mute 10m`', { parse_mode: 'Markdown' });
  }

  const durationStr = args[0];
  const reason = args.slice(1).join(' ') || null;

  const result = await ModerationService.muteUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId: targetUser.id,
    targetUsername: targetUser.username,
    durationStr,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleUnmute(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/unmute @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.unmuteUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleKick(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/kick @john`', { parse_mode: 'Markdown' });
  }

  const args = ctx.args || [];
  const reason = args.slice(1).join(' ') || null;

  const result = await ModerationService.kickUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleIgnore(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/ignore @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.ignoreUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleUnignore(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/unignore @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.unignoreUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleWarn(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/warn @john [reason]`', { parse_mode: 'Markdown' });
  }

  const args = ctx.args || [];
  const reason = args.slice(1).join(' ') || null;

  const result = await ModerationService.warnUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleWarnings(ctx) {
  const chatId = ctx.chat?.id;
  if (!chatId) return;

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/warnings @john`', { parse_mode: 'Markdown' });
  }

  const count = ModerationRepo.getWarnings(chatId, targetId);
  const mention = formatUserMention(targetId, targetUsername);
  await ctx.reply(`⚠️ ${mention} has ${count} warning(s).`, { parse_mode: 'Markdown' });
}

export async function handleResetWarns(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/resetwarns @john`', { parse_mode: 'Markdown' });
  }

  ModerationRepo.resetWarnings(chatId, targetId);
  const mention = formatUserMention(targetId, targetUsername);
  await ctx.reply(`✅ Warnings reset for ${mention}.`, { parse_mode: 'Markdown' });
}
